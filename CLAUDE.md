# CLAUDE.md

# Repository Guidelines
---

## Coding Style & Naming Conventions

- Keep names short and clean. Use concise, descriptive names without unnecessary prefixes or suffixes.
- Minimize comments and logs. Only add comments for complex logic that isn't self-evident. Only add logs for debugging or essential runtime information.
- Language: TypeScript (ESM). Prefer strict typing; avoid `any`.
- Explicit types for function parameters and return values
- Use `interface` for object shapes

## Tool Implementation

- Complex tool schemas go in `src/agent/tools_schema.ts`
- Simple tool schemas can be inline in `tools.ts`
