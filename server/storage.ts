import { type Project, type InsertProject, type ProjectFile, type InsertProjectFile, type ExecutionSession, type InsertExecutionSession, type LlmConversation, type InsertLlmConversation } from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  // Projects
  getProject(id: string): Promise<Project | undefined>;
  getProjects(): Promise<Project[]>;
  createProject(project: InsertProject): Promise<Project>;
  updateProject(id: string, updates: Partial<InsertProject>): Promise<Project | undefined>;
  deleteProject(id: string): Promise<boolean>;

  // Project Files
  getProjectFiles(projectId: string): Promise<ProjectFile[]>;
  getProjectFile(id: string): Promise<ProjectFile | undefined>;
  getProjectFileByPath(projectId: string, path: string): Promise<ProjectFile | undefined>;
  createProjectFile(file: InsertProjectFile): Promise<ProjectFile>;
  updateProjectFile(id: string, updates: Partial<InsertProjectFile>): Promise<ProjectFile | undefined>;
  deleteProjectFile(id: string): Promise<boolean>;

  // Execution Sessions
  getExecutionSession(id: string): Promise<ExecutionSession | undefined>;
  createExecutionSession(session: InsertExecutionSession): Promise<ExecutionSession>;
  updateExecutionSession(id: string, updates: Partial<InsertExecutionSession>): Promise<ExecutionSession | undefined>;

  // LLM Conversations
  getLlmConversation(projectId: string): Promise<LlmConversation | undefined>;
  createLlmConversation(conversation: InsertLlmConversation): Promise<LlmConversation>;
  updateLlmConversation(id: string, updates: Partial<InsertLlmConversation>): Promise<LlmConversation | undefined>;
}

export class MemStorage implements IStorage {
  private projects: Map<string, Project> = new Map();
  private projectFiles: Map<string, ProjectFile> = new Map();
  private executionSessions: Map<string, ExecutionSession> = new Map();
  private llmConversations: Map<string, LlmConversation> = new Map();

