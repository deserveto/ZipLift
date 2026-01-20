import { useEffect, useRef } from "react";
import { Copy, Activity, ChevronUp, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { LogEntry } from "../types";

interface LogConsoleProps {
  logs: LogEntry[];
  style?: React.CSSProperties;
  collapsed?: boolean;
  onToggle?: () => void;
}

export function LogConsole({ logs, style, collapsed, onToggle }: LogConsoleProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (bottomRef.current) {
        bottomRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [logs, collapsed]);

  const copyLogs = (e: React.MouseEvent) => {
    e.stopPropagation();
    const text = logs.map(l => `[${l.timestamp}] ${l.message}`).join('\n');
    navigator.clipboard.writeText(text);
  };

  return (
    <div style={style} className="flex flex-col border-t border-ds-border-subtle bg-ds-surface-secondary transition-[height] relative shadow-ds-high z-10">
      <div 
          className="flex items-center justify-between border-b border-ds-border-subtle bg-ds-surface-primary px-4 py-2 cursor-pointer hover:bg-ds-surface-secondary/50 transition-colors"
          onClick={onToggle}
      >
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ds-text-secondary">
           <Activity className="h-3.5 w-3.5" />
           <span>System Activity</span>
        </div>
        <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xs text-ds-text-secondary hover:bg-ds-surface-secondary hover:text-ds-text-primary"
              onClick={copyLogs}
            >
              <Copy className="mr-1 h-3 w-3" />
              Copy Log
            </Button>
            {onToggle && (
                <Button variant="ghost" size="icon" className="h-6 w-6 text-ds-text-secondary">
                    {collapsed ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </Button>
            )}
        </div>
      </div>
      
      {!collapsed && (
          <ScrollArea className="flex-1 bg-ds-surface-secondary/50" ref={scrollRef}>
            <div className="flex flex-col gap-1.5 p-4 font-mono text-xs">
              {logs.length === 0 && (
                 <div className="text-ds-text-tertiary text-center italic py-4">No activity recorded.</div>
              )}
              {logs.map((log) => (
                <div key={log.id} className="break-all flex gap-3 group hover:bg-ds-surface-overlay/50 -mx-2 px-2 py-0.5 rounded-sm transition-colors">
                  <span className="text-ds-text-tertiary shrink-0 select-none">
                    {log.timestamp}
                  </span>
                  <span className="text-ds-text-primary group-hover:text-ds-accent-primary transition-colors">
                    {log.message}
                  </span>
                </div>
              ))}
              <div ref={bottomRef} />
            </div>
          </ScrollArea>
      )}
    </div>
  );
}