# Plan: Session Persistence

## Goal
Enable persistent sessions so conversations survive restarts and users can list/switch between sessions.

## Current State
- Uses `SessionManager.inMemory()` - sessions lost on exit
- No way to view or manage sessions

## Changes

### 1. Update `src/agent/chat.ts`

Replace in-memory with file-based sessions:

```typescript
import path from "node:path";
import fs from "node:fs";

// In startChat(), before createAgentSession:
const sessionDir = path.join(config.workingDir, ".sessions");
fs.mkdirSync(sessionDir, { recursive: true });

const sessionManager = SessionManager.continueRecent(config.workingDir);
// This continues the most recent session or creates a new one
```

### 2. Add session commands

Add to the command handling block in `startChat()`:

```typescript
if (cmd === "/sessions") {
  const sessions = await SessionManager.list(config.workingDir);
  if (sessions.length === 0) {
    ui.showInfo("No sessions found");
  } else {
    ui.showText("\n  Sessions:\n");
    for (const s of sessions) {
      const date = new Date(s.lastModified).toLocaleString();
      ui.showInfo(`  ${path.basename(s.path)} - ${date}`);
    }
  }
  continue;
}

if (cmd === "/new") {
  await session.newSession();
  ui.clear();
  ui.showSuccess("New session started");
  continue;
}
```

### 3. Update `/help` command

```typescript
if (cmd === "/help") {
  ui.showText(`
  Commands:
  /clear    - Clear chat display
  /new      - Start new session
  /sessions - List all sessions
  /quit     - Exit
  @         - File search
`);
  continue;
}
```

### 4. Show session info on startup

```typescript
ui.showWelcome("Buckle Agent", config.model, skillNames);
ui.showInfo(`Session: ${sessionManager.sessionPath || "in-memory"}`);
ui.start();
```

## Session Storage

Sessions stored as JSONL in `.sessions/` folder:
- Each line is a JSON entry with `id`, `parentId`, `type`, `data`
- Tree structure enables branching (retry from any point)
- Append-only format is crash-safe

## Files to Modify
- `src/agent/chat.ts`

## Verification
1. Run agent, send messages, exit
2. Run agent again - should resume conversation
3. `/sessions` shows session files
4. `/new` creates fresh session
