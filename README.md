# Mini-Agent

A minimal AI agent with a skill system, inspired by OpenClaw's architecture.

## How It Works

### Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                         MINI-AGENT                               │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│   User Prompt ──► Agent Loop ──► LLM (Claude) ──► Response      │
│                       │              │                           │
│                       │              ▼                           │
│                       │         Tool Calls                       │
│                       │              │                           │
│                       │              ▼                           │
│                       └───── Execute Tools ◄────┘                │
│                              (read/write/exec)                   │
│                                                                  │
├─────────────────────────────────────────────────────────────────┤
│   Skills: SKILL.md files that teach the agent new capabilities  │
└─────────────────────────────────────────────────────────────────┘
```

### The Agentic Loop

The core of this project is the **agentic loop** (`src/agent/loop.ts`). This is an autonomous cycle where the agent:

```
┌─────────────────────────────────────────────────────────────────┐
│                      AGENTIC LOOP                                │
│                                                                  │
│   ┌──────────┐     ┌──────────┐     ┌──────────┐                │
│   │ OBSERVE  │ ──► │  REASON  │ ──► │  DECIDE  │                │
│   │          │     │          │     │          │                │
│   │ Read     │     │ LLM      │     │ Choose   │                │
│   │ context, │     │ analyzes │     │ action:  │                │
│   │ skills,  │     │ task and │     │ - tool   │                │
│   │ history  │     │ options  │     │ - respond│                │
│   └──────────┘     └──────────┘     └────┬─────┘                │
│        ▲                                 │                       │
│        │                                 ▼                       │
│   ┌────┴─────┐                    ┌──────────┐                  │
│   │ FEEDBACK │ ◄───────────────── │  ACTION  │                  │
│   │          │                    │          │                  │
│   │ Tool     │                    │ Execute  │                  │
│   │ results  │                    │ tool or  │                  │
│   │ added to │                    │ return   │                  │
│   │ context  │                    │ response │                  │
│   └──────────┘                    └──────────┘                  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

#### Loop Steps (in code)

```typescript
// src/agent/loop.ts - simplified view

while (iterations < MAX_ITERATIONS) {
  // 1. OBSERVE + REASON: Send context to LLM
  const response = await client.messages.create({
    model,
    system: systemPrompt,  // Includes available skills
    tools: toolDefinitions,
    messages,              // Conversation history
  });

  // 2. DECIDE: Check what LLM wants to do
  if (response.stop_reason === "end_turn") {
    // LLM decided to respond - exit loop
    return response.text;
  }

  if (response.stop_reason === "tool_use") {
    // 3. ACTION: Execute the tools
    for (const toolUse of toolUseBlocks) {
      const result = await executeTool(toolUse.name, toolUse.input);
      toolResults.push(result);
    }

    // 4. FEEDBACK: Add results to context
    messages.push({ role: "user", content: toolResults });

    // Loop continues - agent will observe the results
  }
}
```

### Components

#### 1. CLI (`src/index.ts`)
Entry point using Commander.js. Handles:
- `run <prompt>` - Run the agent with a prompt
- `skills` - List available skills
- Options: `--api-key`, `--model`, `--skills-dir`, `--working-dir`

#### 2. Agent Loop (`src/agent/loop.ts`)
The autonomous reasoning cycle:
- Builds system prompt with available skills
- Sends messages to Claude API
- Handles tool calls iteratively
- Returns final response when done

#### 3. Tools (`src/agent/tools.ts`)
Actions the agent can take:
- `read` - Read file contents
- `write` - Write content to files
- `exec` - Execute shell commands

#### 4. Skills (`src/skills/loader.ts` + `skills/*/SKILL.md`)
Documentation-driven capabilities:
- Scans `skills/` directory for `SKILL.md` files
- Parses YAML frontmatter (name, description)
- Injects skill list into system prompt
- Agent reads SKILL.md when a skill applies

### Skill System

Skills are **documentation** that teach the agent new capabilities:

```
skills/
└── create-docx/
    └── SKILL.md     ← Instructions for creating Word documents
```

