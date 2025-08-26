import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Trash2, Send, Bot, User } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  codeContext?: string;
}

interface LLMChatProps {
  messages: ChatMessage[];
  onSendMessage: (message: string, codeContext?: string) => void;
  onClearChat: () => void;
  isLoading?: boolean;
  modelName?: string;
  currentCode?: string;
}

export function LLMChat({ 
  messages, 
  onSendMessage, 
  onClearChat, 
  isLoading = false,
  modelName = 'Llama-3.1-8B',
  currentCode
}: LLMChatProps) {
  const [message, setMessage] = useState('');
  const [includeCodeContext, setIncludeCodeContext] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (message.trim() && !isLoading) {
      const codeContext = includeCodeContext ? currentCode : undefined;
      onSendMessage(message.trim(), codeContext);
      setMessage('');
      setIncludeCodeContext(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const formatTimestamp = (timestamp: number) => {
    return new Date(timestamp).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  const formatMessage = (content: string) => {
    // Simple markdown-like formatting for code blocks
    const parts = content.split(/(```[\s\S]*?```|`[^`]+`)/);
    
    return parts.map((part, index) => {
      if (part.startsWith('```') && part.endsWith('```')) {
        // Code block
        const code = part.slice(3, -3);
        const lines = code.split('\n');
        const language = lines[0]?.trim() || '';
        const codeContent = language ? lines.slice(1).join('\n') : code;
        
        return (
          <pre key={index} className="bg-editor-bg border border-editor-border rounded p-3 my-2 overflow-x-auto">
            {language && (
              <div className="text-xs text-gray-400 mb-2 border-b border-editor-border pb-1">
                {language}
              </div>
            )}
            <code className="text-sm font-mono">{codeContent}</code>
          </pre>
        );
      } else if (part.startsWith('`') && part.endsWith('`')) {
        // Inline code
        const code = part.slice(1, -1);
        return (
          <code key={index} className="bg-editor-accent px-1 py-0.5 rounded text-sm font-mono">
            {code}
          </code>
        );
      } else {
        // Regular text
        return <span key={index}>{part}</span>;
      }
    });
  };

  return (
    <div className="flex-1 flex flex-col">
      {/* LLM Header */}
      <div className="px-4 py-2 border-b border-editor-border flex items-center justify-between">
        <span className="text-sm font-medium">LLM Assistant</span>
        <div className="flex items-center space-x-2">
          <div className="text-xs text-gray-400" data-testid="model-name">
            {modelName}
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="p-1 h-6 w-6 hover:bg-editor-accent"
            onClick={onClearChat}
            title="Clear Chat"
            data-testid="button-clear-chat"
          >
            <Trash2 className="h-3 w-3" />
          </Button>
        </div>
      </div>

      {/* Chat Messages */}
      <ScrollArea className="flex-1">
        <div 
          ref={scrollRef}
          className="p-3 space-y-4"
          data-testid="chat-messages"
        >
          {messages.length === 0 ? (
            <div className="text-center text-gray-500 mt-8">
              <Bot className="h-12 w-12 mx-auto mb-4 text-gray-400" />
              <p className="text-sm">Start a conversation with your AI assistant!</p>
              <p className="text-xs mt-2">Ask questions about your code, request suggestions, or get help with debugging.</p>
            </div>
          ) : (
            messages.map((msg, index) => (
              <div
                key={index}
                className={cn(
                  "flex items-start space-x-3",
                  msg.role === 'user' ? "justify-end" : "justify-start"
                )}
                data-testid={`chat-message-${index}`}
              >
                {msg.role === 'assistant' && (
                  <div className="w-8 h-8 bg-editor-primary rounded-full flex items-center justify-center shrink-0">
                    <Bot className="h-4 w-4 text-white" />
                  </div>
                )}
                
                <div
                  className={cn(
                    "rounded-lg p-3 max-w-[80%]",
                    msg.role === 'user'
                      ? "bg-editor-primary text-white"
                      : "bg-editor-accent text-editor-text"
                  )}
                >
                  <div className="text-sm whitespace-pre-wrap break-words">
                    {formatMessage(msg.content)}
                  </div>
                  
                  {msg.codeContext && (
                    <details className="mt-2">
                      <summary className="text-xs text-gray-400 cursor-pointer">
                        Code context included
                      </summary>
                      <pre className="text-xs bg-editor-bg border border-editor-border rounded p-2 mt-1 overflow-x-auto">
                        <code>{msg.codeContext}</code>
                      </pre>
                    </details>
                  )}
                  
                  <div className="text-xs text-gray-400 mt-2">
                    {formatTimestamp(msg.timestamp)}
                  </div>
                </div>
                
                {msg.role === 'user' && (
                  <div className="w-8 h-8 bg-editor-success rounded-full flex items-center justify-center shrink-0">
                    <User className="h-4 w-4 text-white" />
                  </div>
                )}
              </div>
            ))
          )}
          
          {isLoading && (
            <div className="flex items-start space-x-3">
              <div className="w-8 h-8 bg-editor-primary rounded-full flex items-center justify-center">
                <Bot className="h-4 w-4 text-white" />
              </div>
              <div className="bg-editor-accent rounded-lg p-3">
                <div className="flex items-center space-x-2">
                  <div className="flex space-x-1">
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-pulse" />
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-pulse" style={{ animationDelay: '0.2s' }} />
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-pulse" style={{ animationDelay: '0.4s' }} />
                  </div>
                  <span className="text-xs text-gray-400">Thinking...</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Chat Input */}
      <div className="border-t border-editor-border p-3">
        <form onSubmit={handleSubmit} className="space-y-3">
          {currentCode && (
            <label className="flex items-center space-x-2 text-xs">
              <input
                type="checkbox"
                checked={includeCodeContext}
                onChange={(e) => setIncludeCodeContext(e.target.checked)}
                className="rounded"
                data-testid="checkbox-include-code"
              />
              <span>Include current code as context</span>
            </label>
          )}
          
          <div className="flex items-end space-x-2">
            <Textarea
              ref={textareaRef}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask the LLM about your code..."
              className="flex-1 bg-editor-bg border border-editor-border text-sm resize-none"
              rows={2}
              disabled={isLoading}
              data-testid="textarea-chat-input"
            />
            <Button
              type="submit"
              className="bg-editor-primary hover:bg-blue-600 text-white p-3"
              disabled={!message.trim() || isLoading}
              data-testid="button-send-message"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
