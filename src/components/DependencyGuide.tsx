import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { ExternalLink, Terminal, AlertCircle } from "lucide-react";
import { open } from '@tauri-apps/plugin-shell';

interface DependencyGuideProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    missingTool?: "7z" | "rar" | null;
}

export function DependencyGuide({ open: isOpen, onOpenChange, missingTool }: DependencyGuideProps) {
    const [activeTab, setActiveTab] = useState("windows");

    const handleLink = async (url: string) => {
        try {
           await open(url);
        } catch (e) {
           console.error(e);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[600px] h-[80vh] sm:h-auto flex flex-col p-0 overflow-hidden">
                <div className="p-6 pb-2">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-xl">
                            <AlertCircle className="h-6 w-6 text-ds-accent-warning" />
                            Missing Requirements
                        </DialogTitle>
                        <DialogDescription className="text-base pt-2">
                            {missingTool 
                                ? `The action requires ${missingTool === '7z' ? '7-Zip' : 'WinRAR/RAR'} to be installed.` 
                                : "To use all features (7z, RAR), specific external tools are required."}
                            {" "}Follow the instructions below to install them.
                        </DialogDescription>
                    </DialogHeader>
                </div>
                
                <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col min-h-0">
                    <div className="px-6">
                         <TabsList className="grid w-full grid-cols-2">
                            <TabsTrigger value="windows">Windows</TabsTrigger>
                            <TabsTrigger value="macos">macOS</TabsTrigger>
                        </TabsList>
                    </div>
                    
                    <ScrollArea className="flex-1 p-6 pt-4">
                        <TabsContent value="windows" className="space-y-6 mt-0">
                            {/* 7-Zip Windows */}
                            <div className={`p-4 rounded-ds-md border ${missingTool === 'rar' ? 'opacity-50' : 'bg-ds-surface-secondary border-ds-border-subtle'}`}>
                                <h3 className="font-semibold text-lg flex items-center gap-2 mb-2 text-ds-text-primary">
                                    7-Zip
                                    {missingTool === '7z' && <span className="text-xs bg-ds-accent-warning text-white px-2 py-0.5 rounded-full">Required</span>}
                                </h3>
                                <p className="text-sm text-ds-text-secondary mb-4">
                                    Required for .7z archives and high compression ratios.
                                </p>
                                <Button 
                                    className="w-full justify-between"
                                    onClick={() => handleLink("https://www.7-zip.org/")}
                                >
                                    Download from 7-zip.org
                                    <ExternalLink className="h-4 w-4" />
                                </Button>
                                <div className="mt-3 text-xs text-ds-text-tertiary">
                                    * After installation, restart ZipLift.
                                </div>
                            </div>

                            {/* WinRAR Windows */}
                             <div className={`p-4 rounded-ds-md border ${missingTool === '7z' ? 'opacity-50' : 'bg-ds-surface-secondary border-ds-border-subtle'}`}>
                                <h3 className="font-semibold text-lg flex items-center gap-2 mb-2 text-ds-text-primary">
                                    WinRAR
                                    {missingTool === 'rar' && <span className="text-xs bg-ds-accent-warning text-white px-2 py-0.5 rounded-full">Required</span>}
                                </h3>
                                <p className="text-sm text-ds-text-secondary mb-4">
                                    Required for creating and extracting .rar archives.
                                </p>
                                <Button 
                                    className="w-full justify-between"
                                    onClick={() => handleLink("https://www.rarlab.com/download.htm")}
                                >
                                    Download from rarlab.com
                                    <ExternalLink className="h-4 w-4" />
                                </Button>
                                 <div className="mt-3 text-xs text-ds-text-tertiary">
                                    * Ensure `rar.exe` is in your system PATH or default installation location.
                                </div>
                            </div>
                        </TabsContent>

                        <TabsContent value="macos" className="space-y-6 mt-0">
                            <div className="p-4 rounded-ds-md bg-ds-surface-secondary border border-ds-border-subtle">
                                <h3 className="font-semibold text-sm mb-2 text-ds-text-secondary uppercase tracking-wider">Prerequisite</h3>
                                <p className="text-sm text-ds-text-primary mb-3">
                                    We recommend using <strong>Homebrew</strong> to install these tools easily.
                                </p>
                                <div className="bg-black/90 text-white font-mono text-xs p-3 rounded-md flex items-center justify-between">
                                    <span>/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"</span>
                                    <Button variant="ghost" size="icon" className="h-6 w-6 text-white hover:text-white/80" onClick={() => navigator.clipboard.writeText('/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"')}>
                                        <Terminal className="h-3 w-3" />
                                    </Button>
                                </div>
                            </div>

                             {/* 7-Zip Mac */}
                            <div className={`p-4 rounded-ds-md border ${missingTool === 'rar' ? 'opacity-50' : 'bg-ds-surface-secondary border-ds-border-subtle'}`}>
                                <h3 className="font-semibold text-lg flex items-center gap-2 mb-2 text-ds-text-primary">
                                    7-Zip (p7zip)
                                    {missingTool === '7z' && <span className="text-xs bg-ds-accent-warning text-white px-2 py-0.5 rounded-full">Required</span>}
                                </h3>
                                <div className="bg-black/90 text-white font-mono text-xs p-3 rounded-md flex items-center justify-between mt-2">
                                    <span>brew install sevenzip</span>
                                    <Button variant="ghost" size="icon" className="h-6 w-6 text-white hover:text-white/80" onClick={() => navigator.clipboard.writeText('brew install sevenzip')}>
                                        <Terminal className="h-3 w-3" />
                                    </Button>
                                </div>
                            </div>

                             {/* RAR Mac */}
                            <div className={`p-4 rounded-ds-md border ${missingTool === '7z' ? 'opacity-50' : 'bg-ds-surface-secondary border-ds-border-subtle'}`}>
                                <h3 className="font-semibold text-lg flex items-center gap-2 mb-2 text-ds-text-primary">
                                    RAR
                                    {missingTool === 'rar' && <span className="text-xs bg-ds-accent-warning text-white px-2 py-0.5 rounded-full">Required</span>}
                                </h3>
                                <div className="bg-black/90 text-white font-mono text-xs p-3 rounded-md flex items-center justify-between mt-2">
                                    <span>brew install rar</span>
                                    <Button variant="ghost" size="icon" className="h-6 w-6 text-white hover:text-white/80" onClick={() => navigator.clipboard.writeText('brew install rar')}>
                                        <Terminal className="h-3 w-3" />
                                    </Button>
                                </div>
                            </div>
                        </TabsContent>
                    </ScrollArea>
                </Tabs>
            </DialogContent>
        </Dialog>
    );
}
