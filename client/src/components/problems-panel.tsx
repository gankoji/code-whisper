import { ScrollArea } from '@/components/ui/scroll-area';
import { AlertCircle, AlertTriangle, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface Problem {
  severity: 'error' | 'warning' | 'info';
  message: string;
  location: string;
  line: number;
  character: number;
  code?: number;
}

interface ProblemsPanelProps {
  problems: Problem[];
  onGoToProblem: (problem: Problem) => void;
}

export function ProblemsPanel({ problems, onGoToProblem }: ProblemsPanelProps) {
  const errorCount = problems.filter(p => p.severity === 'error').length;
  const warningCount = problems.filter(p => p.severity === 'warning').length;
  const infoCount = problems.filter(p => p.severity === 'info').length;

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'error':
        return <AlertCircle className="h-4 w-4 text-editor-error" />;
      case 'warning':
        return <AlertTriangle className="h-4 w-4 text-editor-warning" />;
      case 'info':
        return <Info className="h-4 w-4 text-blue-400" />;
      default:
        return <Info className="h-4 w-4 text-gray-400" />;
    }
  };

  const getSeverityTextClass = (severity: string) => {
    switch (severity) {
      case 'error':
        return 'text-editor-error';
      case 'warning':
        return 'text-editor-warning';
      case 'info':
        return 'text-blue-400';
      default:
        return 'text-gray-400';
    }
  };

  return (
    <div className="flex-1 flex flex-col">
      {/* Problems Header */}
      <div className="px-4 py-2 border-b border-editor-border flex items-center justify-between">
        <span className="text-sm font-medium">Problems</span>
        <div className="flex items-center space-x-4 text-xs">
          {errorCount > 0 && (
            <span className="text-editor-error" data-testid="error-count">
              {errorCount} error{errorCount !== 1 ? 's' : ''}
            </span>
          )}
          {warningCount > 0 && (
            <span className="text-editor-warning" data-testid="warning-count">
              {warningCount} warning{warningCount !== 1 ? 's' : ''}
            </span>
          )}
          {infoCount > 0 && (
            <span className="text-blue-400" data-testid="info-count">
              {infoCount} info
            </span>
          )}
        </div>
      </div>

      {/* Problems List */}
      <ScrollArea className="flex-1">
        <div data-testid="problems-list">
          {problems.length === 0 ? (
            <div className="p-4 text-center text-gray-500 text-sm">
              No problems detected
            </div>
          ) : (
            problems.map((problem, index) => (
              <div
                key={index}
                className="px-4 py-3 border-b border-editor-border hover:bg-editor-accent cursor-pointer transition-colors"
                onClick={() => onGoToProblem(problem)}
                data-testid={`problem-${index}`}
              >
                <div className="flex items-start space-x-3">
                  <div className="mt-0.5">
                    {getSeverityIcon(problem.severity)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className={cn(
                      "text-sm font-medium break-words",
                      getSeverityTextClass(problem.severity)
                    )}>
                      {problem.message}
                    </div>
                    <div className="text-xs text-gray-400 mt-1 font-mono">
                      {problem.location}
                      {problem.code && (
                        <span className="ml-2 text-gray-500">
                          TS{problem.code}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
