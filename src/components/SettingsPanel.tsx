import { FolderOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { CompressionOptions, DetectedTools } from "../types";

interface SettingsPanelProps {
  options: CompressionOptions;
  setOptions: (options: CompressionOptions) => void;
  detectedTools: DetectedTools;
  onBrowseOutput: () => void;
}

export function SettingsPanel({
  options,
  setOptions,
  detectedTools,
  onBrowseOutput,
}: SettingsPanelProps) {
  const updateOption = <K extends keyof CompressionOptions>(
    key: K,
    value: CompressionOptions[K]
  ) => {
    setOptions({ ...options, [key]: value });
  };

  return (
    <div className="flex h-full w-80 flex-col gap-4 border-l bg-muted/10 p-4">
      <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
        Settings
      </h2>

      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="archive-name">Archive Name</Label>
          <Input
            id="archive-name"
            placeholder="archive"
            value={options.archiveName}
            onChange={(e) => updateOption("archiveName", e.target.value)}
          />
        </div>

        <div className="space-y-2">
           <Label>Output Folder</Label>
           <div className="flex gap-2">
             <Input 
                readOnly 
                value={options.outputDir} 
                className="bg-muted text-muted-foreground text-xs font-mono"
             />
             <Button variant="outline" size="icon" onClick={onBrowseOutput}>
                <FolderOpen className="h-4 w-4" />
             </Button>
           </div>
        </div>

        <div className="space-y-2">
          <Label>Format</Label>
          <Select
            value={options.format}
            onValueChange={(val: any) => updateOption("format", val)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select format" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="zip">
                <div className="flex items-center justify-between w-full gap-2">
                  <span>ZIP</span>
                  <Badge variant="secondary" className="text-[10px] h-4">Built-in</Badge>
                </div>
              </SelectItem>
              <SelectItem value="7z" disabled={!detectedTools.sevenZipAvailable}>
                <div className="flex items-center justify-between w-full gap-2">
                  <span>7z</span>
                  {detectedTools.sevenZipAvailable ? (
                     <Badge variant="outline" className="text-[10px] h-4 bg-green-500/10 text-green-600 border-green-200">Ready</Badge>
                  ) : (
                     <Badge variant="outline" className="text-[10px] h-4 bg-red-500/10 text-red-600 border-red-200">Missing</Badge>
                  )}
                </div>
              </SelectItem>
              <SelectItem value="rar" disabled={!detectedTools.rarAvailable}>
                 <div className="flex items-center justify-between w-full gap-2">
                  <span>RAR</span>
                  {detectedTools.rarAvailable ? (
                     <Badge variant="outline" className="text-[10px] h-4 bg-green-500/10 text-green-600 border-green-200">Ready</Badge>
                  ) : (
                     <Badge variant="outline" className="text-[10px] h-4 bg-red-500/10 text-red-600 border-red-200">Missing</Badge>
                  )}
                </div>
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-4 pt-2">
          <div className="flex items-center justify-between">
            <Label>Compression Level</Label>
            <span className="text-sm font-mono text-muted-foreground">{options.level}</span>
          </div>
          <Slider
            min={0}
            max={9}
            step={1}
            value={[options.level]}
            onValueChange={(vals) => updateOption("level", vals[0])}
            className="w-full"
          />
           <div className="flex justify-between px-1">
             <span className="text-[10px] text-muted-foreground">Store</span>
             <span className="text-[10px] text-muted-foreground">Ultra</span>
           </div>
        </div>
        
        <div className="flex items-center space-x-2 pt-2">
          <Checkbox 
            id="open-folder" 
            checked={options.openFolder}
            onCheckedChange={(checked) => updateOption("openFolder", checked as boolean)}
          />
          <Label htmlFor="open-folder" className="font-normal cursor-pointer">
            Open output folder when done
          </Label>
        </div>
      </div>
    </div>
  );
}
