import * as fs from "fs/promises";
import * as path from "path";

export interface FileTreeNode {
  name: string;
  path: string;
  type: 'file' | 'directory';
  children?: FileTreeNode[];
  extension?: string;
}

export class FileManager {
  private basePath: string;

  constructor(basePath: string = process.cwd()) {
    this.basePath = basePath;
  }

  async readFile(filePath: string): Promise<string> {
    try {
      const fullPath = path.resolve(this.basePath, filePath);
      return await fs.readFile(fullPath, 'utf-8');
    } catch (error) {
      throw new Error(`Failed to read file ${filePath}: ${error}`);
    }
  }

  async writeFile(filePath: string, content: string): Promise<void> {
    try {
      const fullPath = path.resolve(this.basePath, filePath);
      const dir = path.dirname(fullPath);
      
      // Ensure directory exists
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(fullPath, content, 'utf-8');
    } catch (error) {
      throw new Error(`Failed to write file ${filePath}: ${error}`);
    }
  }

  async deleteFile(filePath: string): Promise<void> {
    try {
      const fullPath = path.resolve(this.basePath, filePath);
      await fs.unlink(fullPath);
    } catch (error) {
      throw new Error(`Failed to delete file ${filePath}: ${error}`);
    }
  }

  async createDirectory(dirPath: string): Promise<void> {
    try {
      const fullPath = path.resolve(this.basePath, dirPath);
      await fs.mkdir(fullPath, { recursive: true });
    } catch (error) {
      throw new Error(`Failed to create directory ${dirPath}: ${error}`);
    }
  }

  async deleteDirectory(dirPath: string): Promise<void> {
    try {
      const fullPath = path.resolve(this.basePath, dirPath);
      await fs.rmdir(fullPath, { recursive: true });
    } catch (error) {
      throw new Error(`Failed to delete directory ${dirPath}: ${error}`);
    }
  }

  async exists(filePath: string): Promise<boolean> {
    try {
      const fullPath = path.resolve(this.basePath, filePath);
      await fs.access(fullPath);
      return true;
    } catch {
      return false;
    }
  }

  async getFileTree(rootPath: string = ''): Promise<FileTreeNode[]> {
    const fullPath = path.resolve(this.basePath, rootPath);
    
    try {
      const entries = await fs.readdir(fullPath, { withFileTypes: true });
      const nodes: FileTreeNode[] = [];

      for (const entry of entries) {
        const entryPath = path.join(rootPath, entry.name);
        
        if (entry.isDirectory()) {
          const children = await this.getFileTree(entryPath);
          nodes.push({
            name: entry.name,
            path: entryPath,
            type: 'directory',
            children,
          });
        } else {
          const extension = path.extname(entry.name).substring(1);
          nodes.push({
            name: entry.name,
            path: entryPath,
            type: 'file',
            extension,
          });
        }
      }

      // Sort directories first, then files
      return nodes.sort((a, b) => {
        if (a.type !== b.type) {
          return a.type === 'directory' ? -1 : 1;
        }
        return a.name.localeCompare(b.name);
      });
    } catch (error) {
      throw new Error(`Failed to read directory ${rootPath}: ${error}`);
    }
  }

  getFileIcon(extension: string): string {
    const iconMap: Record<string, string> = {
      ts: 'fab fa-js-square',
      js: 'fab fa-js-square',
      tsx: 'fab fa-react',
      jsx: 'fab fa-react',
      json: 'fas fa-file-code',
      md: 'fab fa-markdown',
      txt: 'fas fa-file-alt',
      html: 'fab fa-html5',
      css: 'fab fa-css3-alt',
      scss: 'fab fa-sass',
      less: 'fab fa-less',
      py: 'fab fa-python',
      java: 'fab fa-java',
      cpp: 'fas fa-file-code',
      c: 'fas fa-file-code',
      go: 'fas fa-file-code',
      rs: 'fas fa-file-code',
      php: 'fab fa-php',
      rb: 'fas fa-gem',
      yml: 'fas fa-file-code',
      yaml: 'fas fa-file-code',
      xml: 'fas fa-file-code',
      sql: 'fas fa-database',
    };

    return iconMap[extension] || 'fas fa-file';
  }

  isTextFile(extension: string): boolean {
    const textExtensions = [
      'ts', 'js', 'tsx', 'jsx', 'json', 'md', 'txt', 'html', 'css', 
      'scss', 'less', 'py', 'java', 'cpp', 'c', 'go', 'rs', 'php', 
      'rb', 'yml', 'yaml', 'xml', 'sql', 'sh', 'bat', 'ps1'
    ];
    
    return textExtensions.includes(extension.toLowerCase());
  }
}
