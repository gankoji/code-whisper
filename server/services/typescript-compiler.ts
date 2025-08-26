import * as ts from "typescript";
import { VM } from "vm2";
import * as path from "path";

export interface CompileResult {
  success: boolean;
  output?: string;
  diagnostics: ts.Diagnostic[];
  javascript?: string;
}

export interface ExecutionResult {
  success: boolean;
  output: Array<{
    type: 'log' | 'error' | 'warn';
    message: string;
    timestamp: number;
    line?: number;
  }>;
  error?: string;
}

export class TypeScriptCompiler {
  private compilerOptions: ts.CompilerOptions;

  constructor() {
    this.compilerOptions = {
      target: ts.ScriptTarget.ES2020,
      module: ts.ModuleKind.CommonJS,
      strict: true,
      esModuleInterop: true,
      skipLibCheck: true,
      forceConsistentCasingInFileNames: true,
      noEmitOnError: false,
      noImplicitAny: true,
      noImplicitReturns: true,
      noImplicitThis: true,
      noUnusedLocals: false,
      noUnusedParameters: false,
      exactOptionalPropertyTypes: false,
    };
  }

  compile(fileName: string, sourceCode: string, additionalFiles: Map<string, string> = new Map()): CompileResult {
    const sourceFiles = new Map<string, string>();
    sourceFiles.set(fileName, sourceCode);
    
    // Add additional files (for multi-file projects)
    additionalFiles.forEach((content, filePath) => {
      sourceFiles.set(filePath, content);
    });

    // Create virtual file system
    const files = new Map<string, ts.SourceFile>();
    sourceFiles.forEach((content, filePath) => {
      const sourceFile = ts.createSourceFile(
        filePath,
        content,
        ts.ScriptTarget.ES2020,
        true
      );
      files.set(filePath, sourceFile);
    });

    // Create compiler host
    const host: ts.CompilerHost = {
      getSourceFile: (fileName: string) => {
        return files.get(fileName);
      },
      writeFile: () => {},
      getCurrentDirectory: () => process.cwd(),
      getDirectories: () => [],
      fileExists: (fileName: string) => files.has(fileName),
      readFile: (fileName: string) => {
        const file = files.get(fileName);
        return file?.text;
      },
      getCanonicalFileName: (fileName: string) => fileName,
      useCaseSensitiveFileNames: () => true,
      getNewLine: () => "\n",
      getDefaultLibFileName: (options: ts.CompilerOptions) => ts.getDefaultLibFilePath(options),
      resolveModuleNames: (moduleNames: string[], containingFile: string) => {
        return moduleNames.map(moduleName => {
          // Handle relative imports
          if (moduleName.startsWith('./') || moduleName.startsWith('../')) {
            const resolvedPath = path.resolve(path.dirname(containingFile), moduleName + '.ts');
            const normalizedPath = resolvedPath.replace(/\\/g, '/');
            if (files.has(normalizedPath)) {
              return {
                resolvedFileName: normalizedPath,
                isExternalLibraryImport: false,
              };
            }
          }
          return undefined;
        });
      },
    };

    // Create program
    const program = ts.createProgram([fileName], this.compilerOptions, host);
    const diagnostics = ts.getPreEmitDiagnostics(program);

    // Generate JavaScript
    let javascript = '';
    const emitResult = program.emit(undefined, (fileName, data) => {
      if (fileName.endsWith('.js')) {
        javascript = data;
      }
    });

    return {
      success: diagnostics.length === 0 && !emitResult.emitSkipped,
      javascript,
      diagnostics: [...diagnostics, ...emitResult.diagnostics],
    };
  }

  async execute(javascript: string, fileName: string): Promise<ExecutionResult> {
    const output: ExecutionResult['output'] = [];
    let executionError: string | undefined;

    try {
      // Create a VM instance with limited access
      const vm = new VM({
        timeout: 5000, // 5 second timeout
        sandbox: {
          console: {
            log: (...args: any[]) => {
              output.push({
                type: 'log',
                message: args.map(arg => 
                  typeof arg === 'object' ? JSON.stringify(arg, null, 2) : String(arg)
                ).join(' '),
                timestamp: Date.now(),
              });
            },
            error: (...args: any[]) => {
              output.push({
                type: 'error',
                message: args.map(arg => String(arg)).join(' '),
                timestamp: Date.now(),
              });
            },
            warn: (...args: any[]) => {
              output.push({
                type: 'warn',
                message: args.map(arg => String(arg)).join(' '),
                timestamp: Date.now(),
              });
            },
          },
          setTimeout,
          setInterval,
          clearTimeout,
          clearInterval,
          Math,
          Date,
          JSON,
          Array,
          Object,
          String,
          Number,
          Boolean,
          RegExp,
          Error,
          Promise,
        },
      });

      // Execute the JavaScript code
      await vm.run(javascript, fileName);

      return {
        success: true,
        output,
      };
    } catch (error) {
      executionError = error instanceof Error ? error.message : String(error);
      
      output.push({
        type: 'error',
        message: executionError,
        timestamp: Date.now(),
      });

      return {
        success: false,
        output,
        error: executionError,
      };
    }
  }

  async *executeLineByLine(javascript: string, fileName: string): AsyncGenerator<ExecutionResult, void, unknown> {
    const lines = javascript.split('\n').filter(line => line.trim());
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const lineNumber = i + 1;
      
      try {
        const result = await this.execute(line, `${fileName}:${lineNumber}`);
        yield {
          ...result,
          output: result.output.map(item => ({
            ...item,
            line: lineNumber,
          })),
        };
        
        // Add a small delay for visualization
        await new Promise(resolve => setTimeout(resolve, 500));
      } catch (error) {
        yield {
          success: false,
          output: [{
            type: 'error',
            message: error instanceof Error ? error.message : String(error),
            timestamp: Date.now(),
            line: lineNumber,
          }],
          error: error instanceof Error ? error.message : String(error),
        };
        break;
      }
    }
  }

  getDiagnosticsText(diagnostics: ts.Diagnostic[]): string {
    return diagnostics.map(diagnostic => {
      if (diagnostic.file) {
        const { line, character } = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start!);
        const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n");
        return `${diagnostic.file.fileName} (${line + 1},${character + 1}): ${message}`;
      } else {
        return ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n");
      }
    }).join('\n');
  }

  getProblems(diagnostics: ts.Diagnostic[]) {
    return diagnostics.map(diagnostic => {
      const severity = diagnostic.category === ts.DiagnosticCategory.Error ? 'error' :
                      diagnostic.category === ts.DiagnosticCategory.Warning ? 'warning' : 'info';
      
      let location = '';
      let line = 0;
      let character = 0;
      
      if (diagnostic.file && diagnostic.start !== undefined) {
        const pos = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start);
        line = pos.line + 1;
        character = pos.character + 1;
        location = `${diagnostic.file.fileName}(${line},${character})`;
      }
      
      const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n");
      
      return {
        severity,
        message,
        location,
        line,
        character,
        code: diagnostic.code,
      };
    });
  }
}
