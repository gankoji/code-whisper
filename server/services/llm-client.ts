import fetch from 'node-fetch';

export interface LLMMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface LLMResponse {
  content: string;
  model: string;
  tokensUsed?: number;
}

export interface CodeAnalysisRequest {
  code: string;
  filePath: string;
  cursorPosition?: {
    line: number;
    column: number;
  };
  context?: string;
}

export class LLMClient {
  private apiUrl: string;
  private model: string;

  constructor() {
    this.apiUrl = process.env.OLLAMA_API_URL || 'http://localhost:11434';
    this.model = process.env.OLLAMA_MODEL || 'llama3.1:8b';
  }

  async isConnected(): Promise<boolean> {
    try {
      const response = await fetch(`${this.apiUrl}/api/tags`);
      return response.ok;
    } catch {
      return false;
    }
  }

  async getAvailableModels(): Promise<string[]> {
    try {
      const response = await fetch(`${this.apiUrl}/api/tags`);
      if (!response.ok) return [];
      
      const data = await response.json() as { models: { name: string }[] };
      return data.models.map(model => model.name);
    } catch {
      return [];
    }
  }

  async sendMessage(messages: LLMMessage[]): Promise<LLMResponse> {
    try {
      const response = await fetch(`${this.apiUrl}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: this.model,
          messages,
          stream: false,
        }),
      });

      if (!response.ok) {
        throw new Error(`LLM API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json() as {
        message: { content: string };
        model: string;
        done: boolean;
      };

      return {
        content: data.message.content,
        model: data.model,
      };
    } catch (error) {
      throw new Error(`Failed to communicate with LLM: ${error}`);
    }
  }

  async analyzeCode(request: CodeAnalysisRequest): Promise<string> {
    const systemPrompt = `You are an expert TypeScript/JavaScript developer and code reviewer. 
    Analyze the provided code and give helpful insights, suggestions for improvement, or answer questions about it. 
    Be concise but thorough. Focus on:
    - Code quality and best practices
    - Potential bugs or issues
    - Performance improvements
    - Type safety (for TypeScript)
    - Readability and maintainability
    
    If the user's cursor is at a specific position, pay special attention to that area.`;

    const userPrompt = `File: ${request.filePath}
    ${request.cursorPosition ? `Cursor at line ${request.cursorPosition.line}, column ${request.cursorPosition.column}` : ''}
    
    Code:
    \`\`\`typescript
    ${request.code}
    \`\`\`
    
    ${request.context ? `Additional context: ${request.context}` : ''}
    
    Please analyze this code and provide insights or suggestions.`;

    const messages: LLMMessage[] = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ];

    const response = await this.sendMessage(messages);
    return response.content;
  }

  async explainError(error: string, code: string, filePath: string): Promise<string> {
    const systemPrompt = `You are an expert TypeScript/JavaScript developer. 
    Help explain compilation errors or runtime errors in a clear and helpful way. 
    Provide suggestions on how to fix them.`;

    const userPrompt = `File: ${filePath}
    
    Error: ${error}
    
    Code:
    \`\`\`typescript
    ${code}
    \`\`\`
    
    Please explain this error and suggest how to fix it.`;

    const messages: LLMMessage[] = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ];

    const response = await this.sendMessage(messages);
    return response.content;
  }

  async suggestImprovements(code: string, filePath: string): Promise<string> {
    const systemPrompt = `You are an expert TypeScript/JavaScript developer. 
    Review the provided code and suggest improvements for:
    - Code quality and best practices
    - Performance optimizations
    - Type safety improvements
    - Readability and maintainability
    - Security considerations
    
    Provide specific, actionable suggestions with code examples where helpful.`;

    const userPrompt = `File: ${filePath}
    
    Code:
    \`\`\`typescript
    ${code}
    \`\`\`
    
    Please review this code and suggest improvements.`;

    const messages: LLMMessage[] = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ];

    const response = await this.sendMessage(messages);
    return response.content;
  }

  async generateCode(description: string, context?: string): Promise<string> {
    const systemPrompt = `You are an expert TypeScript/JavaScript developer. 
    Generate clean, well-typed TypeScript code based on the user's description. 
    Follow best practices and include appropriate comments.`;

    const userPrompt = `${context ? `Context: ${context}\n\n` : ''}Generate TypeScript code for: ${description}`;

    const messages: LLMMessage[] = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ];

    const response = await this.sendMessage(messages);
    return response.content;
  }
}
