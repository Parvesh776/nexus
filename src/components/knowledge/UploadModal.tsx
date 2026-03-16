import { useRef, useState } from "react";
import { useKnowledgeStore } from "../../store/knowledgeStore";
import { parsePdf } from "../../lib/parsers/pdf";
import { parseDocx } from "../../lib/parsers/docx";
import type { KnowledgeDocument } from "../../types/knowledge";

interface Props {
  collectionId: string;
  onClose: () => void;
}

type FileDoc = { file: File; type: KnowledgeDocument["type"]; content: string };

export function UploadModal({ collectionId, onClose }: Props) {
  const addDocument = useKnowledgeStore((s) => s.addDocument);
  const [files, setFiles] = useState<FileDoc[]>([]);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const getDocType = (name: string): KnowledgeDocument["type"] => {
    const ext = name.split(".").pop()?.toLowerCase() ?? "";
    if (ext === "pdf") return "pdf";
    if (ext === "docx") return "docx";
    if (ext === "md") return "md";
    return "txt";
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    setError("");
    const parsed: FileDoc[] = [];

    for (const file of picked) {
      try {
        const type = getDocType(file.name);
        let content = "";
        if (type === "pdf") {
          content = await parsePdf(file);
        } else if (type === "docx") {
          content = await parseDocx(file);
        } else {
          content = await file.text();
        }
        parsed.push({ file, type, content });
      } catch (err: unknown) {
        setError(`Failed to parse ${file.name}: ${(err as Error).message}`);
      }
    }
    setFiles(parsed);
  };

  const handleAdd = async () => {
    if (files.length === 0) { setError("No files selected"); return; }
    setLoading(true); setError("");

    try {
      for (let i = 0; i < files.length; i++) {
        const { file, type, content } = files[i];
        setProgress(`Indexing ${i + 1}/${files.length}: ${file.name}…`);
        await addDocument(collectionId, file.name, type, content, file.name);
      }
      onClose();
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
      setProgress("");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div className="bg-nexus-sidebar border border-nexus-border rounded-2xl w-full max-w-md mx-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-nexus-border">
          <h3 className="text-lg font-semibold text-white">Upload Documents</h3>
          <button onClick={onClose} className="text-nexus-text-muted hover:text-white">×</button>
        </div>
        <div className="px-6 py-4 space-y-4">
          <div
            onClick={() => inputRef.current?.click()}
            className="border-2 border-dashed border-nexus-border rounded-xl p-8 text-center cursor-pointer hover:border-nexus-accent/50 transition-colors">
            <p className="text-nexus-text-muted text-sm">
              Click to select files
            </p>
            <p className="text-xs text-nexus-text-muted/60 mt-1">PDF, Word (.docx), TXT, Markdown</p>
            <input ref={inputRef} type="file" multiple className="hidden"
              accept=".pdf,.docx,.txt,.md,.markdown"
              onChange={handleFileChange} />
          </div>

          {files.length > 0 && (
            <div className="space-y-1">
              {files.map(({ file }) => (
                <div key={file.name} className="flex items-center gap-2 text-xs text-nexus-text-muted">
                  <span className="text-green-400">✓</span>
                  <span className="truncate">{file.name}</span>
                  <span className="ml-auto text-nexus-text-muted/60">
                    {(file.size / 1024).toFixed(0)}KB
                  </span>
                </div>
              ))}
            </div>
          )}

          {progress && <p className="text-xs text-nexus-accent">{progress}</p>}
          {error && <p className="text-xs text-red-400 bg-red-500/10 px-3 py-2 rounded-lg">{error}</p>}
        </div>
        <div className="flex justify-end gap-2 px-6 py-4 border-t border-nexus-border">
          <button onClick={onClose} className="px-4 py-2 rounded-lg text-sm text-nexus-text-muted hover:text-white">Cancel</button>
          <button onClick={handleAdd} disabled={loading || files.length === 0}
            className="px-4 py-2 rounded-lg bg-nexus-accent hover:bg-nexus-accent-hover text-white text-sm font-medium disabled:opacity-50">
            {loading ? "Adding…" : `Add ${files.length || ""} File${files.length !== 1 ? "s" : ""}`}
          </button>
        </div>
      </div>
    </div>
  );
}
