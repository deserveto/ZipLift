import { Sidebar } from "@/components/Sidebar";
import { FileList } from "@/components/FileList";
import { SettingsPanel } from "@/components/SettingsPanel";
import type { FileItem, CompressionOptions, DetectedTools } from "@/types";

interface CompressViewProps {
  files: FileItem[];
  options: CompressionOptions;
  detectedTools: DetectedTools;
  onAddFiles: () => void;
  onAddFolder: () => void;
  onClear: () => void;
  onRemoveFile: (id: string) => void;
  setOptions: (options: CompressionOptions) => void;
  onBrowseOutput: () => void;
}

export function CompressView({
  files,
  options,
  detectedTools,
  onAddFiles,
  onAddFolder,
  onClear,
  onRemoveFile,
  setOptions,
  onBrowseOutput,
}: CompressViewProps) {
  return (
    <div className="flex flex-1 overflow-hidden h-full">
      <Sidebar
        onAddFiles={onAddFiles}
        onAddFolder={onAddFolder}
        onClear={onClear}
      />

      <main className="flex-1 overflow-hidden border-r bg-background/50">
        <FileList files={files} onRemove={onRemoveFile} />
      </main>

      <SettingsPanel
        options={options}
        setOptions={setOptions}
        detectedTools={detectedTools}
        onBrowseOutput={onBrowseOutput}
      />
    </div>
  );
}
