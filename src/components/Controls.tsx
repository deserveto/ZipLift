import React from 'react';
import { CompressionOptions, DetectedTools } from '../types';
import { FolderOpen } from 'lucide-react';
import { open } from '@tauri-apps/plugin-dialog';

interface ControlsProps {
  options: CompressionOptions;
  setOptions: (opts: CompressionOptions) => void;
  detectedTools: DetectedTools;
  isCompressing: boolean;
  onCompress: () => void;
  onCancel: () => void;
  hasFiles: boolean;
}

export const Controls: React.FC<ControlsProps> = ({ 
  options, setOptions, detectedTools, isCompressing, onCompress, onCancel, hasFiles 
}) => {
  
  const handlePickOutput = async () => {
    try {
      const selected = await open({
        directory: true,
        multiple: false,
      });
      if (selected && typeof selected === 'string') {
        setOptions({ ...options, outputDir: selected });
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="right-panel">
      <div className="control-group">
        <label className="label">Archive Name</label>
        <input 
          className="input" 
          value={options.archiveName} 
          onChange={(e) => setOptions({ ...options, archiveName: e.target.value })}
          disabled={isCompressing}
          placeholder="Archive"
        />
      </div>

      <div className="control-group">
        <label className="label">Output Directory</label>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <input 
            className="input" 
            value={options.outputDir} 
            readOnly 
            title={options.outputDir}
            placeholder="Select directory..."
          />
          <button 
            className="btn-secondary" 
            onClick={handlePickOutput}
            disabled={isCompressing}
            title="Choose Output Directory"
          >
            <FolderOpen size={16} />
          </button>
        </div>
      </div>

      <div className="control-group">
        <label className="label">Format</label>
        <select 
          className="select"
          value={options.format}
          onChange={(e) => setOptions({ ...options, format: e.target.value as any })}
          disabled={isCompressing}
        >
          <option value="zip">ZIP (Native)</option>
          {detectedTools.sevenZipAvailable && <option value="7z">7z (CLI)</option>}
          {detectedTools.rarAvailable && <option value="rar">RAR (CLI)</option>}
        </select>
        {!detectedTools.sevenZipAvailable && !detectedTools.rarAvailable && (
          <span style={{fontSize: '0.7rem', color: 'var(--text-muted)'}}>
            Install 7-Zip or WinRAR to enable other formats.
          </span>
        )}
      </div>

      <div className="control-group">
        <label className="label">Compression Level: {options.level}</label>
        <div className="slider-container">
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Fast</span>
          <input 
            type="range" 
            min="1" 
            max="9" 
            className="slider" 
            value={options.level}
            onChange={(e) => setOptions({ ...options, level: parseInt(e.target.value) })}
            disabled={isCompressing}
          />
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Ultra</span>
        </div>
      </div>

      <div className="control-group">
         <label className="checkbox-label">
           <input 
             type="checkbox" 
             checked={options.openFolder}
             onChange={(e) => setOptions({ ...options, openFolder: e.target.checked })}
             disabled={isCompressing}
           />
           Open output folder after completion
         </label>
      </div>

      <div style={{ marginTop: 'auto' }}>
        {isCompressing ? (
          <button className="btn-danger" onClick={onCancel}>
            Cancel
          </button>
        ) : (
          <button 
            className="btn-primary" 
            style={{ width: '100%' }}
            onClick={onCompress}
            disabled={!hasFiles || !options.outputDir || !options.archiveName}
          >
            Compress Files
          </button>
        )}
      </div>
    </div>
  );
};
