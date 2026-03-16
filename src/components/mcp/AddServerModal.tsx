import { useState } from "react";
import { useMCPStore } from "../../store/mcpStore";
import { MCPHttpClient } from "../../lib/mcp/remoteClient";

interface Props { onClose: () => void }

type Tab = "local" | "vm";

const LOCAL_EXAMPLES = [
  { label: "Filesystem", command: "npx", args: "@modelcontextprotocol/server-filesystem /path/to/dir" },
  { label: "Git", command: "uvx", args: "mcp-server-git --repository /path/to/repo" },
  { label: "Brave Search", command: "npx", args: "@modelcontextprotocol/server-brave-search" },
];

export function AddServerModal({ onClose }: Props) {
  const addServer = useMCPStore((s) => s.addServer);
  const connectServer = useMCPStore((s) => s.connectServer);

  const [tab, setTab] = useState<Tab>("local");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Local stdio fields
  const [localName, setLocalName] = useState("");
  const [command, setCommand] = useState("");
  const [args, setArgs] = useState("");

  // VM / remote-http fields
  const [vmName, setVmName] = useState("");
  const [bridgeUrl, setBridgeUrl] = useState("http://192.168.56.101:7474");
  const [serverId, setServerId] = useState("");
  const [discovering, setDiscovering] = useState(false);
  const [discovered, setDiscovered] = useState<Array<{ id: string; name: string; tools: unknown[] }>>([]);

  const handleAddLocal = async () => {
    if (!localName.trim()) { setError("Server name is required"); return; }
    if (!command.trim()) { setError("Command is required"); return; }
    setLoading(true); setError("");
    try {
      const parsedArgs = args.trim() ? args.trim().split(/\s+/) : [];
      const server = await addServer({
        name: localName.trim(), type: "local-stdio",
        command: command.trim(), args: parsedArgs, enabled: true,
      });
      await connectServer(server.id);
      onClose();
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleDiscover = async () => {
    if (!bridgeUrl.trim()) { setError("Bridge URL is required"); return; }
    setDiscovering(true); setError(""); setDiscovered([]);
    try {
      const servers = await MCPHttpClient.listServers(bridgeUrl.trim());
      setDiscovered(servers.map((s) => ({ id: s.id, name: s.name, tools: s.tools })));
      if (servers.length === 0) setError("No servers found on bridge");
    } catch (err: unknown) {
      setError(`Cannot reach bridge: ${(err as Error).message}`);
    } finally {
      setDiscovering(false);
    }
  };

  const handleAddVM = async () => {
    if (!vmName.trim()) { setError("Server name is required"); return; }
    if (!bridgeUrl.trim()) { setError("Bridge URL is required"); return; }
    if (!serverId.trim()) { setError("Server ID is required"); return; }
    setLoading(true); setError("");
    try {
      const server = await addServer({
        name: vmName.trim(), type: "remote-http",
        url: bridgeUrl.trim(), serverPath: serverId.trim(), enabled: true,
      });
      await connectServer(server.id);
      onClose();
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const inputCls = "w-full px-3 py-2 rounded-lg bg-nexus-panel border border-nexus-border text-sm text-nexus-text focus:outline-none focus:border-nexus-accent/50";
  const monoCls = `${inputCls} font-mono`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div className="bg-nexus-sidebar border border-nexus-border rounded-2xl w-full max-w-lg mx-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}>

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-nexus-border">
          <h3 className="text-lg font-semibold text-white">Add MCP Server</h3>
          <button onClick={onClose} className="text-nexus-text-muted hover:text-white transition-colors">×</button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-nexus-border">
          {(["local", "vm"] as Tab[]).map((t) => (
            <button key={t} onClick={() => { setTab(t); setError(""); }}
              className={`flex-1 py-2.5 text-xs font-medium transition-colors ${
                tab === t
                  ? "text-nexus-accent border-b-2 border-nexus-accent"
                  : "text-nexus-text-muted hover:text-white"
              }`}>
              {t === "local" ? "Local (stdio)" : "VM Bridge (HTTP)"}
            </button>
          ))}
        </div>

        <div className="px-6 py-4 space-y-4">
          {tab === "local" ? (
            <>
              <div>
                <p className="text-xs text-nexus-text-muted mb-2">Quick fill:</p>
                <div className="flex flex-wrap gap-2">
                  {LOCAL_EXAMPLES.map((ex) => (
                    <button key={ex.label}
                      onClick={() => { setLocalName(ex.label); setCommand(ex.command); setArgs(ex.args); }}
                      className="px-2 py-1 rounded-md border border-nexus-border text-xs text-nexus-text-muted hover:text-white hover:border-nexus-accent/50 transition-colors">
                      {ex.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-nexus-text-muted mb-1.5">Name</label>
                <input value={localName} onChange={(e) => setLocalName(e.target.value)}
                  placeholder="My MCP Server" className={inputCls} />
              </div>
              <div>
                <label className="block text-xs font-medium text-nexus-text-muted mb-1.5">Command</label>
                <input value={command} onChange={(e) => setCommand(e.target.value)}
                  placeholder="npx / python / uvx" className={monoCls} />
              </div>
              <div>
                <label className="block text-xs font-medium text-nexus-text-muted mb-1.5">
                  Arguments <span className="text-nexus-text-muted/60">(space-separated)</span>
                </label>
                <input value={args} onChange={(e) => setArgs(e.target.value)}
                  placeholder="@modelcontextprotocol/server-filesystem /home/user" className={monoCls} />
              </div>
            </>
          ) : (
            <>
              <p className="text-xs text-nexus-text-muted">
                Connect to a{" "}
                <span className="text-nexus-accent font-mono">nexus-bridge</span>{" "}
                daemon running on your VM. Install it on the VM first, then enter its URL.
              </p>
              <div>
                <label className="block text-xs font-medium text-nexus-text-muted mb-1.5">Bridge URL</label>
                <div className="flex gap-2">
                  <input value={bridgeUrl} onChange={(e) => setBridgeUrl(e.target.value)}
                    placeholder="http://192.168.56.101:7474" className={`${monoCls} flex-1`} />
                  <button onClick={handleDiscover} disabled={discovering}
                    className="px-3 py-2 rounded-lg border border-nexus-border text-xs text-nexus-text-muted hover:text-white hover:border-nexus-accent/50 transition-colors whitespace-nowrap disabled:opacity-50">
                    {discovering ? "Scanning…" : "Discover"}
                  </button>
                </div>
              </div>

              {discovered.length > 0 && (
                <div>
                  <p className="text-xs text-nexus-text-muted mb-2">Servers found — click to select:</p>
                  <div className="space-y-1">
                    {discovered.map((s) => (
                      <button key={s.id}
                        onClick={() => { setVmName(s.name); setServerId(s.id); }}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs border transition-colors ${
                          serverId === s.id
                            ? "border-nexus-accent/50 bg-nexus-accent/10 text-white"
                            : "border-nexus-border text-nexus-text-muted hover:border-nexus-accent/30 hover:text-white"
                        }`}>
                        <span className="font-mono">{s.id}</span>
                        <span>{s.name} · {(s.tools as unknown[]).length}t</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-nexus-text-muted mb-1.5">Display Name</label>
                <input value={vmName} onChange={(e) => setVmName(e.target.value)}
                  placeholder="Kali Nmap" className={inputCls} />
              </div>
              <div>
                <label className="block text-xs font-medium text-nexus-text-muted mb-1.5">Server ID on bridge</label>
                <input value={serverId} onChange={(e) => setServerId(e.target.value)}
                  placeholder="nmap" className={monoCls} />
              </div>
            </>
          )}

          {error && (
            <p className="text-xs text-red-400 bg-red-500/10 px-3 py-2 rounded-lg">{error}</p>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-nexus-border">
          <button onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm text-nexus-text-muted hover:text-white transition-colors">
            Cancel
          </button>
          <button onClick={tab === "local" ? handleAddLocal : handleAddVM} disabled={loading}
            className="px-4 py-2 rounded-lg bg-nexus-accent hover:bg-nexus-accent-hover text-white text-sm font-medium transition-colors disabled:opacity-50">
            {loading ? "Adding…" : "Add & Connect"}
          </button>
        </div>
      </div>
    </div>
  );
}
