import path from "node:path";
import fs from "node:fs";
import os from "node:os";

export const CONFIG_DIR = path.join(os.homedir(), ".buckle");
export const CONFIG_FILE = path.join(CONFIG_DIR, "config.json");

export interface Config {
  anthropicApiKey?: string;
  model?: string;
}

export function loadConfig(): Config {
  if (!fs.existsSync(CONFIG_FILE)) return {};
  return JSON.parse(fs.readFileSync(CONFIG_FILE, "utf-8"));
}

export function saveConfig(config: Config): void {
  if (!fs.existsSync(CONFIG_DIR)) {
    fs.mkdirSync(CONFIG_DIR, { recursive: true });
  }
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
}
