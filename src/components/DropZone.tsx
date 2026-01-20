import React from 'react';
import { Upload, FolderPlus, FilePlus } from 'lucide-react';

interface DropZoneProps {
  onAddFiles: () => void;
  onAddFolder: () => void;
  isDragging: boolean;
}

export const DropZone: React.FC<DropZoneProps> = ({ onAddFiles, onAddFolder, isDragging }) => {
  return (
    <div 
      className={`drop-zone ${isDragging ? 'active' : ''}`}
      onClick={onAddFiles}
    >
      <Upload size={48} style={{ marginBottom: '1rem', opacity: 0.5 }} />
      <div style={{ textAlign: 'center' }}>
        <p style={{ fontWeight: 600, margin: '0 0 0.5rem 0', fontSize: '1.1rem' }}>
          {isDragging ? 'Drop files now' : 'Drag & Drop files here'}
        </p>
        <p style={{ fontSize: '0.85rem', margin: 0, opacity: 0.7 }}>
          Supports files and folders
        </p>
      </div>
      <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.5rem' }}>
        <button 
          className="btn-secondary"
          onClick={(e) => { e.stopPropagation(); onAddFiles(); }}
          title="Add Files"
        >
          <FilePlus size={18} style={{ marginRight: 6 }} />
          Add Files
        </button>
        <button 
          className="btn-secondary"
          onClick={(e) => { e.stopPropagation(); onAddFolder(); }}
          title="Add Folder"
        >
          <FolderPlus size={18} style={{ marginRight: 6 }} />
          Add Folder
        </button>
      </div>
    </div>
  );
};
