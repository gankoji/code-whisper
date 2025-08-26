import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { TypeScriptCompiler } from "./services/typescript-compiler";
import { LLMClient } from "./services/llm-client";
import { wsMessageSchema, type WSMessage } from "@shared/schema";
import { z } from "zod";

export async function registerRoutes(app: Express): Promise<Server> {
  const compiler = new TypeScriptCompiler();
  const llmClient = new LLMClient();
  
  // REST API Routes
  app.get("/api/projects", async (req, res) => {
    try {
      const projects = await storage.getProjects();
      res.json(projects);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch projects" });
    }
  });

  app.post("/api/projects", async (req, res) => {
    try {
      const project = await storage.createProject(req.body);
      res.json(project);
    } catch (error) {
      res.status(500).json({ error: "Failed to create project" });
    }
  });

  app.get("/api/projects/:id/files", async (req, res) => {
    try {
      const files = await storage.getProjectFiles(req.params.id);
      res.json(files);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch project files" });
    }
  });

  app.get("/api/projects/:id/files/:fileId", async (req, res) => {
    try {
      const file = await storage.getProjectFile(req.params.fileId);
      if (!file) {
        return res.status(404).json({ error: "File not found" });
      }
      res.json(file);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch file" });
    }
  });

  app.post("/api/projects/:id/files", async (req, res) => {
    try {
      const file = await storage.createProjectFile({
        ...req.body,
        projectId: req.params.id,
      });
      res.json(file);
    } catch (error) {
      res.status(500).json({ error: "Failed to create file" });
    }
  });

  app.put("/api/projects/:id/files/:fileId", async (req, res) => {
    try {
      const file = await storage.updateProjectFile(req.params.fileId, req.body);
      if (!file) {
        return res.status(404).json({ error: "File not found" });
      }
      res.json(file);
    } catch (error) {
      res.status(500).json({ error: "Failed to update file" });
    }
  });

  app.delete("/api/projects/:id/files/:fileId", async (req, res) => {
    try {
      const success = await storage.deleteProjectFile(req.params.fileId);
      if (!success) {
        return res.status(404).json({ error: "File not found" });
      }
      res.json({ success });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete file" });
    }
  });

  app.get("/api/llm/status", async (req, res) => {
    try {
      const connected = await llmClient.isConnected();
      const models = connected ? await llmClient.getAvailableModels() : [];
      res.json({ connected, models });
    } catch (error) {
      res.status(500).json({ error: "Failed to check LLM status" });
    }
  });

  const httpServer = createServer(app);

  // WebSocket Server
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws: WebSocket) => {
    console.log('WebSocket client connected');

    ws.on('message', async (data: Buffer) => {
      try {
        const message = JSON.parse(data.toString()) as unknown;
        const validatedMessage = wsMessageSchema.parse(message);
        
        await handleWebSocketMessage(ws, validatedMessage);
      } catch (error) {
        console.error('WebSocket message error:', error);
        ws.send(JSON.stringify({
          type: 'error',
          data: {
            message: error instanceof Error ? error.message : 'Invalid message format',
          },
        }));
      }
    });

    ws.on('close', () => {
      console.log('WebSocket client disconnected');
    });

    // Send initial connection confirmation
    ws.send(JSON.stringify({
      type: 'connected',
      data: { message: 'WebSocket connected' },
    }));
  });

  async function handleWebSocketMessage(ws: WebSocket, message: WSMessage) {
    if (ws.readyState !== WebSocket.OPEN) return;

    switch (message.type) {
      case 'code_change':
        await handleCodeChange(ws, message.data);
        break;
      case 'execute_code':
        await handleExecuteCode(ws, message.data);
        break;
      case 'llm_message':
        await handleLlmMessage(ws, message.data);
        break;
      case 'stop_execution':
        await handleStopExecution(ws, message.data);
        break;
      default:
        ws.send(JSON.stringify({
          type: 'error',
          data: { message: 'Unknown message type' },
        }));
    }
  }

  async function handleCodeChange(ws: WebSocket, data: {
    projectId: string;
    filePath: string;
    content: string;
    cursorPosition: { line: number; column: number };
  }) {
    try {
      // Update file content
      const file = await storage.getProjectFileByPath(data.projectId, data.filePath);
      if (file) {
        await storage.updateProjectFile(file.id, { content: data.content });
      }

      // Compile code to check for errors
      const compileResult = compiler.compile(data.filePath, data.content);
      const problems = compiler.getProblems(compileResult.diagnostics);

      // Send compilation results
      ws.send(JSON.stringify({
        type: 'compilation_result',
        data: {
          success: compileResult.success,
          problems,
          filePath: data.filePath,
        },
      }));

      // Get LLM analysis of the code change
      try {
        const analysis = await llmClient.analyzeCode({
          code: data.content,
          filePath: data.filePath,
          cursorPosition: data.cursorPosition,
        });

        ws.send(JSON.stringify({
          type: 'llm_analysis',
          data: {
            analysis,
            filePath: data.filePath,
          },
        }));
      } catch (error) {
        console.error('LLM analysis error:', error);
      }
    } catch (error) {
      ws.send(JSON.stringify({
        type: 'error',
        data: { message: `Failed to handle code change: ${error}` },
      }));
    }
  }

  async function handleExecuteCode(ws: WebSocket, data: {
    projectId: string;
    filePath: string;
    lineByLine?: boolean;
  }) {
    try {
      const file = await storage.getProjectFileByPath(data.projectId, data.filePath);
      if (!file) {
        ws.send(JSON.stringify({
          type: 'error',
          data: { message: 'File not found' },
        }));
        return;
      }

      // Get all project files for multi-file compilation
      const projectFiles = await storage.getProjectFiles(data.projectId);
      const additionalFiles = new Map<string, string>();
      
      for (const pf of projectFiles) {
        if (pf.path !== data.filePath && pf.path.endsWith('.ts')) {
          additionalFiles.set(pf.path, pf.content);
        }
      }

      // Compile the code
      const compileResult = compiler.compile(data.filePath, file.content, additionalFiles);
      
      if (!compileResult.success || !compileResult.javascript) {
        const diagnosticsText = compiler.getDiagnosticsText(compileResult.diagnostics);
        ws.send(JSON.stringify({
          type: 'execution_error',
          data: { 
            message: 'Compilation failed',
            details: diagnosticsText,
          },
        }));
        return;
      }

      // Create execution session
      const session = await storage.createExecutionSession({
        projectId: data.projectId,
        filePath: data.filePath,
        output: [],
      });

      ws.send(JSON.stringify({
        type: 'execution_started',
        data: { 
          sessionId: session.id,
          filePath: data.filePath,
        },
      }));

      if (data.lineByLine) {
        // Execute line by line
        const executionGenerator = compiler.executeLineByLine(compileResult.javascript, data.filePath);
        
        for await (const result of executionGenerator) {
          // Update session with new output
          const currentSession = await storage.getExecutionSession(session.id);
          if (currentSession) {
            const updatedOutput = [...currentSession.output, ...result.output];
            await storage.updateExecutionSession(session.id, { output: updatedOutput });
          }

          ws.send(JSON.stringify({
            type: 'execution_output',
            data: {
              sessionId: session.id,
              output: result.output,
              success: result.success,
              error: result.error,
            },
          }));

          if (!result.success) break;
        }
      } else {
        // Execute all at once
        const result = await compiler.execute(compileResult.javascript, data.filePath);
        
        // Update session with output
        await storage.updateExecutionSession(session.id, { output: result.output });

        ws.send(JSON.stringify({
          type: 'execution_output',
          data: {
            sessionId: session.id,
            output: result.output,
            success: result.success,
            error: result.error,
          },
        }));
      }

      ws.send(JSON.stringify({
        type: 'execution_completed',
        data: { sessionId: session.id },
      }));

    } catch (error) {
      ws.send(JSON.stringify({
        type: 'execution_error',
        data: { message: `Execution failed: ${error}` },
      }));
    }
  }

  async function handleLlmMessage(ws: WebSocket, data: {
    projectId: string;
    message: string;
    codeContext?: string;
  }) {
    try {
      // Get or create conversation
      let conversation = await storage.getLlmConversation(data.projectId);
      
      if (!conversation) {
        conversation = await storage.createLlmConversation({
          projectId: data.projectId,
          messages: [],
        });
      }

      // Add user message
      const updatedMessages = [
        ...conversation.messages,
        {
          role: 'user' as const,
          content: data.message,
          timestamp: Date.now(),
          codeContext: data.codeContext,
        },
      ];

      // Get LLM response
      const llmMessages = updatedMessages.map(msg => ({
        role: msg.role,
        content: msg.codeContext ? `${msg.content}\n\nCode context:\n\`\`\`typescript\n${msg.codeContext}\n\`\`\`` : msg.content,
      }));

      const response = await llmClient.sendMessage(llmMessages);

      // Add assistant response
      updatedMessages.push({
        role: 'assistant',
        content: response.content,
        timestamp: Date.now(),
      });

      // Update conversation
      await storage.updateLlmConversation(conversation.id, {
        messages: updatedMessages,
      });

      ws.send(JSON.stringify({
        type: 'llm_response',
        data: {
          message: response.content,
          conversationId: conversation.id,
        },
      }));

    } catch (error) {
      ws.send(JSON.stringify({
        type: 'error',
        data: { message: `LLM error: ${error}` },
      }));
    }
  }

  async function handleStopExecution(ws: WebSocket, data: { sessionId: string }) {
    // In a real implementation, this would stop the execution
    // For now, we just acknowledge the stop request
    ws.send(JSON.stringify({
      type: 'execution_stopped',
      data: { sessionId: data.sessionId },
    }));
  }

  return httpServer;
}
