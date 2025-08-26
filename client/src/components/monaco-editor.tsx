import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Play, StepForward, Square, Wand2 } from 'lucide-react';
import type { ProjectFile } from '@shared/schema';

interface MonacoEditorProps {
  file?: ProjectFile;
  onCodeChange: (content: string, cursorPosition: { line: number; column: number }) => void;
  onExecute: (lineByLine?: boolean) => void;
  onStop: () => void;
  isExecuting?: boolean;
  executingLine?: number;
}

// Import Monaco Editor dynamically to avoid SSR issues
let monaco: any = null;
let monacoPromise: Promise<any> | null = null;

const loadMonaco = () => {
  if (monacoPromise) return monacoPromise;
  
  monacoPromise = import('monaco-editor').then((monacoModule) => {
    monaco = monacoModule;
    return monacoModule;
  });
  
  return monacoPromise;
};

export function MonacoEditor({ 
  file, 
  onCodeChange, 
  onExecute, 
  onStop, 
  isExecuting = false,
  executingLine 
}: MonacoEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [currentLine, setCurrentLine] = useState(1);
  const [currentColumn, setCurrentColumn] = useState(1);

  useEffect(() => {
    loadMonaco().then(() => {
      if (containerRef.current && !editorRef.current) {
        // Configure TypeScript compiler options
        monaco.languages.typescript.typescriptDefaults.setCompilerOptions({
          target: monaco.languages.typescript.ScriptTarget.ES2020,
          module: monaco.languages.typescript.ModuleKind.CommonJS,
          strict: true,
          esModuleInterop: true,
          skipLibCheck: true,
          allowJs: true,
          declaration: true,
          noEmit: false,
        });

        // Set editor theme
        monaco.editor.defineTheme('vs-dark-custom', {
          base: 'vs-dark',
          inherit: true,
          rules: [
            { token: 'comment', foreground: '6A9955' },
            { token: 'keyword', foreground: 'C586C0' },
            { token: 'string', foreground: 'CE9178' },
            { token: 'number', foreground: 'B5CEA8' },
            { token: 'type', foreground: '4EC9B0' },
            { token: 'class', foreground: '4EC9B0' },
            { token: 'function', foreground: 'DCDCAA' },
            { token: 'variable', foreground: '9CDCFE' },
          ],
          colors: {
            'editor.background': '#1E1E1E',
            'editor.foreground': '#CCCCCC',
            'editor.lineHighlightBackground': '#2D2D30',
            'editor.selectionBackground': '#264F78',
            'editor.inactiveSelectionBackground': '#3A3D41',
            'editorLineNumber.foreground': '#858585',
            'editorLineNumber.activeForeground': '#CCCCCC',
            'editorGutter.background': '#1E1E1E',
          },
        });

        // Create editor instance
        editorRef.current = monaco.editor.create(containerRef.current, {
          value: file?.content || '',
          language: 'typescript',
          theme: 'vs-dark-custom',
          automaticLayout: true,
          fontSize: 14,
          fontFamily: 'Monaco, Menlo, Consolas, monospace',
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          wordWrap: 'on',
          lineNumbers: 'on',
          glyphMargin: true,
          folding: true,
          lineDecorationsWidth: 10,
          lineNumbersMinChars: 3,
          renderLineHighlight: 'line',
        });

        // Handle content changes
        editorRef.current.onDidChangeModelContent(() => {
          const content = editorRef.current.getValue();
          const position = editorRef.current.getPosition();
          onCodeChange(content, { line: position.lineNumber, column: position.column });
        });

        // Handle cursor position changes
        editorRef.current.onDidChangeCursorPosition((e: any) => {
          setCurrentLine(e.position.lineNumber);
          setCurrentColumn(e.position.column);
        });

        setIsLoading(false);
      }
    });

    return () => {
      if (editorRef.current) {
        editorRef.current.dispose();
        editorRef.current = null;
      }
    };
  }, []);

  // Update editor content when file changes
  useEffect(() => {
    if (editorRef.current && file) {
      const currentValue = editorRef.current.getValue();
      if (currentValue !== file.content) {
        editorRef.current.setValue(file.content);
      }
    }
  }, [file?.content]);

  // Update execution line highlighting
  useEffect(() => {
    if (editorRef.current && executingLine) {
      const decorations = editorRef.current.deltaDecorations([], [
        {
          range: new monaco.Range(executingLine, 1, executingLine, 1),
          options: {
            isWholeLine: true,
            className: 'executing-line',
            glyphMarginClassName: 'executing-line-glyph',
            linesDecorationsClassName: 'executing-line-decoration',
          },
        },
      ]);

      return () => {
        if (editorRef.current) {
          editorRef.current.deltaDecorations(decorations, []);
        }
      };
    }
  }, [executingLine]);

  const handleFormatCode = () => {
    if (editorRef.current) {
      editorRef.current.getAction('editor.action.formatDocument').run();
    }
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex flex-col bg-editor-bg">
        <div className="flex-1 flex items-center justify-center">
          <div className="text-sm text-gray-400">Loading editor...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-editor-bg">
      {/* Editor Tabs */}
      <div className="bg-editor-surface border-b border-editor-border flex items-center overflow-x-auto">
        {file && (
          <div className="flex items-center px-4 py-3 border-r border-editor-border bg-editor-accent cursor-pointer min-w-0">
            <div className="w-3 h-3 bg-editor-warning rounded-sm mr-2" />
            <span className="text-sm truncate" data-testid={`tab-${file.path}`}>{file.path}</span>
          </div>
        )}
      </div>

      {/* Execution Controls */}
      <div className="bg-editor-surface border-b border-editor-border px-4 py-2 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <Button
            className="bg-editor-success hover:bg-green-600 text-white px-3 py-1 text-sm flex items-center space-x-2"
            onClick={() => onExecute(false)}
            disabled={isExecuting || !file}
            data-testid="button-run"
          >
            <Play className="h-4 w-4" />
            <span>Run</span>
          </Button>
          <Button
            className="bg-editor-warning hover:bg-yellow-600 text-black px-3 py-1 text-sm flex items-center space-x-2"
            onClick={() => onExecute(true)}
            disabled={isExecuting || !file}
            data-testid="button-step"
          >
            <StepForward className="h-4 w-4" />
            <span>Step</span>
          </Button>
          <Button
            className="bg-editor-error hover:bg-red-600 text-white px-3 py-1 text-sm flex items-center space-x-2"
            onClick={onStop}
            disabled={!isExecuting}
            data-testid="button-stop"
          >
            <Square className="h-4 w-4" />
            <span>Stop</span>
          </Button>
          <div className="h-4 border-l border-editor-border" />
          <Button
            variant="ghost"
            className="text-editor-text hover:bg-editor-accent px-2 py-1 text-sm"
            onClick={handleFormatCode}
            disabled={!file}
            data-testid="button-format"
          >
            <Wand2 className="h-4 w-4 mr-1" />
            Format
          </Button>
        </div>
        
        <div className="flex items-center space-x-2 text-xs">
          <span data-testid="cursor-position">
            Line: <span className="font-mono">{currentLine}</span>
          </span>
          <span>
            Col: <span className="font-mono">{currentColumn}</span>
          </span>
          <span>TypeScript: 5.3.2</span>
        </div>
      </div>

      {/* Code Editor */}
      <div className="flex-1 relative">
        <div 
          ref={containerRef} 
          className="absolute inset-0"
          data-testid="monaco-editor"
        />
        
        {/* Execution Indicator Overlay */}
        {isExecuting && (
          <div className="absolute top-4 right-4 bg-editor-warning text-black px-3 py-1 rounded text-sm flex items-center space-x-2">
            <div className="w-2 h-2 bg-black rounded-full animate-pulse" />
            <span data-testid="execution-status">
              {executingLine ? `Executing line ${executingLine}...` : 'Executing...'}
            </span>
          </div>
        )}
      </div>

      <style>{`
        .executing-line {
          background-color: rgba(255, 204, 2, 0.2) !important;
        }
        
        .executing-line-glyph {
          background-color: #FFCC02 !important;
          width: 4px !important;
        }
        
        .executing-line-decoration {
          background-color: #FFCC02 !important;
          width: 4px !important;
        }
      `}</style>
    </div>
  );
}
