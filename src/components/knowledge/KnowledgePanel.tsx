import { useState } from "react";
import { useKnowledgeStore } from "../../store/knowledgeStore";
import { CollectionCard } from "./CollectionCard";

export function KnowledgePanel() {
  const collections = useKnowledgeStore((s) => s.collections);
  const createCollection = useKnowledgeStore((s) => s.createCollection);

  const [showNew, setShowNew] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [creating, setCreating] = useState(false);

  const handleCreate = async () => {
    if (!newName.trim()) return;
    setCreating(true);
    await createCollection(newName.trim(), newDesc.trim() || undefined);
    setNewName(""); setNewDesc(""); setShowNew(false); setCreating(false);
  };

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-4xl mx-auto px-6 py-6">

        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl font-bold text-white">Knowledge Base</h2>
            <p className="text-sm text-nexus-text-muted mt-1">
              {collections.length > 0
                ? `${collections.length} collection${collections.length !== 1 ? "s" : ""} — attach to conversations for context.`
                : "Create collections to give the AI relevant knowledge."}
            </p>
          </div>
          <button onClick={() => setShowNew(true)}
            className="px-4 py-2 rounded-lg bg-nexus-accent hover:bg-nexus-accent-hover text-white text-sm font-medium transition-colors">
            + New Collection
          </button>
        </div>

        {/* New collection inline form */}
        {showNew && (
          <div className="mb-4 p-4 rounded-xl border border-nexus-accent/30 bg-nexus-panel space-y-3">
            <input value={newName} onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCreate()}
              placeholder="Collection name (e.g. Pentest Notes)"
              className="w-full px-3 py-2 rounded-lg bg-nexus-bg border border-nexus-border text-sm text-nexus-text focus:outline-none focus:border-nexus-accent/50" />
            <input value={newDesc} onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Description (optional)"
              className="w-full px-3 py-2 rounded-lg bg-nexus-bg border border-nexus-border text-sm text-nexus-text focus:outline-none focus:border-nexus-accent/50" />
            <div className="flex gap-2">
              <button onClick={handleCreate} disabled={!newName.trim() || creating}
                className="px-3 py-1.5 rounded-lg bg-nexus-accent hover:bg-nexus-accent-hover text-white text-xs font-medium disabled:opacity-50">
                {creating ? "Creating…" : "Create"}
              </button>
              <button onClick={() => { setShowNew(false); setNewName(""); setNewDesc(""); }}
                className="px-3 py-1.5 rounded-lg border border-nexus-border text-xs text-nexus-text-muted hover:text-white">
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Collection list */}
        {collections.length > 0 ? (
          <div className="space-y-3">
            {collections.map((col) => (
              <CollectionCard key={col.id} collection={col} />
            ))}
          </div>
        ) : (
          <div className="text-center py-16 rounded-xl border border-dashed border-nexus-border">
            <p className="text-nexus-text-muted text-lg mb-2">No knowledge collections yet.</p>
            <p className="text-sm text-nexus-text-muted/60">
              Create a collection and upload PDFs, Word docs, text files, or add URLs.
            </p>
          </div>
        )}

        {/* Info footer */}
        <div className="mt-6 p-3 rounded-xl bg-nexus-panel border border-nexus-border">
          <p className="text-xs text-nexus-text-muted">
            <span className="text-nexus-accent font-medium">simple</span> mode — fast BM25 keyword search, no model needed. &nbsp;
            <span className="text-nexus-accent font-medium">vector</span> mode — semantic search via{" "}
            <span className="font-mono">all-MiniLM-L6-v2</span> (~23MB, downloads once).
          </p>
        </div>
      </div>
    </div>
  );
}