**SKILL.md structure:**
```yaml
---
name: create-docx
description: "Create Word documents..."
---

# Skill Title

Instructions the agent will follow...
```

**How skills work:**
1. Agent sees skill list in system prompt
2. When task matches a skill, agent uses `read` tool to read SKILL.md
3. Agent follows the instructions using available tools
4. No code injection - agent learns from documentation

### Data Flow

```
User: "Create a Word document about cats"
                    │
                    ▼
┌─────────────────────────────────────┐
│ 1. Load Skills                      │
│    → Scans skills/ directory        │
│    → Finds: create-docx             │
└─────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────┐
│ 2. Build System Prompt              │
│    → Adds tool descriptions         │
│    → Adds skill list:               │
│      <available_skills>             │
│        <skill name="create-docx"    │
│         location="skills/...">      │
│      </available_skills>            │
└─────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────┐
│ 3. Agentic Loop Iteration 1         │
│    → LLM sees: task + skills        │
│    → LLM decides: read SKILL.md     │
│    → Tool: read(skills/.../SKILL.md)│
└─────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────┐
│ 4. Agentic Loop Iteration 2         │
│    → LLM sees: SKILL.md content     │
│    → LLM decides: write script      │
│    → Tool: write(create-doc.mjs)    │
└─────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────┐
│ 5. Agentic Loop Iteration 3         │
│    → LLM decides: execute script    │
│    → Tool: exec(node create-doc.mjs)│
└─────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────┐
│ 6. Agentic Loop Iteration 4         │
│    → LLM sees: execution success    │
│    → LLM decides: task complete     │
│    → Returns: final response        │
└─────────────────────────────────────┘
                    │
                    ▼
Agent: "Document created: hello-world.docx"
```

## Quick Start

### Prerequisites

