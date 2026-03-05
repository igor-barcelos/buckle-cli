export interface Skill {
  name: string;
  description: string;
  filePath: string;
}

export interface AgentContext {
  workingDir: string;
  skills: Skill[];
}
