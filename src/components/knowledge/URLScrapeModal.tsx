import { useState } from "react";
import { useKnowledgeStore } from "../../store/knowledgeStore";
import { scrapeUrl } from "../../lib/parsers/webScraper";

interface Props {
  collectionId: string;
  onClose: () => void;
}

export function URLScrapeModal({ collectionId, onClose }: Props) {
  const addDocument = useKnowledgeStore((s) => s.addDocument);
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleScrape = async () => {
    const trimmed = url.trim();
    if (!trimmed) { setError("URL is required"); return; }
    if (!trimmed.startsWith("http")) { setError("URL must start with http:// or https://"); return; }

    setLoading(true); setError("");
    try {
      const content = await scrapeUrl(trimmed);
      if (!content || content.length < 50) throw new Error("No readable content found at URL");

      const name = new URL(trimmed).hostname + new URL(trimmed).pathname.slice(0, 40);
      await addDocument(collectionId, name, "url", content, trimmed);
      onClose();
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div className="bg-nexus-sidebar border border-nexus-border rounded-2xl w-full max-w-md mx-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-nexus-border">
          <h3 className="text-lg font-semibold text-white">Add Web URL</h3>
          <button onClick={onClose} className="text-nexus-text-muted hover:text-white">×</button>
        </div>
        <div className="px-6 py-4 space-y-4">
          <p className="text-xs text-nexus-text-muted">
            Fetches the page and extracts readable text. Works best for documentation and articles.
          </p>
          <div>
            <label className="block text-xs font-medium text-nexus-text-muted mb-1.5">URL</label>
            <input value={url} onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleScrape()}
              placeholder="https://docs.example.com/guide"
              className="w-full px-3 py-2 rounded-lg bg-nexus-panel border border-nexus-border text-sm text-nexus-text font-mono focus:outline-none focus:border-nexus-accent/50" />
          </div>
          {error && <p className="text-xs text-red-400 bg-red-500/10 px-3 py-2 rounded-lg">{error}</p>}
        </div>
        <div className="flex justify-end gap-2 px-6 py-4 border-t border-nexus-border">
          <button onClick={onClose} className="px-4 py-2 rounded-lg text-sm text-nexus-text-muted hover:text-white">Cancel</button>
          <button onClick={handleScrape} disabled={loading}
            className="px-4 py-2 rounded-lg bg-nexus-accent hover:bg-nexus-accent-hover text-white text-sm font-medium disabled:opacity-50">
            {loading ? "Scraping…" : "Fetch & Add"}
          </button>
        </div>
      </div>
    </div>
  );
}
