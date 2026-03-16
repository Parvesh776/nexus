import { useState } from "react";
import { useMCPStore } from "../../store/mcpStore";
import { ServerCard } from "./ServerCard";
import { AddServerModal } from "./AddServerModal";

export function MCPPanel() {
  const servers = useMCPStore((s) => s.servers);
  const allTools = useMCPStore((s) => s.allTools);
  const toolProfiles = useMCPStore((s) => s.toolProfiles);
  const activeProfileId = useMCPStore((s) => s.activeProfileId);
  const addToolProfile = useMCPStore((s) => s.addToolProfile);
  const deleteToolProfile = useMCPStore((s) => s.deleteToolProfile);
  const setActiveProfile = useMCPStore((s) => s.setActiveProfile);

  const [showAdd, setShowAdd] = useState(false);
  const [showNewProfile, setShowNewProfile] = useState(false);
  const [newProfileName, setNewProfileName] = useState("");
  const [selectedServers, setSelectedServers] = useState<Set<string>>(new Set());

  const tools = allTools();
  const localServers = servers.filter((s) => s.type === "local-stdio");
  const vmServers = servers.filter((s) => s.type === "remote-http");

  const handleCreateProfile = async () => {
    if (!newProfileName.trim() || selectedServers.size === 0) return;
    await addToolProfile(newProfileName.trim(), "", Array.from(selectedServers));
    setNewProfileName("");
    setSelectedServers(new Set());
    setShowNewProfile(false);
  };

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-4xl mx-auto px-6 py-6">

        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl font-bold text-white">MCP Servers</h2>
            <p className="text-sm text-nexus-text-muted mt-1">
              {tools.length > 0
                ? `${tools.length} tool${tools.length !== 1 ? "s" : ""} active.`
                : "Add MCP servers to give your AI tools."}
            </p>
          </div>
          <button onClick={() => setShowAdd(true)}
            className="px-4 py-2 rounded-lg bg-nexus-accent hover:bg-nexus-accent-hover text-white text-sm font-medium transition-colors">
            + Add Server
          </button>
        </div>

        {/* Tool Profiles */}
        <section className="mb-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-semibold text-nexus-text-muted uppercase tracking-wider">
              Tool Profiles
            </h3>
            <button onClick={() => setShowNewProfile((v) => !v)}
              className="text-xs text-nexus-accent hover:text-nexus-accent-hover transition-colors">
              {showNewProfile ? "Cancel" : "+ New"}
            </button>
          </div>

          {showNewProfile && (
            <div className="mb-3 p-3 rounded-xl bg-nexus-panel border border-nexus-border space-y-3">
              <input value={newProfileName} onChange={(e) => setNewProfileName(e.target.value)}
                placeholder="Profile name (e.g. Security)"
                className="w-full px-3 py-2 rounded-lg bg-nexus-bg border border-nexus-border text-sm text-nexus-text focus:outline-none focus:border-nexus-accent/50" />
              <div className="flex flex-wrap gap-2">
                {servers.map((s) => (
                  <button key={s.id}
                    onClick={() => {
                      const next = new Set(selectedServers);
                      if (next.has(s.id)) next.delete(s.id); else next.add(s.id);
                      setSelectedServers(next);
                    }}
                    className={`px-2 py-1 rounded-md text-xs border transition-colors ${
                      selectedServers.has(s.id)
                        ? "bg-nexus-accent text-white border-nexus-accent"
                        : "border-nexus-border text-nexus-text-muted hover:text-white"
                    }`}>
                    {s.name}
                  </button>
                ))}
              </div>
              <button onClick={handleCreateProfile}
                disabled={!newProfileName.trim() || selectedServers.size === 0}
                className="px-3 py-1.5 rounded-lg bg-nexus-accent text-white text-xs font-medium disabled:opacity-50">
                Create
              </button>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setActiveProfile(null)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                !activeProfileId
                  ? "bg-nexus-accent text-white"
                  : "border border-nexus-border text-nexus-text-muted hover:text-white"
              }`}>
              All Tools
            </button>
            {toolProfiles.map((p) => (
              <div key={p.id} className="flex items-center gap-1">
                <button
                  onClick={() => setActiveProfile(p.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    activeProfileId === p.id
                      ? "bg-nexus-accent text-white"
                      : "border border-nexus-border text-nexus-text-muted hover:text-white"
                  }`}>
                  {p.name}
                </button>
                <button onClick={() => deleteToolProfile(p.id)}
                  className="text-nexus-text-muted/40 hover:text-red-400 text-xs">×</button>
              </div>
            ))}
          </div>
        </section>

        {/* Active tools summary */}
        {tools.length > 0 && (
          <div className="mb-6 p-3 rounded-xl bg-green-500/5 border border-green-500/20">
            <p className="text-xs text-green-400 font-medium mb-2">Active Tools</p>
            <div className="flex flex-wrap gap-2">
              {tools.map((t) => (
                <span key={`${t.serverId}-${t.name}`}
                  className="px-2 py-1 rounded-md bg-green-500/10 text-green-300 text-xs font-mono">
                  {t.name}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Local servers */}
        <section className="mb-6">
          <h3 className="text-xs font-semibold text-nexus-text-muted uppercase tracking-wider mb-3">
            Local Servers
          </h3>
          {localServers.length > 0 ? (
            <div className="space-y-3">
              {localServers.map((server) => (
                <ServerCard key={server.id} server={server} />
              ))}
            </div>
          ) : (
            <div className="text-center py-8 rounded-xl border border-dashed border-nexus-border">
              <p className="text-nexus-text-muted text-sm">No local servers yet.</p>
            </div>
          )}
        </section>

        {/* VM servers */}
        <section>
          <h3 className="text-xs font-semibold text-nexus-text-muted uppercase tracking-wider mb-3">
            VM Bridge Servers
          </h3>
          {vmServers.length > 0 ? (
            <div className="space-y-3">
              {vmServers.map((server) => (
                <ServerCard key={server.id} server={server} />
              ))}
            </div>
          ) : (
            <div className="text-center py-8 rounded-xl border border-dashed border-nexus-border">
              <p className="text-nexus-text-muted text-sm">No VM servers yet.</p>
            </div>
          )}
        </section>
      </div>

      {showAdd && <AddServerModal onClose={() => setShowAdd(false)} />}
    </div>
  );
}
