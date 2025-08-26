import { useState, useEffect, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileExplorer } from '@/components/file-explorer';
import { MonacoEditor } from '@/components/monaco-editor';
import { ConsoleOutput } from '@/components/console-output';
import { LLMChat } from '@/components/llm-chat';
import { ProblemsPanel } from '@/components/problems-panel';
import { Button } from '@/components/ui/button';
import { useWebSocket } from '@/hooks/use-websocket';
import { Code, Cpu, Activity } from 'lucide-react';
import type { ProjectFile } from '@shared/schema';
import type { ConsoleMessage } from '@/components/console-output';
import type { ChatMessage } from '@/components/llm-chat';
import type { Problem } from '@/components/problems-panel';

export default function REPLPage() {
  const [selectedFile, setSelectedFile] = useState<ProjectFile | undefined>();
  const [activeTab, setActiveTab] = useState<'console' | 'llm' | 'problems'>('console');
  const [consoleMessages, setConsoleMessages] = useState<ConsoleMessage[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [problems, setProblems] = useState<Problem[]>([]);
  const [isExecuting, setIsExecuting] = useState(false);
  const [executingLine, setExecutingLine] = useState<number | undefined>();
  const [currentExecutionSession, setCurrentExecutionSession] = useState<string | undefined>();
  const [llmStatus, setLlmStatus] = useState<{ connected: boolean; model?: string }>({ connected: false });

  // Get the default project (first available project)
  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ['/api/projects'],
  });
  
  const defaultProject = projects[0];

  // Get LLM status
  const { data: llmStatusData } = useQuery<{ connected: boolean; models: string[] }>({
    queryKey: ['/api/llm/status'],
    refetchInterval: 30000, // Check every 30 seconds
  });

  useEffect(() => {
    if (llmStatusData) {
      setLlmStatus({
        connected: llmStatusData.connected,
        model: llmStatusData.models?.[0] || 'Llama-3.1-8B',
      });
    }
  }, [llmStatusData]);

  // WebSocket connection for real-time communication
  const { isConnected, sendMessage } = useWebSocket({
    onMessage: handleWebSocketMessage,
  });

  function handleWebSocketMessage(message: any) {
    switch (message.type) {
      case 'connected':
        addConsoleMessage('system', 'WebSocket connected');
        break;
        
      case 'compilation_result':
        if (message.data.problems) {
          setProblems(message.data.problems);
        }
        break;
        
      case 'execution_started':
        setIsExecuting(true);
        setCurrentExecutionSession(message.data.sessionId);
        addConsoleMessage('info', `Running: ${message.data.filePath}`);
        break;
        
      case 'execution_output':
        if (message.data.output) {
          message.data.output.forEach((output: any) => {
            addConsoleMessage(output.type, output.message, output.line);
            if (output.line) {
              setExecutingLine(output.line);
            }
          });
        }
        break;
        
      case 'execution_completed':
        setIsExecuting(false);
        setExecutingLine(undefined);
        setCurrentExecutionSession(undefined);
        addConsoleMessage('info', 'Execution completed');
        break;
        
      case 'execution_error':
        setIsExecuting(false);
        setExecutingLine(undefined);
        setCurrentExecutionSession(undefined);
        addConsoleMessage('error', message.data.message);
        break;
        
      case 'llm_analysis':
        addChatMessage('assistant', message.data.analysis);
        break;
        
      case 'llm_response':
        addChatMessage('assistant', message.data.message);
        break;
        
      case 'error':
        addConsoleMessage('error', message.data.message);
        break;
    }
  }

  const addConsoleMessage = useCallback((type: ConsoleMessage['type'], message: string, line?: number) => {
    setConsoleMessages(prev => [...prev, {
      type,
      message,
      timestamp: Date.now(),
      line,
    }]);
  }, []);

  const addChatMessage = useCallback((role: ChatMessage['role'], content: string, codeContext?: string) => {
    setChatMessages(prev => [...prev, {
      role,
      content,
      timestamp: Date.now(),
      codeContext,
    }]);
  }, []);

  const handleFileSelect = (file: ProjectFile) => {
    setSelectedFile(file);
  };

  const handleCodeChange = useCallback((content: string, cursorPosition: { line: number; column: number }) => {
    if (selectedFile && defaultProject) {
      // Update local file state
      setSelectedFile(prev => prev ? { ...prev, content } : prev);
      
      // Send code change to server
      sendMessage({
        type: 'code_change',
        data: {
          projectId: defaultProject.id,
          filePath: selectedFile.path,
          content,
          cursorPosition,
        },
      });
    }
  }, [selectedFile, defaultProject, sendMessage]);

  const handleExecuteCode = (lineByLine: boolean = false) => {
    if (selectedFile && defaultProject) {
      sendMessage({
        type: 'execute_code',
        data: {
          projectId: defaultProject.id,
          filePath: selectedFile.path,
          lineByLine,
        },
      });
    }
  };

  const handleStopExecution = () => {
    if (currentExecutionSession) {
      sendMessage({
        type: 'stop_execution',
        data: {
          sessionId: currentExecutionSession,
        },
      });
    }
  };

  const handleRunProject = () => {
    if (selectedFile) {
      handleExecuteCode(false);
    } else {
      addConsoleMessage('error', 'No file selected');
    }
  };

  const handleSendChatMessage = (message: string, codeContext?: string) => {
    if (defaultProject) {
      addChatMessage('user', message, codeContext);
      
      sendMessage({
        type: 'llm_message',
        data: {
          projectId: defaultProject.id,
          message,
          codeContext,
        },
      });
    }
  };

  const handleClearConsole = () => {
    setConsoleMessages([]);
  };

  const handleClearChat = () => {
    setChatMessages([]);
  };

  const handleGoToProblem = (problem: Problem) => {
    // This would navigate to the specific line in the editor
    // For now, we'll just switch to the editor view
    console.log('Go to problem:', problem);
  };

  if (!defaultProject) {
    return (
      <div className="h-screen flex items-center justify-center bg-editor-bg text-editor-text">
        <div className="text-center">
          <Code className="h-12 w-12 mx-auto mb-4 text-gray-400" />
          <p>Loading project...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-editor-bg text-editor-text">
      {/* Title Bar */}
      <div className="bg-editor-accent border-b border-editor-border px-4 py-2 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <Code className="text-editor-primary text-lg" />
          <h1 className="text-sm font-medium">TypeScript REPL with LLM</h1>
        </div>
        <div className="flex items-center space-x-2 text-xs">
          <div className="flex items-center space-x-1" data-testid="connection-status">
            <div className={`w-2 h-2 rounded-full ${llmStatus.connected ? 'bg-editor-success' : 'bg-editor-error'}`} />
            <span>{llmStatus.connected ? 'LLM Connected' : 'LLM Disconnected'}</span>
          </div>
          <div className="flex items-center space-x-1">
            <Cpu className="text-editor-primary" />
            <span data-testid="model-name">{llmStatus.model || 'No Model'}</span>
          </div>
          <div className="flex items-center space-x-1">
            <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-editor-success' : 'bg-editor-error'}`} />
            <span>{isConnected ? 'WebSocket Connected' : 'WebSocket Disconnected'}</span>
          </div>
        </div>
      </div>

      {/* Main Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* File Explorer */}
        <FileExplorer
          projectId={defaultProject.id}
          selectedFile={selectedFile?.path}
          onFileSelect={handleFileSelect}
          onRunProject={handleRunProject}
        />

        {/* Editor Pane */}
        <MonacoEditor
          file={selectedFile}
          onCodeChange={handleCodeChange}
          onExecute={handleExecuteCode}
          onStop={handleStopExecution}
          isExecuting={isExecuting}
          executingLine={executingLine}
        />

        {/* Output and LLM Pane */}
        <div className="w-96 bg-editor-surface border-l border-editor-border flex flex-col min-w-[300px] max-w-[600px]">
          {/* Pane Tabs */}
          <div className="flex border-b border-editor-border">
            <Button
              variant="ghost"
              className={`px-4 py-3 text-sm font-medium border-r border-editor-border rounded-none ${
                activeTab === 'console' ? 'bg-editor-accent' : 'hover:bg-editor-accent'
              }`}
              onClick={() => setActiveTab('console')}
              data-testid="tab-console"
            >
              <Activity className="h-4 w-4 mr-2" />
              Console
            </Button>
            <Button
              variant="ghost"
              className={`px-4 py-3 text-sm font-medium border-r border-editor-border rounded-none ${
                activeTab === 'llm' ? 'bg-editor-accent' : 'hover:bg-editor-accent'
              }`}
              onClick={() => setActiveTab('llm')}
              data-testid="tab-llm"
            >
              <Code className="h-4 w-4 mr-2" />
              LLM Assistant
            </Button>
            <Button
              variant="ghost"
              className={`px-4 py-3 text-sm font-medium rounded-none ${
                activeTab === 'problems' ? 'bg-editor-accent' : 'hover:bg-editor-accent'
              }`}
              onClick={() => setActiveTab('problems')}
              data-testid="tab-problems"
            >
              <Activity className="h-4 w-4 mr-2" />
              Problems
            </Button>
          </div>

          {/* Tab Content */}
          {activeTab === 'console' && (
            <ConsoleOutput
              messages={consoleMessages}
              onClearConsole={handleClearConsole}
            />
          )}

          {activeTab === 'llm' && (
            <LLMChat
              messages={chatMessages}
              onSendMessage={handleSendChatMessage}
              onClearChat={handleClearChat}
              modelName={llmStatus.model}
              currentCode={selectedFile?.content}
            />
          )}

          {activeTab === 'problems' && (
            <ProblemsPanel
              problems={problems}
              onGoToProblem={handleGoToProblem}
            />
          )}
        </div>
      </div>

      {/* Status Bar */}
      <div className="bg-editor-accent border-t border-editor-border px-4 py-2 flex items-center justify-between text-xs">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-1">
            <Code className="text-editor-primary h-3 w-3" />
            <span data-testid="project-name">{defaultProject.name}</span>
          </div>
          <div className="flex items-center space-x-1">
            <Activity className="text-gray-400 h-3 w-3" />
            <span data-testid="sync-status">All changes saved</span>
          </div>
          {selectedFile && (
            <div className="flex items-center space-x-1">
              <span data-testid="selected-file">{selectedFile.path}</span>
            </div>
          )}
        </div>
        <div className="flex items-center space-x-4">
          <div data-testid="file-encoding">UTF-8</div>
          <div data-testid="line-endings">LF</div>
          <div data-testid="language-mode">TypeScript</div>
          <div className="flex items-center space-x-1">
            <div className={`w-2 h-2 rounded-full ${llmStatus.connected ? 'bg-editor-success' : 'bg-editor-error'}`} />
            <span data-testid="llm-status">{llmStatus.connected ? 'LLM Ready' : 'LLM Offline'}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
