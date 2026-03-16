import type { KnowledgeChunk, KnowledgeDocument, RetrievedChunk } from "../../types/knowledge";
import { textSearch } from "./textSearch";
import { vectorSearch } from "./vectorStore";
import { embed } from "./embedder";

/**
 * Retrieve relevant chunks from a collection.
 * - "simple" mode: BM25 keyword search (fast, no embeddings)
 * - "vector" mode: cosine similarity search (accurate, needs embedder)
 */
export async function retrieve(
  query: string,
  chunks: KnowledgeChunk[],
  documents: KnowledgeDocument[],
  mode: "simple" | "vector",
  topK: number = 5
): Promise<RetrievedChunk[]> {
  const docNames = new Map(documents.map((d) => [d.id, d.name]));

  if (mode === "simple") {
    return textSearch(query, chunks, docNames, topK);
  }

  // Vector mode — requires embedder
  const queryEmbedding = await embed(query);
  return vectorSearch(queryEmbedding, chunks, docNames, topK);
}

/**
 * Format retrieved chunks as a context block to inject into the system prompt.
 */
export function formatContext(chunks: RetrievedChunk[], collectionName: string): string {
  if (chunks.length === 0) return "";

  const lines = chunks.map(
    (r, i) =>
      `[${i + 1}] (from "${r.documentName}")\n${r.chunk.content}`
  );

  return [
    `## Knowledge: ${collectionName}`,
    "",
    ...lines,
    "",
    "---",
  ].join("\n");
}
