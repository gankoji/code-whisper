import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Trash2, ArrowDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ConsoleMessage {
  type: 'log' | 'error' | 'warn' | 'info' | 'system';
  message: string;
  timestamp: number;
  line?: number;
}

interface ConsoleOutputProps {
  messages: ConsoleMessage[];
  onClearConsole: () => void;
  onCommand?: (command: string) => void;
}

export function ConsoleOutput({ messages, onClearConsole, onCommand }: ConsoleOutputProps) {
  const [command, setCommand] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSubmitCommand = (e: React.FormEvent) => {
    e.preventDefault();
    if (command.trim() && onCommand) {
      onCommand(command.trim());
      setCommand('');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSubmitCommand(e);
    }
  };

  const scrollToBottom = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  };

  const formatTimestamp = (timestamp: number) => {
    return new Date(timestamp).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });
  };

  const getMessageIcon = (type: string) => {
    switch (type) {
      case 'error':
        return '❌';
      case 'warn':
        return '⚠️';
      case 'info':
      case 'system':
        return 'ℹ️';
      default:
        return '📄';
    }
  };

  const getMessageClass = (type: string) => {
    switch (type) {
      case 'error':
        return 'text-editor-error';
      case 'warn':
        return 'text-editor-warning';
      case 'info':
        return 'text-blue-300';
      case 'system':
        return 'text-gray-300';
      default:
        return 'text-editor-text';
    }
  };

  return (
    <div className="flex-1 flex flex-col">
      {/* Console Header */}
      <div className="px-4 py-2 border-b border-editor-border flex items-center justify-between">
        <span className="text-sm font-medium">Console</span>
        <div className="flex space-x-1">
          <Button
            variant="ghost"
            size="sm"
            className="p-1 h-6 w-6 hover:bg-editor-accent"
            onClick={onClearConsole}
            title="Clear Console"
            data-testid="button-clear-console"
          >
            <Trash2 className="h-3 w-3" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="p-1 h-6 w-6 hover:bg-editor-accent"
            onClick={scrollToBottom}
            title="Scroll to Bottom"
            data-testid="button-scroll-bottom"
          >
            <ArrowDown className="h-3 w-3" />
          </Button>
        </div>
      </div>

      {/* Console Content */}
      <ScrollArea className="flex-1">
        <div 
          ref={scrollRef}
          className="p-3 font-mono text-sm space-y-2 min-h-full"
          data-testid="console-messages"
        >
          {messages.length === 0 ? (
            <div className="text-gray-500 italic">
              Console output will appear here...
            </div>
          ) : (
            messages.map((message, index) => (
              <div 
                key={index} 
                className="flex items-start space-x-2"
                data-testid={`console-message-${index}`}
              >
                <span className="text-gray-500 text-xs shrink-0">
                  [{formatTimestamp(message.timestamp)}]
                </span>
                <span className="shrink-0 text-xs">
                  {getMessageIcon(message.type)}
                </span>
                <div className="flex-1 min-w-0">
                  <div className={cn("whitespace-pre-wrap break-words", getMessageClass(message.type))}>
                    {message.line && (
                      <span className="text-xs text-gray-400 mr-2">
                        Line {message.line}:
                      </span>
                    )}
                    {message.message}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </ScrollArea>

      {/* Console Input */}
      {onCommand && (
        <div className="border-t border-editor-border p-3">
          <form onSubmit={handleSubmitCommand} className="flex items-center space-x-2">
            <span className="text-gray-500 font-mono text-sm shrink-0">{'>'}</span>
            <Input
              ref={inputRef}
              type="text"
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Enter command..."
              className="flex-1 bg-transparent border-none outline-none font-mono text-sm text-editor-text focus-visible:ring-0 focus-visible:ring-offset-0"
              data-testid="input-console-command"
            />
          </form>
        </div>
      )}
    </div>
  );
}
