import { useState } from "react";
import type { MCPServer } from "../../types/mcp";
import { useMCPStore } from "../../store/mcpStore";

interface Props { server: MCPServer }

export function ServerCard({ server }: Props) {
  const statuses = useMCPStore((s) => s.statuses);
  const connectServer = useMCPStore((s) => s.connectServer);
  const disconnectServer = useMCPStore((s) => s.disconnectServer);
  const removeServer = useMCPStore((s) => s.removeServer);
  const updateServer = useMCPStore((s) => s.updateServer);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const status = statuses[server.id] ?? { state: "disconnected" };
  const isConnected = status.state === "connected";
  const isConnecting = status.state === "connecting";
  const isError = status.state === "error";
  const tools = isConnected ? status.tools : [];

  const statusColor = isConnected ? "bg-green-500" :
    isConnecting ? "bg-yellow-500 animate-pulse" :
    isError ? "bg-red-500" : "bg-gray-500";

  const statusLabel = isConnected ? `Connected — ${tools.length} tools` :
    isConnecting ? "Connecting..." :
    isError ? `Error: ${status.error}` : "Disconnected";

  return (
    <div className="rounded-xl border border-nexus-border bg-nexus-panel p-4">
      {/* Top row */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <span className={`w-3 h-3 rounded-full mt-0.5 flex-shrink-0 ${statusColor}`} />
          <div>
            <h3 className="text-sm font-semibold text-white">{server.name}</h3>
            <p className="text-xs text-nexus-text-muted mt-0.5">{statusLabel}</p>
          </div>
        </div>
        <label className="flex items-center gap-2 cursor-pointer">
          <span className="text-xs text-nexus-text-muted">Enabled</span>
          <input
            type="checkbox"
            checked={server.enabled}
            onChange={(e) => updateServer(server.id, { enabled: e.target.checked })}
            className="accent-nexus-accent"
          />
        </label>
      </div>

      {/* Command / URL info */}
      {server.type === "local-stdio" && server.command && (
        <div className="text-xs font-mono text-nexus-text-muted bg-nexus-bg rounded-lg px-3 py-2 mb-3 truncate">
          {server.command} {(server.args ?? []).join(" ")}
        </div>
      )}
      {server.type === "remote-http" && server.url && (
        <div className="text-xs font-mono text-nexus-text-muted bg-nexus-bg rounded-lg px-3 py-2 mb-3 truncate">
          <span className="text-blue-400">vm</span> {server.url}/{server.serverPath}
        </div>
      )}

      {/* Tools list */}
      {tools.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {tools.map((t) => (
            <span key={t.name}
              className="px-2 py-0.5 rounded-md bg-green-500/10 text-green-300 text-xs font-mono"
              title={t.description}>
              {t.name}
            </span>
          ))}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2">
        {isConnected ? (
          <button
            onClick={() => disconnectServer(server.id)}
            className="px-3 py-1.5 rounded-lg border border-nexus-border text-xs
                       text-nexus-text-muted hover:text-white transition-colors"
          >
            Disconnect
          </button>
        ) : (
          <button
            onClick={() => connectServer(server.id)}
            disabled={isConnecting}
            className="px-3 py-1.5 rounded-lg bg-nexus-accent hover:bg-nexus-accent-hover
                       text-white text-xs font-medium transition-colors disabled:opacity-50"
          >
            {isConnecting ? "Connecting..." : "Connect"}
          </button>
        )}

        {confirmDelete ? (
          <div className="flex items-center gap-2 ml-auto">
            <span className="text-xs text-red-400">Delete?</span>
            <button onClick={() => removeServer(server.id)}
              className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs hover:bg-red-700 transition-colors">
              Yes
            </button>
            <button onClick={() => setConfirmDelete(false)}
              className="px-3 py-1.5 rounded-lg border border-nexus-border text-xs
                         text-nexus-text-muted hover:text-white transition-colors">
              No
            </button>
          </div>
        ) : (
          <button onClick={() => setConfirmDelete(true)}
            className="px-3 py-1.5 rounded-lg border border-nexus-border text-xs ml-auto
                       text-nexus-text-muted hover:text-red-400 hover:border-red-400/30 transition-colors">
            Delete
          </button>
        )}
      </div>
    </div>
  );
}
