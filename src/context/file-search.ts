import * as fs from "node:fs/promises";
import * as path from "node:path";

const IGNORED_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  ".next",
  ".cache",
  "coverage",
  "__pycache__",
  ".venv",
  "venv",
]);

const MAX_RESULTS = 10;

export async function searchFiles(
  workingDir: string,
  query: string
): Promise<string[]> {
  const results: string[] = [];
  const lowerQuery = query.toLowerCase();

  await walk(workingDir, workingDir, results, MAX_RESULTS * 2, (name, relPath) => {
    const lowerName = name.toLowerCase();
    const lowerPath = relPath.toLowerCase();
    return lowerName.includes(lowerQuery) || lowerPath.includes(lowerQuery);
  });

  results.sort((a, b) => {
    const aLower = a.toLowerCase();
    const bLower = b.toLowerCase();
    const aExact = aLower === lowerQuery || path.basename(aLower) === lowerQuery;
    const bExact = bLower === lowerQuery || path.basename(bLower) === lowerQuery;

    if (aExact && !bExact) return -1;
    if (!aExact && bExact) return 1;
    return a.length - b.length;
  });

  return results.slice(0, MAX_RESULTS);
}

export async function listFiles(
  workingDir: string,
  limit: number = MAX_RESULTS
): Promise<string[]> {
  const results: string[] = [];
  await walk(workingDir, workingDir, results, limit * 2, () => true);
  results.sort((a, b) => a.localeCompare(b));
  return results.slice(0, limit);
}

async function walk(
  baseDir: string,
  currentDir: string,
  results: string[],
  limit: number,
  filter: (name: string, relativePath: string) => boolean
): Promise<void> {
  if (results.length >= limit) return;

  let entries;
  try {
    entries = await fs.readdir(currentDir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    if (results.length >= limit) break;

    const fullPath = path.join(currentDir, entry.name);
    const relativePath = path.relative(baseDir, fullPath);

    if (entry.isDirectory()) {
      if (!IGNORED_DIRS.has(entry.name) && !entry.name.startsWith(".")) {
        await walk(baseDir, fullPath, results, limit, filter);
      }
    } else if (entry.isFile() && filter(entry.name, relativePath)) {
      results.push(relativePath.replace(/\\/g, "/"));
    }
  }
}
