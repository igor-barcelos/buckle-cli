import fs from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";
import type { Skill } from "../agent/types.js";

export async function getSkills(skillsDir: string): Promise<Skill[]> {
  const skills: Skill[] = [];

  try {
    const entries = await fs.readdir(skillsDir, { withFileTypes: true });

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;

      const skillPath = path.join(skillsDir, entry.name, "SKILL.md");

      try {
        const content = await fs.readFile(skillPath, "utf-8");
        const parsed = matter(content);

        skills.push({
          name: parsed.data.name || entry.name,
          description: parsed.data.description || "No description",
          filePath: skillPath,
        });
      } catch {
        continue;
      }
    }
  } catch {
    console.log(`No skills directory found at ${skillsDir}`);
  }

  return skills;
}

export function getSkillsPrompt(skills: Skill[]): string {
  if (skills.length === 0) return "";

  const lines = [
    "<available_skills>",
    ...skills.map(
      (s) => `  <skill name="${s.name}" location="${s.filePath}">${s.description}</skill>`
    ),
    "</available_skills>",
  ];

  return lines.join("\n");
}
