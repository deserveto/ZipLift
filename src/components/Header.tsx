import { Package, X, Play, Sun, Moon, CircleHelp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";

interface HeaderProps {
  status: string;
  progress: number;
  isCompressing: boolean;
  theme: "light" | "dark";
  onCompress: () => void;
  onCancel: () => void;
  onToggleTheme: () => void;
  onOpenGuide: () => void;
}

export function Header({
  status,
  progress,
  isCompressing,
  theme,
  onCompress,
  onCancel,
  onToggleTheme,
  onOpenGuide,
}: HeaderProps) {
  return (
    <header className="flex flex-col gap-4 border-b bg-background p-4 shadow-sm transition-colors">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Package className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-bold tracking-tight">ZipLift</h1>
          <Badge variant="outline" className="ml-2">
            v1.0.0
          </Badge>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={onOpenGuide} title="Missing Requirements Guide">
            <CircleHelp className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={onToggleTheme}>
            {theme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </Button>
          {isCompressing ? (
             <Button variant="destructive" size="sm" onClick={onCancel}>
               <X className="mr-2 h-4 w-4" />
               Cancel
             </Button>
          ) : (
            <Button size="sm" onClick={onCompress}>
              <Play className="mr-2 h-4 w-4" />
              Compress
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>{status}</span>
          <span>{Math.round(progress)}%</span>
        </div>
        <Progress value={progress} className="h-2" />
      </div>
    </header>
  );
}