- Node.js >= 20.0.0
- An Anthropic API key ([get one here](https://console.anthropic.com/))

### Step 1: Clone/Navigate to the project

```bash
cd mini-agent
```

### Step 2: Install dependencies

```bash
npm install
```

### Step 3: Set your API key

**Option A:** Set environment variable
```bash
# Linux/macOS
export ANTHROPIC_API_KEY=sk-ant-xxxxx

# Windows (PowerShell)
$env:ANTHROPIC_API_KEY="sk-ant-xxxxx"

# Windows (CMD)
set ANTHROPIC_API_KEY=sk-ant-xxxxx
```

**Option B:** Pass via command line (see below)

### Step 4: Run the agent

```bash
# Using environment variable
npm run dev -- run "Create a Word document about cats"

# Or passing API key directly
npm run dev -- run "Create a Word document about cats" --api-key sk-ant-xxxxx
```

### Step 5: Check the output

The agent will:
1. Load available skills
2. Execute the agentic loop (observe → reason → decide → action → feedback)
3. Return a response

## CLI Commands

### `run` - Execute a prompt

```bash
npm run dev -- run "<prompt>" [options]
```

**Options:**
| Option | Description | Default |
|--------|-------------|---------|
| `-k, --api-key <key>` | Anthropic API key | `$ANTHROPIC_API_KEY` |
| `-m, --model <model>` | Model to use | `claude-sonnet-4-20250514` |
| `-s, --skills-dir <dir>` | Skills directory | `./skills` |
| `-w, --working-dir <dir>` | Working directory | Current directory |

**Examples:**
```bash
# Simple prompt
npm run dev -- run "What is 2+2?"

# Create a document
npm run dev -- run "Create a Word document with a summary of AI trends"

# Use a different model
npm run dev -- run "Hello" --model claude-3-haiku-20240307

# Specify working directory
npm run dev -- run "List files" --working-dir /path/to/project
```

### `skills` - List available skills

```bash
npm run dev skills
```

**Output:**
```
Available skills:

  create-docx
    Create Microsoft Word (.docx) documents...
    Location: /path/to/skills/create-docx/SKILL.md
```

### `chat` - Interactive chat session

Start a continuous conversation with the agent:

```bash
npm run dev -- chat --api-key YOUR_API_KEY
```

**Options:** Same as `run` command (`--api-key`, `--model`, `--skills-dir`, `--working-dir`)

**Chat Commands:**
| Command | Description |
|---------|-------------|
| `/quit` or `/exit` | Exit the chat |
| `/clear` | Clear conversation history |
| `/help` | Show available commands |

**Example session:**
```
========================================
  Mini-Agent Chat
========================================
Type your message and press Enter.
Commands: /quit, /exit, /clear, /help
========================================

You: Create a Word document about cats

[Agent] Processing...
[Tool] read: {"path":"skills/create-docx/SKILL.md"}
[Result] OK
[Tool] write: {"path":"create-doc.mjs"...}
[Result] OK
[Tool] exec: {"command":"node create-doc.mjs"}
[Result] OK

Agent: Done! I created a Word document called "cats.docx" with information about cats.

You: Now add a section about dogs

[Agent] Processing...
...

Agent: I've updated the document to include a section about dogs.

You: /quit
Goodbye!
```

## Build for Production

```bash
# Compile TypeScript
npm run build

# Run compiled version
node dist/index.js run "Your prompt"
```

## Project Structure

```
mini-agent/
├── package.json
├── tsconfig.json
├── src/
│   ├── index.ts              # CLI entry (Commander.js)
│   ├── agent/
│   │   ├── loop.ts           # Agentic loop implementation
│   │   ├── tools.ts          # Tool definitions & execution
│   │   └── types.ts          # TypeScript types
│   └── skills/
│       └── loader.ts         # SKILL.md loader
└── skills/
    └── create-docx/
        └── SKILL.md          # Example skill
```

## Adding New Skills

1. Create a new directory in `skills/`:
   ```
   skills/my-skill/SKILL.md
   ```

2. Add frontmatter and instructions:
   ```yaml
   ---
   name: my-skill
   description: "What this skill does..."
   ---

   # My Skill

   Instructions for the agent...
   ```

3. The agent will automatically discover and use it when relevant.

## Status

| Component | Status | Notes |
|-----------|--------|-------|
| CLI (Commander) | ✅ Done | `run` and `skills` commands |
| Agentic Loop | ✅ Done | Observe → Reason → Decide → Action → Feedback |
| Tools | ✅ Done | read, write, exec |
| Skill System | ✅ Done | SKILL.md loading and prompt injection |
| First Skill | ✅ Done | create-docx |

## Next Steps (Future Enhancements)

### Phase 1: More Tools
Expand the agent's capabilities with additional tools:

| Tool | Description |
|------|-------------|
| `web_fetch` | Fetch content from URLs |
| `search` | Search files by pattern (glob) |
| `list_files` | List directory contents |
| `delete` | Delete files |
| `grep` | Search content in files |

### Phase 2: Streaming Responses
Show the agent's response as it types, providing better UX:
- Stream text tokens in real-time
- Show tool calls as they happen
- Display progress indicators

### Phase 3: Interactive Mode (REPL) ✅ DONE
Add a continuous conversation mode:
- ✅ `mini-agent chat` command
- ✅ Maintains conversation context
- ✅ Exit with `/quit` or `/exit`
- ✅ `/clear` to reset conversation
- ✅ `/help` for available commands

### Phase 4: History Persistence
Save and resume conversations:
- Store conversation history in JSON/SQLite
- Resume previous sessions
- Search past conversations

### Phase 5: Multiple LLM Providers
Support different AI providers:
- OpenAI (GPT-4)
- Google (Gemini)
- Local models (Ollama)
- Provider fallback/rotation

### Phase 6: More Skills
Add useful built-in skills:

| Skill | Description |
|-------|-------------|
| `create-pdf` | Generate PDF documents |
| `send-email` | Send emails via SMTP |
| `github` | Interact with GitHub API |
| `database` | Query SQLite databases |
| `http-api` | Make HTTP requests |

### Phase 7: Error Recovery
Improve reliability:
- Retry failed API calls
- Handle rate limits gracefully
- Recover from tool execution errors
- Timeout handling

### Phase 8: Configuration System
Add a config file for defaults:
- Default model
- API keys
- Skills directories
- Tool permissions
