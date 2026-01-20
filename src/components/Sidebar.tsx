import { FilePlus, FolderPlus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

interface SidebarProps {
  onAddFiles: () => void;
  onAddFolder: () => void;
  onClear: () => void;
}

export function Sidebar({ onAddFiles, onAddFolder, onClear }: SidebarProps) {
  return (
    <aside className="flex w-48 flex-col gap-2 border-r bg-muted/10 p-4">
      <h2 className="mb-2 text-sm font-semibold text-muted-foreground uppercase tracking-wider">
        Actions
      </h2>
      <Button
        variant="secondary"
        className="justify-start"
        onClick={onAddFiles}
      >
        <FilePlus className="mr-2 h-4 w-4" />
        Add Files
      </Button>
      <Button
        variant="secondary"
        className="justify-start"
        onClick={onAddFolder}
      >
        <FolderPlus className="mr-2 h-4 w-4" />
        Add Folder
      </Button>
      
      <Separator className="my-2" />
      
      <Button
        variant="ghost"
        className="justify-start text-destructive hover:bg-destructive/10 hover:text-destructive"
        onClick={onClear}
      >
        <Trash2 className="mr-2 h-4 w-4" />
        Clear All
      </Button>
    </aside>
  );
}
