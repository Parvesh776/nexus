import { useEffect, useState } from "react";
import type { KnowledgeCollection } from "../../types/knowledge";
import { useKnowledgeStore } from "../../store/knowledgeStore";
import { UploadModal } from "./UploadModal";
import { URLScrapeModal } from "./URLScrapeModal";

interface Props {
  collection: KnowledgeCollection;
}

const TYPE_ICON: Record<string, string> = {
  pdf: "📄", docx: "📝", txt: "📃", md: "📋", url: "🌐", note: "🗒",
};

const STALE_DAYS = 7;
const isStale = (doc: { type: string; lastIndexedAt?: number }) => {
  if (doc.type !== "url") return false;
  if (!doc.lastIndexedAt) return true;
  const age = Date.now() - doc.lastIndexedAt;
  return age > STALE_DAYS * 24 * 60 * 60 * 1000;
};

export function CollectionCard({ collection }: Props) {
  const docs = useKnowledgeStore((s) => s.documents[collection.id] ?? []);
  const loadDocuments = useKnowledgeStore((s) => s.loadDocuments);
  const deleteCollection = useKnowledgeStore((s) => s.deleteCollection);
  const deleteDocument = useKnowledgeStore((s) => s.deleteDocument);
  const setRagMode = useKnowledgeStore((s) => s.setRagMode);

  const [showUpload, setShowUpload] = useState(false);
  const [showUrl, setShowUrl] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    loadDocuments(collection.id);
  }, [collection.id, loadDocuments]);

  return (
    <div className="rounded-xl border border-nexus-border bg-nexus-panel overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3">
        <button onClick={() => setExpanded((e) => !e)} className="flex items-center gap-3 flex-1 text-left min-w-0">
          <span className="text-base">📁</span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-white truncate">{collection.name}</h3>
            {collection.description && (
              <p className="text-xs text-nexus-text-muted truncate">{collection.description}</p>
            )}
          </div>
          <span className="text-xs text-nexus-text-muted ml-2 shrink-0">
            {docs.length} doc{docs.length !== 1 ? "s" : ""}
          </span>
          <span className="text-nexus-text-muted/40 text-xs ml-1">{expanded ? "▲" : "▼"}</span>
        </button>

        {/* RAG mode toggle */}
        <div className="flex items-center gap-1 ml-3 shrink-0">
          {(["simple", "vector"] as const).map((mode) => (
            <button key={mode}
              onClick={() => setRagMode(collection.id, mode)}
              className={`px-2 py-1 rounded text-xs transition-colors ${
                collection.ragMode === mode
                  ? "bg-nexus-accent text-white"
                  : "text-nexus-text-muted hover:text-white border border-nexus-border"
              }`}>
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Document list */}
      {expanded && (
        <div className="border-t border-nexus-border">
          {docs.length > 0 ? (
            <div className="divide-y divide-nexus-border/50">
              {docs.map((doc) => (
                <div key={doc.id} className="flex items-center gap-3 px-4 py-2.5">
                  <span className="text-sm">{TYPE_ICON[doc.type] ?? "📄"}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-xs text-nexus-text truncate">{doc.name}</p>
                      {isStale(doc) && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] bg-yellow-500/20 text-yellow-400 shrink-0">
                          stale
                        </span>
                      )}
                    </div>
                    {doc.source && doc.type === "url" && (
                      <p className="text-xs text-nexus-text-muted/60 truncate font-mono">{doc.source}</p>
                    )}
                  </div>
                  <span className="text-xs text-nexus-text-muted/60 shrink-0">
                    {doc.chunkCount}c
                  </span>
                  <button onClick={() => deleteDocument(doc.id, collection.id)}
                    className="text-nexus-text-muted/40 hover:text-red-400 text-xs transition-colors shrink-0">
                    ×
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="px-4 py-3 text-xs text-nexus-text-muted/60">No documents yet.</p>
          )}

          {/* Actions */}
          <div className="flex items-center gap-2 px-4 py-3 border-t border-nexus-border/50 bg-nexus-bg/30">
            <button onClick={() => setShowUpload(true)}
              className="px-3 py-1.5 rounded-lg border border-nexus-border text-xs text-nexus-text-muted hover:text-white hover:border-nexus-accent/50 transition-colors">
              + Upload
            </button>
            <button onClick={() => setShowUrl(true)}
              className="px-3 py-1.5 rounded-lg border border-nexus-border text-xs text-nexus-text-muted hover:text-white hover:border-nexus-accent/50 transition-colors">
              + URL
            </button>
            <div className="ml-auto">
              {confirmDelete ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-red-400">Delete collection?</span>
                  <button onClick={() => deleteCollection(collection.id)}
                    className="px-2 py-1 rounded bg-red-600 text-white text-xs hover:bg-red-700">Yes</button>
                  <button onClick={() => setConfirmDelete(false)}
                    className="px-2 py-1 rounded border border-nexus-border text-xs text-nexus-text-muted hover:text-white">No</button>
                </div>
              ) : (
                <button onClick={() => setConfirmDelete(true)}
                  className="text-xs text-nexus-text-muted/40 hover:text-red-400 transition-colors">
                  Delete
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {showUpload && <UploadModal collectionId={collection.id} onClose={() => setShowUpload(false)} />}
      {showUrl && <URLScrapeModal collectionId={collection.id} onClose={() => setShowUrl(false)} />}
    </div>
  );
}
