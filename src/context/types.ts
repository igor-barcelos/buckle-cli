export interface FileContext {
  path: string;           // Relative path from workingDir
  absolutePath: string;   // Full path
  content: string;        // File contents
  size: number;           // Bytes
}

export interface ContextParseResult {
  cleanMessage: string;   // Message without @ references
  files: FileContext[];   // Resolved file contexts
  errors: string[];       // Any resolution errors
}
