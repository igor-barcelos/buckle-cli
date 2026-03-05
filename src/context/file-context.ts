import * as fs from "node:fs/promises";
import * as path from "node:path";
import type { FileContext, ContextParseResult } from "./types.js";

const MAX_FILE_SIZE = 100 * 1024;
const MAX_TOTAL_CONTEXT = 500 * 1024;
const MAX_FILES = 10;

const BINARY_EXTENSIONS = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".ico", ".webp", ".bmp", ".svg",
  ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx",
  ".zip", ".tar", ".gz", ".rar", ".7z",
  ".exe", ".dll", ".so", ".dylib",
  ".woff", ".woff2", ".ttf", ".eot", ".otf",
  ".mp3", ".mp4", ".avi", ".mov", ".mkv", ".wav", ".flac",
  ".bin", ".dat", ".db", ".sqlite",
]);

const FILE_REF_PATTERN = /@(?:"([^"]+)"|([^\s]+))/g;

export function parseFileReferences(message: string): string[] {
  const references: string[] = [];
  let match;

  while ((match = FILE_REF_PATTERN.exec(message)) !== null) {
    const ref = match[1] || match[2];
    if (ref && !references.includes(ref)) {
      references.push(ref);
    }
  }

  FILE_REF_PATTERN.lastIndex = 0;
  return references;
}

export async function resolveFileContext(
  workingDir: string,
  references: string[]
): Promise<ContextParseResult> {
  const files: FileContext[] = [];
  const errors: string[] = [];
  let totalSize = 0;

  for (const ref of references) {
    if (files.length >= MAX_FILES) {
      errors.push(`Max ${MAX_FILES} files reached, skipping remaining`);
      break;
    }

    const normalizedRef = ref.replace(/\//g, path.sep);
    const absolutePath = path.isAbsolute(normalizedRef)
      ? normalizedRef
      : path.resolve(workingDir, normalizedRef);

    const ext = path.extname(absolutePath).toLowerCase();
    if (BINARY_EXTENSIONS.has(ext)) {
      errors.push(`Skipped binary file: ${ref}`);
      continue;
    }

    try {
      const stat = await fs.stat(absolutePath);

      if (!stat.isFile()) {
        errors.push(`Not a file: ${ref}`);
        continue;
      }

      if (stat.size > MAX_FILE_SIZE) {
        errors.push(`File too large (>${MAX_FILE_SIZE / 1024}KB): ${ref}`);
        continue;
      }

      if (totalSize + stat.size > MAX_TOTAL_CONTEXT) {
        errors.push(`Total context limit reached, skipping: ${ref}`);
        continue;
      }

      const content = await fs.readFile(absolutePath, "utf-8");
      const relativePath = path.relative(workingDir, absolutePath).replace(/\\/g, "/");

      files.push({
        path: relativePath,
        absolutePath,
        content,
        size: stat.size,
      });

      totalSize += stat.size;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") {
        errors.push(`File not found: ${ref}`);
      } else {
        errors.push(`Error reading ${ref}: ${(err as Error).message}`);
      }
    }
  }

  return { cleanMessage: "", files, errors };
}

export function removeFileReferences(message: string): string {
  return message
    .replace(FILE_REF_PATTERN, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function formatContextForMessage(files: FileContext[]): string {
  if (files.length === 0) return "";

  const parts: string[] = ["<file_context>"];

  for (const file of files) {
    parts.push(`<file path="${file.path}">`);
    parts.push(file.content);
    parts.push("</file>");
  }

  parts.push("</file_context>");
  parts.push("");

  return parts.join("\n");
}

export async function processFileContext(
  workingDir: string,
  message: string
): Promise<{
  enhancedMessage: string;
  filesLoaded: number;
  errors: string[];
}> {
  const references = parseFileReferences(message);

  if (references.length === 0) {
    return { enhancedMessage: message, filesLoaded: 0, errors: [] };
  }

  const result = await resolveFileContext(workingDir, references);
  const cleanMessage = removeFileReferences(message);

  if (result.files.length === 0) {
    return { enhancedMessage: cleanMessage, filesLoaded: 0, errors: result.errors };
  }

  const contextBlock = formatContextForMessage(result.files);

  return {
    enhancedMessage: contextBlock + cleanMessage,
    filesLoaded: result.files.length,
    errors: result.errors,
  };
}
