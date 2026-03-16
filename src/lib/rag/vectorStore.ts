import type { KnowledgeChunk, RetrievedChunk } from "../../types/knowledge";

/** Cosine similarity between two normalized vectors. */
function cosine(a: Float32Array, b: Float32Array): number {
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return dot; // vectors are already normalized
}

/**
 * Search chunks by cosine similarity to a query embedding.
 * Returns top-K chunks sorted by descending score.
 */
export function vectorSearch(
  queryEmbedding: Float32Array,
  chunks: KnowledgeChunk[],
  documentNames: Map<string, string>,
  topK: number = 5,
  threshold: number = 0.3
): RetrievedChunk[] {
  const scored: RetrievedChunk[] = [];

  for (const chunk of chunks) {
    if (!chunk.embedding) continue;
    const score = cosine(queryEmbedding, chunk.embedding);
    if (score >= threshold) {
      scored.push({
        chunk,
        score,
        documentName: documentNames.get(chunk.documentId) ?? "Unknown",
      });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}
