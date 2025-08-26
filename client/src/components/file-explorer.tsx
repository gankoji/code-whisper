import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, File, Folder, Plus, FolderPlus, RefreshCw, Play } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ProjectFile, Project } from '@shared/schema';
import { apiRequest } from '@/lib/queryClient';

interface FileExplorerProps {
  projectId: string;
  selectedFile?: string;
  onFileSelect: (file: ProjectFile) => void;
  onRunProject: () => void;
}

interface FileTreeNode {
  name: string;
  path: string;
  type: 'file' | 'folder';
  children?: FileTreeNode[];
  file?: ProjectFile;
  isExpanded?: boolean;
}

export function FileExplorer({ projectId, selectedFile, onFileSelect, onRunProject }: FileExplorerProps) {
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set(['/']));
  const queryClient = useQueryClient();

  const { data: files = [], isLoading, refetch } = useQuery<ProjectFile[]>({
    queryKey: ['/api/projects', projectId, 'files'],
    enabled: !!projectId,
  });

  const createFileMutation = useMutation({
    mutationFn: async (data: { path: string; content?: string }) => {
      return await apiRequest('POST', `/api/projects/${projectId}/files`, {
        path: data.path,
        content: data.content || '',
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects', projectId, 'files'] });
    },
  });

  const buildFileTree = (files: ProjectFile[]): FileTreeNode[] => {
    const root: FileTreeNode[] = [];
    const folderMap = new Map<string, FileTreeNode>();

    // Sort files to ensure consistent ordering
    const sortedFiles = [...files].sort((a, b) => a.path.localeCompare(b.path));

    for (const file of sortedFiles) {
      const parts = file.path.split('/');
      let currentPath = '';
      let currentLevel = root;

      // Create folder nodes
      for (let i = 0; i < parts.length - 1; i++) {
        const folderName = parts[i];
        currentPath = currentPath ? `${currentPath}/${folderName}` : folderName;

        let folder = folderMap.get(currentPath);
        if (!folder) {
          folder = {
            name: folderName,
            path: currentPath,
            type: 'folder',
            children: [],
            isExpanded: expandedFolders.has(currentPath),
          };
          folderMap.set(currentPath, folder);
          currentLevel.push(folder);
        }

        currentLevel = folder.children!;
      }

      // Add file node
      currentLevel.push({
        name: parts[parts.length - 1],
        path: file.path,
        type: 'file',
        file,
      });
    }

    return root;
  };

  const getFileIcon = (fileName: string, isFolder: boolean = false): string => {
    if (isFolder) return 'folder';
    
    const extension = fileName.split('.').pop()?.toLowerCase();
    switch (extension) {
      case 'ts':
      case 'tsx':
        return 'file-type-typescript';
      case 'js':
      case 'jsx':
        return 'file-type-js';
      case 'json':
        return 'file-type-json';
      case 'md':
        return 'file-type-markdown';
      case 'html':
        return 'file-type-html';
      case 'css':
        return 'file-type-css';
      default:
        return 'file';
    }
  };

  const toggleFolder = (folderPath: string) => {
    setExpandedFolders(prev => {
      const next = new Set(prev);
      if (next.has(folderPath)) {
        next.delete(folderPath);
      } else {
        next.add(folderPath);
      }
      return next;
    });
  };

  const handleCreateFile = () => {
    const fileName = prompt('Enter file name:');
    if (fileName) {
      createFileMutation.mutate({ path: fileName });
    }
  };

  const handleCreateFolder = () => {
    const folderName = prompt('Enter folder name:');
    if (folderName) {
      // Create a placeholder file in the folder
      createFileMutation.mutate({ path: `${folderName}/.gitkeep`, content: '' });
    }
  };

  const renderTreeNode = (node: FileTreeNode, level: number = 0) => {
    const isSelected = selectedFile === node.path;
    const paddingLeft = level * 16 + 8;

    if (node.type === 'folder') {
      const isExpanded = expandedFolders.has(node.path);
      
      return (
        <div key={node.path}>
          <div
            className={cn(
              "flex items-center space-x-2 py-1 px-2 hover:bg-editor-accent rounded cursor-pointer",
              isSelected && "bg-editor-border"
            )}
            style={{ paddingLeft }}
            onClick={() => toggleFolder(node.path)}
            data-testid={`folder-${node.name}`}
          >
            {isExpanded ? (
              <ChevronDown className="h-3 w-3 text-gray-400" />
            ) : (
              <ChevronRight className="h-3 w-3 text-gray-400" />
            )}
            <Folder className="h-4 w-4 text-editor-primary" />
            <span className="text-sm">{node.name}</span>
          </div>
          
          {isExpanded && node.children && (
            <div>
              {node.children.map(child => renderTreeNode(child, level + 1))}
            </div>
          )}
        </div>
      );
    }

    return (
      <div
        key={node.path}
        className={cn(
          "flex items-center space-x-2 py-1 px-2 hover:bg-editor-accent rounded cursor-pointer",
          isSelected && "bg-editor-border"
        )}
        style={{ paddingLeft }}
        onClick={() => node.file && onFileSelect(node.file)}
        data-testid={`file-${node.name}`}
      >
        <File className="h-4 w-4 text-editor-warning" />
        <span className="text-sm">{node.name}</span>
        {selectedFile === node.path && (
          <span className="text-xs text-gray-400 ml-auto">●</span>
        )}
      </div>
    );
  };

  const fileTree = buildFileTree(files);

  if (isLoading) {
    return (
      <div className="w-80 bg-editor-surface border-r border-editor-border flex items-center justify-center">
        <div className="text-sm text-gray-400">Loading...</div>
      </div>
    );
  }

  return (
    <div className="w-80 bg-editor-surface border-r border-editor-border flex flex-col min-w-[200px] max-w-[500px]">
      {/* File Explorer Header */}
      <div className="px-4 py-3 border-b border-editor-border">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium uppercase tracking-wide text-editor-text">
            Explorer
          </h2>
          <div className="flex space-x-1">
            <Button
              variant="ghost"
              size="sm"
              className="p-1 h-6 w-6 hover:bg-editor-accent"
              onClick={handleCreateFile}
              title="New File"
              data-testid="button-create-file"
            >
              <Plus className="h-3 w-3" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="p-1 h-6 w-6 hover:bg-editor-accent"
              onClick={handleCreateFolder}
              title="New Folder"
              data-testid="button-create-folder"
            >
              <FolderPlus className="h-3 w-3" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="p-1 h-6 w-6 hover:bg-editor-accent"
              onClick={() => refetch()}
              title="Refresh"
              data-testid="button-refresh"
            >
              <RefreshCw className="h-3 w-3" />
            </Button>
          </div>
        </div>
      </div>

      {/* Project Tree */}
      <ScrollArea className="flex-1 p-2">
        <div className="space-y-1" data-testid="file-tree">
          {fileTree.map(node => renderTreeNode(node))}
        </div>
      </ScrollArea>

      {/* Project Actions */}
      <div className="border-t border-editor-border p-3">
        <Button
          className="w-full bg-editor-primary hover:bg-blue-600 text-white text-sm py-2 px-3 flex items-center justify-center space-x-2"
          onClick={onRunProject}
          data-testid="button-run-project"
        >
          <Play className="h-4 w-4" />
          <span>Run Project</span>
        </Button>
      </div>
    </div>
  );
}
