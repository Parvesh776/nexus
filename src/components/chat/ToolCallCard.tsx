import { useState } from "react";
import type { ChatMessage } from "../../types/chat";
import { useMCPStore } from "../../store/mcpStore";

interface Props {
  message: ChatMessage; // role === "tool"
  toolCallName?: string;
}

export function ToolCallCard({ message, toolCallName }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const toolLogs = useMCPStore((s) => s.toolLogs);
  const log = toolLogs.find((l) => l.messageId === message.toolCallId);

  const isRunning = message.content === "Running...";
  const isError = message.content.startsWith("Error:");

  return (
    <div className={`my-2 rounded-xl border text-xs
      ${isError ? "border-red-500/30 bg-red-500/5" :
        isRunning ? "border-nexus-accent/30 bg-nexus-accent/5" :
        "border-nexus-border bg-nexus-panel/50"}`}
    >
      {/* Header */}
      <div
        className="flex items-center gap-2 px-3 py-2 cursor-pointer select-none"
        onClick={() => setExpanded((e) => !e)}
      >
        <span className={`w-2 h-2 rounded-full flex-shrink-0 ${
          isRunning ? "bg-nexus-accent animate-pulse" :
          isError ? "bg-red-500" : "bg-green-500"
        }`} />
        <span className="font-mono font-medium text-white">
          {toolCallName ?? "tool_call"}
        </span>
        {log && (
          <span className="text-nexus-text-muted ml-auto">{log.durationMs}ms</span>
        )}
        <span className="text-nexus-text-muted ml-1">{expanded ? "▲" : "▼"}</span>
      </div>

      {/* Expanded content */}
      {expanded && (
        <div className="px-3 pb-3 border-t border-nexus-border/50 pt-2 space-y-2">
          {/* Result */}
          <div>
            <p className="text-nexus-text-muted mb-1">Result:</p>
            <pre className="text-xs text-nexus-text bg-nexus-bg rounded-lg p-2
                            overflow-x-auto whitespace-pre-wrap break-words max-h-48">
              {isRunning ? "⏳ Executing..." : message.content}
            </pre>
          </div>

          {/* Raw log */}
          {log && (
            <div>
              <button
                onClick={() => setShowLog((s) => !s)}
                className="text-nexus-text-muted hover:text-nexus-accent transition-colors"
              >
                {showLog ? "▲ Hide" : "▼ Show"} raw input/output
              </button>
              {showLog && (
                <div className="mt-2 space-y-2">
                  <div>
                    <p className="text-nexus-text-muted mb-1">Input:</p>
                    <pre className="bg-nexus-bg rounded p-2 overflow-x-auto text-xs">
                      {JSON.stringify(log.input, null, 2)}
                    </pre>
                  </div>
                  {log.error && (
                    <div>
                      <p className="text-red-400 mb-1">Error:</p>
                      <pre className="bg-red-500/10 rounded p-2 text-red-300 text-xs">
                        {log.error}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
