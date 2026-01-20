import { useState, useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { open } from "@tauri-apps/plugin-dialog";
import { Header } from "@/components/Header";
import { LogConsole } from "@/components/LogConsole";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CompressView } from "@/components/views/CompressView";
import { ExplorerView } from "@/components/views/ExplorerView";
import { DependencyGuide } from "@/components/DependencyGuide";
import { getFileName } from "@/utils/path";
import type { FileItem, CompressionOptions, DetectedTools, LogEntry } from "./types";
import "./App.css";

const createLog = (msg: string): LogEntry => ({
  id: crypto.randomUUID(),
  message: msg,
  timestamp: new Date().toLocaleTimeString(),
});

function App() {
  // State
  const [files, setFiles] = useState<FileItem[]>([]);
  const [isCompressing, setIsCompressing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("Ready");
  const [logs, setLogs] = useState<LogEntry[]>([
    createLog("System initialized."),
  ]);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [activeTab, setActiveTab] = useState("compress");
  
  // Console Resize State
  const [consoleHeight, setConsoleHeight] = useState(192);
  const [isConsoleCollapsed, setIsConsoleCollapsed] = useState(false);
  const isDraggingRef = useRef(false);
  const startYRef = useRef(0);
  const startHeightRef = useRef(0);

  const [options, setOptions] = useState<CompressionOptions>({
    outputDir: "",
    archiveName: "archive",
    format: "zip",
    level: 5,
    openFolder: true,
  });

  const [detectedTools, setDetectedTools] = useState<DetectedTools>({
    sevenZipAvailable: false,
    rarAvailable: false,
  });

  // Dependency Guide State
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [missingTool, setMissingTool] = useState<"7z" | "rar" | null>(null);

  const [openedArchivePath, setOpenedArchivePath] = useState<string | undefined>(undefined);

  // Initialization
  useEffect(() => {
    // Detect tools
    invoke<DetectedTools>("detect_tools")
      .then((tools) => {
        setDetectedTools(tools);
        addLog(`Tools detected: 7-Zip: ${tools.sevenZipAvailable}, RAR: ${tools.rarAvailable}`);
      })
      .catch((err) => addLog(`Error detecting tools: ${err}`));
  }, []);

  // Event Listeners
  useEffect(() => {
    const unlistenLog = listen<string>("ziplift://log", (event) => {
      addLog(event.payload);
    });

    const unlistenStatus = listen<string>("ziplift://status", (event) => {
      setStatus(event.payload);
    });

    const unlistenDone = listen<string>("ziplift://done", (event) => {
      setIsCompressing(false);
      setProgress(100);
      setStatus("Completed");
      if (options.openFolder) {
        invoke("reveal_file", { path: event.payload });
      }
    });

    const unlistenError = listen<string>("ziplift://error", (event) => {
      setIsCompressing(false);
      setStatus("Error");
      addLog(`Error: ${event.payload}`);
    });

    return () => {
      unlistenLog.then((f) => f());
      unlistenStatus.then((f) => f());
      unlistenDone.then((f) => f());
      unlistenError.then((f) => f());
    };
  }, [options.openFolder]); 

  const optionsRef = useRef(options);
  useEffect(() => {
    optionsRef.current = options;
  }, [options]);

  useEffect(() => {
     const unlistenDone = listen<string>("ziplift://done", (event) => {
      setIsCompressing(false);
      setProgress(100);
      setStatus("Completed");
      if (optionsRef.current.openFolder) {
        invoke("reveal_file", { path: event.payload });
      }
    });
    
    return () => {
        unlistenDone.then(f => f());
    }
  }, []);

  // Theme Effect
  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(theme);
  }, [theme]);

  // Drag Handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    isDraggingRef.current = true;
    startYRef.current = e.clientY;
    startHeightRef.current = consoleHeight;
    // Auto-expand on drag start
    if (isConsoleCollapsed) {
        setIsConsoleCollapsed(false);
    }
    document.body.style.cursor = "row-resize";
    document.body.style.userSelect = "none";
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingRef.current) return;
    const delta = startYRef.current - e.clientY;
    const newHeight = Math.max(100, Math.min(window.innerHeight - 100, startHeightRef.current + delta));
    setConsoleHeight(newHeight);
  };

  const handleMouseUp = () => {
    isDraggingRef.current = false;
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
  };

  const toggleTheme = () => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  };

  const addLog = (msg: string) => setLogs((prev) => [...prev, createLog(msg)]);

  const openDependencyGuide = (tool?: "7z" | "rar") => {
      setMissingTool(tool || null);
      setIsGuideOpen(true);
  };

  // --- Compress Actions ---
  const handleAddFiles = async () => {
    try {
      const selected = await open({
        multiple: true,
        directory: false,
      });

      if (selected === null) return;
      
      const paths = Array.isArray(selected) ? selected : [selected];
      const newFiles: FileItem[] = paths.map(path => ({
          id: crypto.randomUUID(),
          name: getFileName(path),
          path: path,
          type: 'file'
      }));

      setFiles((prev) => {
          const existingPaths = new Set(prev.map(f => f.path));
          const filtered = newFiles.filter(f => !existingPaths.has(f.path));
          if (filtered.length < newFiles.length) {
              addLog(`Skipped ${newFiles.length - filtered.length} duplicates.`);
          }
          if (filtered.length > 0) {
               addLog(`Added ${filtered.length} files.`);
          }
          return [...prev, ...filtered];
      });

    } catch (err) {
      addLog(`Error adding files: ${err}`);
    }
  };

  const handleAddFolder = async () => {
    try {
      const selected = await open({
        multiple: false,
        directory: true,
      });

      if (selected === null) return;

      const path = Array.isArray(selected) ? selected[0] : selected;
      if (!path) return;

      const newFolder: FileItem = {
          id: crypto.randomUUID(),
          name: getFileName(path),
          path: path,
          type: 'dir'
      };

      setFiles(prev => {
          if (prev.some(f => f.path === newFolder.path)) {
              addLog("Folder already added.");
              return prev;
          }
          addLog(`Added folder: ${newFolder.name}`);
          return [...prev, newFolder];
      });

    } catch (err) {
        addLog(`Error adding folder: ${err}`);
    }
  };

  const handleClear = () => {
    setFiles([]);
    addLog("Cleared all files.");
  };

  const handleRemoveFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const handleBrowseOutput = async () => {
    try {
        const selected = await open({
            multiple: false,
            directory: true,
        });
        if (selected) {
             const path = Array.isArray(selected) ? selected[0] : selected;
             setOptions(prev => ({ ...prev, outputDir: path }));
             addLog(`Output directory set to: ${path}`);
        }
    } catch (err) {
        addLog(`Error selecting output: ${err}`);
    }
  };

  const handleCompress = async () => {
    if (files.length === 0) {
        addLog("Error: No files to compress.");
        return;
    }
    if (!options.outputDir) {
        addLog("Error: Please select an output directory.");
        return;
    }

    // Check for required tools
    if (options.format === "7z" && !detectedTools.sevenZipAvailable) {
        addLog("Error: 7-Zip is required but not found.");
        openDependencyGuide("7z");
        return;
    }
    if (options.format === "rar" && !detectedTools.rarAvailable) {
        addLog("Error: WinRAR/RAR is required but not found.");
        openDependencyGuide("rar");
        return;
    }

    setIsCompressing(true);
    setProgress(0); 
    setStatus("Compressing...");
    
    try {
        await invoke("compress", {
            payload: {
                inputs: files.map(f => f.path),
                outputDir: options.outputDir,
                archiveName: options.archiveName,
                format: options.format,
                compressionLevel: options.level
            }
        });
    } catch (err) {
        setIsCompressing(false);
        setStatus("Error");
        addLog(`Compression failed: ${err}`);
    }
  };

  const handleCancel = async () => {
      try {
          await invoke("cancel_compression");
          addLog("Cancellation requested...");
      } catch (err) {
          addLog(`Error cancelling: ${err}`);
      }
  };

  // --- Explorer Actions ---
  const handleOpenArchive = async () => {
      try {
        const selected = await open({
            multiple: false,
            directory: false,
            filters: [{ name: 'Archives', extensions: ['zip', '7z', 'rar'] }]
        });
        if (selected) {
             const path = Array.isArray(selected) ? selected[0] : selected;
             
             // Check extension and tool availability
             const ext = path.split('.').pop()?.toLowerCase();
             if (ext === '7z' && !detectedTools.sevenZipAvailable) {
                 addLog("Error: Cannot open 7z archive. Tool missing.");
                 openDependencyGuide("7z");
                 return;
             }
             if (ext === 'rar' && !detectedTools.rarAvailable) {
                 addLog("Error: Cannot open RAR archive. Tool missing.");
                 openDependencyGuide("rar");
                 return;
             }

             setOpenedArchivePath(path);
             addLog(`Opened archive: ${path}`);
        }
      } catch (err) {
          addLog(`Error opening archive: ${err}`);
      }
  };

  return (
    <div 
      className="flex h-screen w-full flex-col overflow-hidden bg-background text-foreground font-sans transition-colors duration-300"
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      <Header 
        status={status} 
        progress={progress} 
        isCompressing={isCompressing}
        theme={theme}
        onCompress={handleCompress}
        onCancel={handleCancel}
        onToggleTheme={toggleTheme}
        onOpenGuide={() => openDependencyGuide()}
      />
      
      <div className="flex flex-1 overflow-hidden flex-col">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="h-full flex flex-col">
              <div className="px-4 py-2 border-b bg-muted/20">
                <TabsList className="grid w-full grid-cols-2 max-w-[400px]">
                    <TabsTrigger value="compress">Compress</TabsTrigger>
                    <TabsTrigger value="explorer">Explorer</TabsTrigger>
                </TabsList>
              </div>
              
              <TabsContent value="compress" className="flex-1 mt-0 overflow-hidden">
                   <CompressView 
                        files={files}
                        options={options}
                        detectedTools={detectedTools}
                        onAddFiles={handleAddFiles}
                        onAddFolder={handleAddFolder}
                        onClear={handleClear}
                        onRemoveFile={handleRemoveFile}
                        setOptions={setOptions}
                        onBrowseOutput={handleBrowseOutput}
                   />
              </TabsContent>
              
              <TabsContent value="explorer" className="flex-1 mt-0 overflow-hidden">
                   <ExplorerView 
                        onOpenArchive={handleOpenArchive}
                        archivePath={openedArchivePath}
                        addLog={addLog}
                   />
              </TabsContent>
          </Tabs>
      </div>

      <div 
        className="h-1 cursor-row-resize bg-border hover:bg-primary transition-colors z-50 flex items-center justify-center opacity-50 hover:opacity-100"
        onMouseDown={handleMouseDown}
      >
          <div className="w-16 h-1 rounded-full bg-foreground/20" />
      </div>

      <LogConsole 
        logs={logs} 
        style={{ height: isConsoleCollapsed ? 42 : consoleHeight }}
        collapsed={isConsoleCollapsed}
        onToggle={() => setIsConsoleCollapsed(!isConsoleCollapsed)}
      />

      <DependencyGuide 
          open={isGuideOpen} 
          onOpenChange={setIsGuideOpen} 
          missingTool={missingTool}
      />
    </div>
  );
}

export default App;