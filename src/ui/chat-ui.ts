import {
  TUI,
  Editor,
  Text,
  Markdown,
  Loader,
  Box,
  Spacer,
  CombinedAutocompleteProvider,
  ProcessTerminal,
  type EditorTheme,
  type MarkdownTheme,
} from "@mariozechner/pi-tui";
import chalk from "chalk";

const editorTheme: EditorTheme = {
  borderColor: chalk.gray,
  selectList: {
    selectedPrefix: chalk.cyan,
    selectedText: chalk.white,
    description: chalk.gray,
    scrollInfo: chalk.gray,
    noMatch: chalk.gray,
  },
};

const markdownTheme: MarkdownTheme = {
  heading: chalk.bold.white,
  link: chalk.cyan,
  linkUrl: chalk.gray,
  code: chalk.yellow,
  codeBlock: (s: string) => s,
  codeBlockBorder: chalk.gray,
  quote: chalk.gray,
  quoteBorder: chalk.gray,
  hr: chalk.gray,
  listBullet: chalk.gray,
  bold: chalk.bold,
  italic: chalk.italic,
  strikethrough: chalk.strikethrough,
  underline: chalk.underline,
};

export class ChatUI {
  private tui: TUI;
  private terminal: ProcessTerminal;
  private editor: Editor;
  private outputContainer: Box;
  private loader: Loader | null = null;
  private workingDir: string;
  private onSubmitCallback?: (text: string) => void;
  private streamText: Text | null = null;
  private streamBuffer = "";

  constructor(workingDir: string) {
    this.workingDir = workingDir;
    this.terminal = new ProcessTerminal();
    this.tui = new TUI(this.terminal, true);

    this.outputContainer = new Box(0, 0);
    this.tui.addChild(this.outputContainer);

    this.editor = new Editor(this.tui, editorTheme, {
      paddingX: 0,
      autocompleteMaxVisible: 8,
    });

    const autocomplete = new CombinedAutocompleteProvider([], workingDir, "fd");
    this.editor.setAutocompleteProvider(autocomplete);

    this.editor.onSubmit = (text: string) => {
      if (this.onSubmitCallback) {
        this.onSubmitCallback(text);
      }
    };

    this.tui.addChild(this.editor);
    this.tui.setFocus(this.editor);
  }

  start(): void {
    this.tui.start();
  }

  stop(): void {
    this.tui.stop();
  }

  showWelcome(title: string, model: string, skills: string[]): void {
    const header = new Text(
      chalk.bold.cyan(`\n  ${title}\n`) +
      chalk.gray(`  Model: ${model}\n`) +
      (skills.length > 0 ? chalk.gray(`  Skills: ${skills.join(", ")}\n`) : "") +
      chalk.gray(`  Type @ for file search, /help for commands\n`)
    );
    this.outputContainer.addChild(header);
    this.outputContainer.addChild(new Spacer(1));
    this.tui.requestRender();
  }

  async prompt(): Promise<string> {
    return new Promise((resolve) => {
      this.editor.setText("");
      this.onSubmitCallback = (text: string) => {
        this.onSubmitCallback = undefined;
        resolve(text);
      };
      this.tui.setFocus(this.editor);
      this.tui.requestRender();
    });
  }

  showLoader(message: string): void {
    if (this.loader) {
      this.loader.stop();
    }
    this.loader = new Loader(this.tui, chalk.cyan, chalk.gray, message);
    this.outputContainer.addChild(this.loader);
    this.loader.start();
    this.tui.requestRender();
  }

  hideLoader(): void {
    if (this.loader) {
      this.loader.stop();
      this.outputContainer.removeChild(this.loader);
      this.loader = null;
      this.tui.requestRender();
    }
  }

  showText(text: string): void {
    const textComponent = new Text(text);
    this.outputContainer.addChild(textComponent);
    this.tui.requestRender();
  }

  showMarkdown(content: string): void {
    const md = new Markdown(content, 0, 0, markdownTheme);
    this.outputContainer.addChild(md);
    this.outputContainer.addChild(new Spacer(1));
    this.tui.requestRender();
  }

  showUserMessage(message: string): void {
    const text = new Text(chalk.cyan(`  > ${message}`));
    this.outputContainer.addChild(text);
    this.outputContainer.addChild(new Spacer(1));
    this.tui.requestRender();
  }

  showInfo(message: string): void {
    const text = new Text(chalk.gray(`  ${message}`));
    this.outputContainer.addChild(text);
    this.tui.requestRender();
  }

  showError(message: string): void {
    const text = new Text(chalk.red(`  ✗ ${message}`));
    this.outputContainer.addChild(text);
    this.tui.requestRender();
  }

  showSuccess(message: string): void {
    const text = new Text(chalk.green(`  ✓ ${message}`));
    this.outputContainer.addChild(text);
    this.tui.requestRender();
  }

  startStream(): void {
    this.streamBuffer = "";
    this.streamText = new Text("", 2, 0);
    this.outputContainer.addChild(this.streamText);
    this.tui.requestRender();
  }

  appendStream(delta: string): void {
    this.streamBuffer += delta;
    if (this.streamText) {
      this.streamText.setText(this.streamBuffer);
      this.tui.requestRender();
    }
  }

  endStream(): void {
    if (this.streamText) {
      this.outputContainer.removeChild(this.streamText);
      this.streamText = null;
    }
    if (this.streamBuffer) {
      this.showMarkdown(this.streamBuffer);
      this.streamBuffer = "";
    }
  }

  showToolCall(toolName: string, args: Record<string, unknown>): void {
    let info = "";
    if (toolName === "read") {
      info = chalk.gray(`  📖 Reading: ${args.path}`);
    } else if (toolName === "write") {
      info = chalk.gray(`  ✏️  Writing: ${args.path}`);
    } else if (toolName === "edit") {
      info = chalk.gray(`  ✏️  Editing: ${args.path}`);
    } else if (toolName === "bash") {
      const cmd = String(args.command || "").slice(0, 60);
      info = chalk.gray(`  ⚡ Running: ${cmd}`);
    } else {
      info = chalk.gray(`  🔧 ${toolName}`);
    }
    const text = new Text(info);
    this.outputContainer.addChild(text);
    this.tui.requestRender();
  }

  clear(): void {
    this.outputContainer.clear();
    this.tui.requestRender();
  }

  async promptInput(message: string): Promise<string> {
    this.showInfo(message);
    return this.prompt();
  }

  async promptSelect(message: string, options: string[]): Promise<string> {
    const list = options.map((opt, i) => `  ${i + 1}. ${opt}`).join("\n");
    this.showText(`\n${message}\n${list}\n`);
    const input = await this.prompt();
    const index = parseInt(input, 10) - 1;
    if (index >= 0 && index < options.length) {
      return options[index];
    }
    // If input matches an option directly, return it
    if (options.includes(input)) {
      return input;
    }
    return options[0];
  }
}
