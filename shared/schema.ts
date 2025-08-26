import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, json } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const projects = pgTable("projects", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const projectFiles = pgTable("project_files", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").notNull().references(() => projects.id),
  path: text("path").notNull(),
  content: text("content").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const executionSessions = pgTable("execution_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").notNull().references(() => projects.id),
  filePath: text("file_path").notNull(),
  output: json("output").$type<{
    type: 'log' | 'error' | 'warn';
    message: string;
    timestamp: number;
    line?: number;
  }[]>().notNull().default([]),
  createdAt: timestamp("created_at").defaultNow(),
});

export const llmConversations = pgTable("llm_conversations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").notNull().references(() => projects.id),
  messages: json("messages").$type<{
    role: 'user' | 'assistant';
    content: string;
    timestamp: number;
    codeContext?: string;
  }[]>().notNull().default([]),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertProjectSchema = createInsertSchema(projects).omit({
  id: true,
  createdAt: true,
});

export const insertProjectFileSchema = createInsertSchema(projectFiles).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertExecutionSessionSchema = createInsertSchema(executionSessions).omit({
  id: true,
  createdAt: true,
});

export const insertLlmConversationSchema = createInsertSchema(llmConversations).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertProject = z.infer<typeof insertProjectSchema>;
export type Project = typeof projects.$inferSelect;
export type InsertProjectFile = z.infer<typeof insertProjectFileSchema>;
export type ProjectFile = typeof projectFiles.$inferSelect;
export type InsertExecutionSession = z.infer<typeof insertExecutionSessionSchema>;
export type ExecutionSession = typeof executionSessions.$inferSelect;
export type InsertLlmConversation = z.infer<typeof insertLlmConversationSchema>;
export type LlmConversation = typeof llmConversations.$inferSelect;

// WebSocket message types
export const wsMessageSchema = z.union([
  z.object({
    type: z.literal('code_change'),
    data: z.object({
      projectId: z.string(),
      filePath: z.string(),
      content: z.string(),
      cursorPosition: z.object({
        line: z.number(),
        column: z.number(),
      }),
    }),
  }),
  z.object({
    type: z.literal('execute_code'),
    data: z.object({
      projectId: z.string(),
      filePath: z.string(),
      lineByLine: z.boolean().optional(),
    }),
  }),
  z.object({
    type: z.literal('llm_message'),
    data: z.object({
      projectId: z.string(),
      message: z.string(),
      codeContext: z.string().optional(),
    }),
  }),
  z.object({
    type: z.literal('stop_execution'),
    data: z.object({
      sessionId: z.string(),
    }),
  }),
]);

export type WSMessage = z.infer<typeof wsMessageSchema>;