  constructor() {
    // Initialize with a default project
    const defaultProject: Project = {
      id: randomUUID(),
      name: "my-typescript-project",
      description: "Default TypeScript project",
      createdAt: new Date(),
    };
    this.projects.set(defaultProject.id, defaultProject);

    // Add default files
    const indexFile: ProjectFile = {
      id: randomUUID(),
      projectId: defaultProject.id,
      path: "index.ts",
      content: `interface User {
  id: number;
  name: string;
}

const users: User[] = [
  { id: 1, name: "Alice" },
  { id: 2, name: "Bob" }
];

function getUserById(id: number): User | undefined {
  return users.find(user => user.id === id);
}

console.log(getUserById(1));`,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const utilsFile: ProjectFile = {
      id: randomUUID(),
      projectId: defaultProject.id,
      path: "utils.ts",
      content: `export function capitalizeString(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;
  return emailRegex.test(email);
}`,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const packageJson: ProjectFile = {
      id: randomUUID(),
      projectId: defaultProject.id,
      path: "package.json",
      content: `{
  "name": "my-typescript-project",
  "version": "1.0.0",
  "description": "A TypeScript project",
  "main": "index.ts",
  "scripts": {
    "start": "ts-node index.ts",
    "build": "tsc"
  },
  "devDependencies": {
    "@types/node": "^18.0.0",
    "typescript": "^5.0.0",
    "ts-node": "^10.0.0"
  }
}`,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const tsconfigJson: ProjectFile = {
      id: randomUUID(),
      projectId: defaultProject.id,
      path: "tsconfig.json",
      content: `{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "declaration": true,
    "outDir": "./dist",
    "rootDir": "./src"
  },
  "include": ["**/*"],
  "exclude": ["node_modules", "dist"]
}`,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.projectFiles.set(indexFile.id, indexFile);
    this.projectFiles.set(utilsFile.id, utilsFile);
    this.projectFiles.set(packageJson.id, packageJson);
    this.projectFiles.set(tsconfigJson.id, tsconfigJson);
  }

  // Projects
  async getProject(id: string): Promise<Project | undefined> {
    return this.projects.get(id);
  }

  async getProjects(): Promise<Project[]> {
    return Array.from(this.projects.values());
  }

  async createProject(insertProject: InsertProject): Promise<Project> {
    const id = randomUUID();
    const project: Project = { 
      ...insertProject, 
      id, 
      createdAt: new Date(),
      description: insertProject.description || null
    };
    this.projects.set(id, project);
    return project;
  }

  async updateProject(id: string, updates: Partial<InsertProject>): Promise<Project | undefined> {
    const project = this.projects.get(id);
    if (!project) return undefined;
    
    const updatedProject = { ...project, ...updates };
    this.projects.set(id, updatedProject);
    return updatedProject;
  }

  async deleteProject(id: string): Promise<boolean> {
    return this.projects.delete(id);
  }

  // Project Files
  async getProjectFiles(projectId: string): Promise<ProjectFile[]> {
    return Array.from(this.projectFiles.values()).filter(file => file.projectId === projectId);
  }

  async getProjectFile(id: string): Promise<ProjectFile | undefined> {
    return this.projectFiles.get(id);
  }

  async getProjectFileByPath(projectId: string, path: string): Promise<ProjectFile | undefined> {
    return Array.from(this.projectFiles.values()).find(
      file => file.projectId === projectId && file.path === path
    );
  }

  async createProjectFile(insertFile: InsertProjectFile): Promise<ProjectFile> {
    const id = randomUUID();
    const file: ProjectFile = { 
      ...insertFile, 
      id, 
      content: insertFile.content || '',
      createdAt: new Date(), 
      updatedAt: new Date() 
    };
    this.projectFiles.set(id, file);
    return file;
  }

  async updateProjectFile(id: string, updates: Partial<InsertProjectFile>): Promise<ProjectFile | undefined> {
    const file = this.projectFiles.get(id);
    if (!file) return undefined;
    
    const updatedFile = { ...file, ...updates, updatedAt: new Date() };
    this.projectFiles.set(id, updatedFile);
    return updatedFile;
  }

  async deleteProjectFile(id: string): Promise<boolean> {
    return this.projectFiles.delete(id);
  }

  // Execution Sessions
  async getExecutionSession(id: string): Promise<ExecutionSession | undefined> {
    return this.executionSessions.get(id);
  }

  async createExecutionSession(insertSession: InsertExecutionSession): Promise<ExecutionSession> {
    const id = randomUUID();
    const session: ExecutionSession = { 
      ...insertSession, 
      id, 
      output: insertSession.output || [],
      createdAt: new Date() 
    };
    this.executionSessions.set(id, session);
    return session;
  }

  async updateExecutionSession(id: string, updates: Partial<InsertExecutionSession>): Promise<ExecutionSession | undefined> {
    const session = this.executionSessions.get(id);
    if (!session) return undefined;
    
    const updatedSession = { ...session, ...updates };
    this.executionSessions.set(id, updatedSession);
    return updatedSession;
  }

  // LLM Conversations
  async getLlmConversation(projectId: string): Promise<LlmConversation | undefined> {
    return Array.from(this.llmConversations.values()).find(
      conv => conv.projectId === projectId
    );
  }

  async createLlmConversation(insertConversation: InsertLlmConversation): Promise<LlmConversation> {
    const id = randomUUID();
    const conversation: LlmConversation = { 
      ...insertConversation, 
      id, 
      messages: insertConversation.messages || [],
      createdAt: new Date(), 
      updatedAt: new Date() 
    };
    this.llmConversations.set(id, conversation);
    return conversation;
  }

  async updateLlmConversation(id: string, updates: Partial<InsertLlmConversation>): Promise<LlmConversation | undefined> {
    const conversation = this.llmConversations.get(id);
    if (!conversation) return undefined;
    
    const updatedConversation = { ...conversation, ...updates, updatedAt: new Date() };
    this.llmConversations.set(id, updatedConversation);
    return updatedConversation;
  }
}

export const storage = new MemStorage();
