import type { KnowledgeChunk, RetrievedChunk } from "../../types/knowledge";

const STOPWORDS = new Set([
  "a", "an", "the", "is", "are", "was", "were", "be", "been", "being",
  "have", "has", "had", "do", "does", "did", "will", "would", "could",
  "should", "may", "might", "can", "to", "of", "in", "on", "at", "by",
  "for", "with", "from", "and", "or", "but", "not", "it", "its", "this",
  "that", "as", "i", "you", "he", "she", "we", "they",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOPWORDS.has(t));
}

/**
 * Simple BM25-like text search.
 * Returns top-K chunks with non-zero overlap with query terms.
 */
export function textSearch(
  query: string,
  chunks: KnowledgeChunk[],
  documentNames: Map<string, string>,
  topK: number = 5
): RetrievedChunk[] {
  const queryTerms = new Set(tokenize(query));
  if (queryTerms.size === 0) return [];

  const scored: RetrievedChunk[] = [];

  for (const chunk of chunks) {
    const chunkTerms = tokenize(chunk.content);
    const termFreq = new Map<string, number>();
    for (const term of chunkTerms) {
      termFreq.set(term, (termFreq.get(term) ?? 0) + 1);
    }

    let score = 0;
    for (const qt of queryTerms) {
      const tf = termFreq.get(qt) ?? 0;
      if (tf > 0) {
        // BM25-like: log(1 + tf) normalized by doc length
        score += Math.log(1 + tf) / Math.log(1 + chunkTerms.length);
      }
    }

    if (score > 0) {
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
