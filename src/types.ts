export interface DetectedTools {
  sevenZipAvailable: boolean;
  rarAvailable: boolean;
  sevenZipPath?: string;
  rarPath?: string;
}

export interface FileItem {
  id: string;
  name: string;
  path: string;
  type: 'file' | 'dir';
}

export interface CompressionOptions {
  outputDir: string;
  archiveName: string;
  format: 'zip' | '7z' | 'rar';
  level: number;
  openFolder: boolean;
}

export interface LogEntry {
    id: string;
    message: string;
    timestamp: string;
}

export interface ArchiveEntry {
    path: string;
    is_dir: boolean;
    size: number;
}