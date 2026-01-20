import { useState, useEffect, useMemo } from "react";
import { FolderOpen, ArrowLeft, RefreshCw, File as FileIcon, Folder, Download, Save, FilePlus, FolderPlus, X, Trash2, List, Copy } from "lucide-react";
import { invoke } from "@tauri-apps/api/core";
import { open, save } from "@tauri-apps/plugin-dialog";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { ArchiveEntry } from "@/types";

interface ExplorerViewProps {
    onOpenArchive: () => void;
    archivePath?: string;
    addLog: (msg: string) => void;
}

export function ExplorerView({ onOpenArchive, archivePath, addLog }: ExplorerViewProps) {
    const [entries, setEntries] = useState<ArchiveEntry[]>([]);
    const [currentPath, setCurrentPath] = useState<string>(""); // "" is root
    const [loading, setLoading] = useState(false);
    const [pendingFiles, setPendingFiles] = useState<string[]>([]);
    const [showStaging, setShowStaging] = useState(false);

    useEffect(() => {
        if (archivePath) {
            loadArchive(archivePath);
            setPendingFiles([]);
            setShowStaging(false);
        }
    }, [archivePath]);

    const loadArchive = async (path: string) => {
        setLoading(true);
        try {
            const result = await invoke<ArchiveEntry[]>("list_archive_content", { path });
            setEntries(result);
            setCurrentPath("");
            addLog(`Loaded archive with ${result.length} entries.`);
        } catch (err) {
            addLog(`Error loading archive: ${err}`);
            setEntries([]);
        } finally {
            setLoading(false);
        }
    };

    const handleRefresh = () => {
        if (archivePath) loadArchive(archivePath);
    };

    const handleNavigate = (folderName: string) => {
        setCurrentPath(prev => prev ? `${prev}/${folderName}` : folderName);
    };

    const handleGoBack = () => {
        if (!currentPath) return;
        const parts = currentPath.split('/');
        parts.pop();
        setCurrentPath(parts.join('/'));
    };

    const handleAddFiles = async () => {
        try {
            const selected = await open({
                multiple: true,
                directory: false,
                title: "Select Files to Add"
            });
            
            if (!selected) return;
            const files = Array.isArray(selected) ? selected : [selected];
            setPendingFiles(prev => [...prev, ...files]);
            setShowStaging(true);
            addLog(`Staged ${files.length} files.`);
        } catch (err) {
            addLog(`Error selecting files: ${err}`);
        }
    };

    const handleAddFolder = async () => {
        try {
            const selected = await open({
                multiple: true,
                directory: true,
                title: "Select Folders to Add"
            });
            
            if (!selected) return;
            const folders = Array.isArray(selected) ? selected : [selected];
            setPendingFiles(prev => [...prev, ...folders]);
            setShowStaging(true);
            addLog(`Staged ${folders.length} folders.`);
        } catch (err) {
            addLog(`Error selecting folders: ${err}`);
        }
    };

    const handleRemovePending = (index: number) => {
        setPendingFiles(prev => prev.filter((_, i) => i !== index));
    };

    const handleClearPending = () => {
        setPendingFiles([]);
    };

    const handleCommit = async (overwrite: boolean) => {
        if (!archivePath || pendingFiles.length === 0) return;

        let targetPath: string | undefined = undefined;

        if (!overwrite) {
             const ext = archivePath.split('.').pop();
             targetPath = await save({
                 title: "Save Duplicate As",
                 defaultPath: archivePath.replace(`.${ext}`, `_copy.${ext}`),
                 filters: ext ? [{ name: "Archive", extensions: [ext] }] : undefined
             }) || undefined;

             if (!targetPath) return;
        }

        try {
            setLoading(true);
            addLog(`Processing ${pendingFiles.length} items...`);
            
            await invoke("add_to_archive", {
                payload: {
                    archivePath,
                    inputs: pendingFiles,
                    newPath: targetPath
                }
            });

            addLog("Files added successfully.");
            setPendingFiles([]);
            setShowStaging(false);
            handleRefresh(); 
        } catch (err) {
            addLog(`Error adding files: ${err}`);
        } finally {
            setLoading(false);
        }
    };

    const handleExtract = async (entryPath?: string) => {
        if (!archivePath) return;
        
        try {
            const destination = await open({
                multiple: false,
                directory: true,
                title: "Select Extraction Destination"
            });

            if (!destination) return;
            const destPath = Array.isArray(destination) ? destination[0] : destination;

            addLog(`Extracting ${entryPath ? entryPath : "all"} to ${destPath}...
`);
            
            await invoke("extract_entries", {
                payload: {
                    archivePath,
                    files: entryPath ? [entryPath] : [], 
                    destination: destPath
                }
            });
            
            addLog("Extraction complete.");
            invoke("reveal_file", { path: destPath });

        } catch (err) {
            addLog(`Extraction failed: ${err}`);
        }
    };

    // Filter entries for current path
    const visibleEntries = useMemo(() => {
        if (!entries.length) return [];
        
        const items = new Map<string, ArchiveEntry>();

        entries.forEach(entry => {
            const entryPath = entry.path.replace(/\\/g, '/');
            
            if (currentPath === "" || entryPath.startsWith(currentPath + "/")) {
                const relative = currentPath === "" ? entryPath : entryPath.slice(currentPath.length + 1);
                if (!relative) return; 

                const parts = relative.split('/');
                const name = parts[0];
                
                const isImplicitDir = parts.length > 1;
                const isExplicitDir = entry.is_dir && parts.length === 1;
                const isDir = isImplicitDir || isExplicitDir;

                if (!items.has(name)) {
                    items.set(name, {
                        path: currentPath ? `${currentPath}/${name}` : name,
                        is_dir: isDir,
                        size: isDir ? 0 : entry.size, 
                    });
                } else {
                     if (isDir) {
                         const existing = items.get(name)!;
                         existing.is_dir = true;
                     }
                }
            }
        });

        return Array.from(items.values()).sort((a, b) => {
            if (a.is_dir === b.is_dir) return a.path.localeCompare(b.path);
            return a.is_dir ? -1 : 1;
        });

    }, [entries, currentPath]);

    const formatSize = (bytes: number) => {
        if (bytes === 0) return "-";
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    };

    return (
        <div className="flex flex-col h-full w-full p-8 gap-6">
             {/* Toolbar */}
             <div className="flex items-center gap-3">
                <Button onClick={onOpenArchive} className="shadow-ds-low">
                    <FolderOpen className="mr-2 h-4 w-4" />
                    Open Archive
                </Button>
                <div className="flex-1 bg-ds-surface-primary rounded-pill h-10 px-4 flex items-center shadow-ds-low text-ds-text-secondary text-sm font-mono border border-ds-border-subtle">
                   {archivePath || "No archive opened"}
                </div>
                <Button variant="ghost" size="icon" onClick={handleRefresh} disabled={!archivePath || loading} className="rounded-full h-10 w-10 bg-ds-surface-primary shadow-ds-low">
                    <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                </Button>
                {archivePath && (
                    <>
                         <div className="flex items-center gap-2">
                             <Button variant="outline" size="icon" onClick={handleAddFiles} disabled={loading} title="Add Files" className="rounded-full h-10 w-10">
                                <FilePlus className="h-4 w-4" />
                            </Button>
                             <Button variant="outline" size="icon" onClick={handleAddFolder} disabled={loading} title="Add Folder" className="rounded-full h-10 w-10">
                                <FolderPlus className="h-4 w-4" />
                            </Button>
                            
                            <Button 
                                variant={pendingFiles.length > 0 ? "default" : "outline"} 
                                onClick={() => setShowStaging(!showStaging)}
                                className="gap-2 px-4"
                            >
                                <List className="h-4 w-4" />
                                Pending
                                {pendingFiles.length > 0 && <span className="bg-white/20 px-1.5 py-0.5 rounded-full text-xs">{pendingFiles.length}</span>}
                            </Button>
                        </div>

                        <Button variant="secondary" onClick={() => handleExtract()} disabled={loading} className="ml-2">
                            <Download className="mr-2 h-4 w-4" />
                            Extract All
                        </Button>
                    </>
                )}
            </div>

            {/* Main Content Area */}
            <div className="flex-1 flex overflow-hidden gap-6">
                {/* File Explorer Card */}
                <div className="flex-1 flex flex-col min-w-0 bg-ds-surface-primary rounded-ds-lg shadow-ds-md border border-ds-border-subtle overflow-hidden">
                     {/* Breadcrumb Header */}
                     <div className="flex items-center gap-2 px-6 py-4 border-b border-ds-border-subtle">
                        <Button variant="ghost" size="sm" onClick={handleGoBack} disabled={!currentPath} className="h-8 -ml-2 text-ds-text-secondary">
                            <ArrowLeft className="h-4 w-4 mr-1" />
                            Back
                        </Button>
                        <div className="h-4 w-[1px] bg-ds-border-subtle mx-2" />
                        <span className="text-sm font-medium text-ds-text-primary truncate">
                           root /{currentPath}
                        </span>
                    </div>

                    <ScrollArea className="flex-1 bg-ds-surface-primary">
                        <Table>
                            <TableHeader className="sticky top-0 bg-ds-surface-secondary z-10">
                                <TableRow className="border-ds-border-subtle hover:bg-transparent">
                                    <TableHead className="w-[48px]"></TableHead>
                                    <TableHead className="text-ds-text-secondary font-medium">Name</TableHead>
                                    <TableHead className="w-[100px] text-right text-ds-text-secondary font-medium">Size</TableHead>
                                    <TableHead className="w-[100px] text-right text-ds-text-secondary font-medium">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                 {visibleEntries.length === 0 ? (
                                    <TableRow className="border-none hover:bg-transparent">
                                        <TableCell colSpan={4} className="text-center h-32 text-ds-text-tertiary">
                                            {loading ? "Loading..." : "Empty directory"}
                                        </TableCell>
                                    </TableRow>
                                 ) : (
                                    visibleEntries.map((entry) => (
                                        <TableRow 
                                            key={entry.path}
                                            className="cursor-pointer border-ds-border-subtle hover:bg-ds-surface-secondary/50 transition-colors"
                                            onClick={() => entry.is_dir && handleNavigate(entry.path.split('/').pop()!)}
                                        >
                                            <TableCell className="pl-6">
                                                {entry.is_dir ? (
                                                    <div className="p-2 bg-ds-accent-blue/10 rounded-lg w-fit">
                                                        <Folder className="h-4 w-4 text-ds-accent-blue" />
                                                    </div>
                                                ) : (
                                                    <div className="p-2 bg-ds-surface-secondary rounded-lg w-fit">
                                                        <FileIcon className="h-4 w-4 text-ds-text-secondary" />
                                                    </div>
                                                )}
                                            </TableCell>
                                            <TableCell className="font-medium text-ds-text-primary">
                                                {entry.path.split('/').pop()}
                                            </TableCell>
                                            <TableCell className="text-right font-mono text-xs text-ds-text-secondary">
                                                {formatSize(entry.size)}
                                            </TableCell>
                                            <TableCell className="text-right pr-6">
                                                <div className="flex justify-end gap-1">
                                                    {!entry.is_dir && (
                                                        <Button 
                                                            variant="ghost" 
                                                            size="icon" 
                                                            className="h-8 w-8 rounded-full hover:bg-ds-surface-secondary" 
                                                            title="Extract"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleExtract(entry.path);
                                                            }}
                                                        >
                                                            <Download className="h-4 w-4 text-ds-text-secondary" />
                                                        </Button>
                                                    )}
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                 )}
                            </TableBody>
                        </Table>
                    </ScrollArea>
                    <div className="flex justify-between items-center text-xs text-ds-text-tertiary px-6 py-3 border-t border-ds-border-subtle bg-ds-surface-secondary/30">
                        <span>{visibleEntries.length} items</span>
                        <span>Total entries: {entries.length}</span>
                    </div>
                </div>

                {/* Right: Staging Sidebar (Floating Rail) */}
                {showStaging && (
                    <div className="w-80 flex flex-col bg-transparent animate-in slide-in-from-right-4 duration-300">
                        <div className="flex-1 flex flex-col bg-ds-surface-primary rounded-ds-lg shadow-ds-md border border-ds-border-subtle overflow-hidden">
                            <div className="flex items-center justify-between p-4 border-b border-ds-border-subtle bg-ds-surface-secondary/30">
                                <h3 className="font-semibold text-sm flex items-center gap-2 text-ds-text-primary">
                                    <List className="h-4 w-4" />
                                    Pending Changes
                                </h3>
                                <div className="flex gap-1">
                                    <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" onClick={handleClearPending} title="Clear All">
                                        <Trash2 className="h-4 w-4 text-ds-accent-red" />
                                    </Button>
                                    <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" onClick={() => setShowStaging(false)}>
                                        <X className="h-4 w-4 text-ds-text-secondary" />
                                    </Button>
                                </div>
                            </div>

                            <ScrollArea className="flex-1 p-4">
                                {pendingFiles.length === 0 ? (
                                    <div className="text-center text-ds-text-tertiary text-sm py-12 flex flex-col items-center gap-2">
                                        <div className="p-3 bg-ds-surface-secondary rounded-full">
                                            <FilePlus className="h-6 w-6 opacity-50" />
                                        </div>
                                        No files added yet.
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {pendingFiles.map((file, i) => (
                                            <div key={i} className="group flex items-start gap-3 text-sm p-3 rounded-xl bg-ds-surface-secondary/50 border border-transparent hover:border-ds-border-subtle hover:bg-ds-surface-primary hover:shadow-ds-low transition-all">
                                                <div className="mt-0.5 p-1.5 bg-ds-accent-blue/10 rounded-md shrink-0">
                                                    <FilePlus className="h-3.5 w-3.5 text-ds-accent-blue" />
                                                </div>
                                                <div className="flex-1 min-w-0 break-all leading-relaxed text-ds-text-secondary">
                                                    {file}
                                                </div>
                                                <Button 
                                                    variant="ghost" 
                                                    size="icon" 
                                                    className="h-6 w-6 -mr-1 opacity-0 group-hover:opacity-100 hover:bg-ds-accent-red/10 hover:text-ds-accent-red shrink-0 rounded-full transition-opacity"
                                                    onClick={() => handleRemovePending(i)}
                                                >
                                                    <X className="h-3 w-3" />
                                                </Button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </ScrollArea>

                            <div className="p-4 border-t border-ds-border-subtle bg-ds-surface-secondary/30 flex flex-col gap-3">
                                <Button 
                                    className="w-full justify-start h-11" 
                                    disabled={pendingFiles.length === 0 || loading}
                                    onClick={() => handleCommit(true)}
                                >
                                    <Save className="mr-2 h-4 w-4" />
                                    Overwrite Original
                                </Button>
                                <Button 
                                    variant="outline" 
                                    className="w-full justify-start h-11 bg-ds-surface-primary" 
                                    disabled={pendingFiles.length === 0 || loading}
                                    onClick={() => handleCommit(false)}
                                >
                                    <Copy className="mr-2 h-4 w-4" />
                                    Save as Copy...
                                </Button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

