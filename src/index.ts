#!/usr/bin/env node

import path from "node:path";
import { fileURLToPath } from "node:url";
import { program } from "commander";
import { getProviders, getModels } from "@mariozechner/pi-ai";
import type { KnownProvider } from "@mariozechner/pi-ai";
import { startChat } from "./agent/chat.js";
import { getSkills } from "./skills/skills.js";
import { loadConfig } from "./config.js";
import chalk from "chalk";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const DEFAULT_SKILLS_DIR = path.resolve(__dirname, "..", "skills");
const DEFAULT_PROVIDER: KnownProvider = "anthropic";
const DEFAULT_MODEL = "claude-haiku-4-5-20251001";

async function main() {
  program
    .name("buckle")
    .description("Buckle AI agent with skill system")
    .version("0.1.0");

  program
    .command("chat")
    .description("Start an interactive chat session")
    .option("-p, --provider <provider>", "LLM provider", DEFAULT_PROVIDER)
    .option("-m, --model <model>", "Model ID")
    .action(async (options) => {
      const skills = await getSkills(DEFAULT_SKILLS_DIR);
      const config = loadConfig();

      await startChat({
        provider: options.provider as KnownProvider,
        model: options.model || config.model || DEFAULT_MODEL,
        workingDir: process.cwd(),
        skills,
        apiKey: config.anthropicApiKey,
      });
    });

  program
    .command("skills")
    .description("List available skills")
    .option("-s, --skills-dir <dir>", "Skills directory", DEFAULT_SKILLS_DIR)
    .action(async (options) => {
      const skills = await getSkills(options.skillsDir);

      if (skills.length === 0) {
        console.log(chalk.gray("No skills found."));
        return;
      }

      console.log(chalk.bold.cyan("\nAvailable Skills\n"));
      for (const skill of skills) {
        console.log(`  ${chalk.cyan(skill.name)}`);
        console.log(`  ${chalk.gray(skill.description)}`);
        console.log(`  ${chalk.dim(skill.filePath)}\n`);
      }
    });

  program
    .command("providers")
    .description("List available LLM providers and models")
    .option("-p, --provider <provider>", "Show models for specific provider")
    .action(async (options) => {
      if (options.provider) {
        const models = getModels(options.provider as KnownProvider);
        console.log(chalk.bold.cyan(`\nModels for ${options.provider}\n`));
        for (const m of models) {
          console.log(`  ${chalk.cyan(m.id)}`);
        }
        console.log();
      } else {
        const providers = getProviders();
        console.log(chalk.bold.cyan("\nAvailable Providers\n"));
        for (const p of providers) {
          console.log(`  ${chalk.cyan(p)}`);
        }
        console.log(chalk.gray("\nUse --provider <name> to see models.\n"));
      }
    });

  await program.parseAsync();
}

main().catch(console.error);
