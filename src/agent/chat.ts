import readline from "node:readline";
import { getModel, streamSimple, getEnvApiKey, getModels } from "@mariozechner/pi-ai";
import type { KnownProvider } from "@mariozechner/pi-ai";
import { createAgentSession, SessionManager } from "@mariozechner/pi-coding-agent";
import { customTools } from "./tools.js";
import { getSkillsPrompt } from "../skills/skills.js";
import type { Skill } from "./types.js";
import { processFileContext } from "../context/file-context.js";
import { ChatUI } from "../ui/chat-ui.js";
import { loadConfig, saveConfig } from "../config.js";

function askQuestion(question: string): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

interface ChatConfig {
  provider: KnownProvider;
  model: string;
  workingDir: string;
  skills: Skill[];
  apiKey?: string;
}

function getSystemPrompt(skills: Skill[]): string {
  const skillsSection = getSkillsPrompt(skills);

  const lines = [
    "You are a helpful assistant with access to tools.",
    "",
    "## IMPORTANT CONSTRAINTS",
    "- Only do what the user explicitly asks. Do NOT create extra files, reports, or summaries unless requested.",
    "- Do NOT write files unless the user asks you to save, export, or create something.",
    "- When a task is complete, STOP. Do not continue with 'let me also...' or 'now let me create...'.",
    "- If unsure whether to create a file, ASK the user first.",
    "- Prefer showing results in chat over creating files.",
    "",
  ];

  if (skillsSection) {
    lines.push(
      "## Skills",
      "If a skill applies, read its SKILL.md file first.",
      "",
      skillsSection,
      ""
    );
  }

  return lines.join("\n");
}

export async function startChat(config: ChatConfig): Promise<void> {
  let apiKey = config.apiKey || getEnvApiKey(config.provider);

  if (!apiKey) {
    console.log(`No API key found for ${config.provider}.\n`);
    const cfg = loadConfig();
    apiKey = await askQuestion("Enter your Anthropic API key: ");
    cfg.anthropicApiKey = apiKey;
    saveConfig(cfg);
    console.log("API key saved.\n");
  }

  // Set env var so the library can access it
  process.env.ANTHROPIC_API_KEY = apiKey;

  const model = (getModel as any)(config.provider, config.model);
  const system = getSystemPrompt(config.skills);

  const ui = new ChatUI(config.workingDir);
  const skillNames = config.skills.map((s) => s.name);

  const { session } = await createAgentSession({
    model,
    thinkingLevel: "off",
    sessionManager: SessionManager.inMemory(),
    customTools: customTools as any,
    cwd: config.workingDir,
  });

  session.agent.setSystemPrompt(system);
  (session.agent as any).streamFn = (m: any, ctx: any, opts: any) => streamSimple(m, ctx, { ...opts, apiKey });

  session.subscribe((event) => {
    switch (event.type) {
      case "agent_start":
        break;

      case "message_update":
        if (event.assistantMessageEvent.type === "text_start") {
          ui.hideLoader();
          ui.startStream();
        }
        if (event.assistantMessageEvent.type === "text_delta") {
          ui.appendStream(event.assistantMessageEvent.delta);
        }
        if (event.assistantMessageEvent.type === "text_end") {
          ui.endStream();
        }
        break;

      case "tool_execution_start":
        ui.showToolCall(event.toolName, event.args as Record<string, unknown>);
        break;

      case "agent_end":
        ui.hideLoader();
        break;
    }
  });

  ui.showWelcome("Buckle Agent", config.model, skillNames);
  ui.start();

  while (true) {
    const input = await ui.prompt();
    const msg = input.trim();

    if (!msg) continue;

    ui.showUserMessage(msg);

    if (msg.startsWith("/")) {
      const cmd = msg.toLowerCase();
      if (cmd === "/quit" || cmd === "/exit") {
        ui.showInfo("Goodbye!");
        session.dispose();
        ui.stop();
        return;
      }
      if (cmd === "/clear") {
        await session.newSession();
        ui.clear();
        ui.showSuccess("History cleared");
        continue;
      }
      if (cmd === "/help") {
        ui.showText("\n  Commands:\n  /clear  - Clear history\n  /model  - Set default model\n  /login  - Set API key\n  /quit   - Exit\n  @       - File search\n");
        continue;
      }
      if (cmd === "/model") {
        const cfg = loadConfig();
        const models = getModels(config.provider);
        const modelIds = models.map((m) => m.id);
        const selected = await ui.promptSelect("Select model:", modelIds);
        cfg.model = selected;
        saveConfig(cfg);
        ui.showSuccess(`Model set to ${selected}`);
        continue;
      }
      if (cmd === "/login") {
        const cfg = loadConfig();
        const key = await ui.promptInput("Enter API key:");
        cfg.anthropicApiKey = key;
        saveConfig(cfg);
        process.env.ANTHROPIC_API_KEY = key;
        ui.showSuccess("API key saved");
        continue;
      }
      ui.showInfo(`Unknown command: ${msg}`);
      continue;
    }

    try {
      ui.showLoader("Processing...");

      const { enhancedMessage, filesLoaded, errors } = await processFileContext(
        config.workingDir,
        msg
      );

      if (errors.length > 0) {
        ui.hideLoader();
        for (const err of errors) {
          ui.showError(err);
        }
      }

      if (filesLoaded > 0) {
        ui.hideLoader();
        ui.showInfo(`Loaded ${filesLoaded} file(s) as context`);
      }

      await session.prompt(enhancedMessage);
    } catch (err) {
      ui.hideLoader();
      ui.showError(err instanceof Error ? err.message : String(err));
    }
  }
}
