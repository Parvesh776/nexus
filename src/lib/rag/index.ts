/**
 * RAG pipeline entry point.
 * Handles indexing (chunking + embedding) and retrieval.
 */

import { v4 as uuidv4 } from "uuid";
import { chunkText } from "./chunker";
import { embedBatch, isEmbedderLoaded } from "./embedder";
import type { KnowledgeChunk } from "../../types/knowledge";

export interface IndexResult {
  chunks: KnowledgeChunk[];
  skippedEmbeddings: boolean;
}

/**
 * Index a document's text into chunks.
 * If mode is "vector" and embedder is loaded, generates embeddings.
 * If embedder not loaded yet, chunks are stored without embeddings (can be re-indexed later).
 */
export async function indexText(
  documentId: string,
  text: string,
  mode: "simple" | "vector",
  onProgress?: (done: number, total: number) => void
): Promise<IndexResult> {
  const rawChunks = chunkText(text);
  let skippedEmbeddings = false;

  if (mode === "vector" && isEmbedderLoaded()) {
    const texts = rawChunks.map((c) => c.content);
    const embeddings = await embedBatch(texts, onProgress);

    const chunks: KnowledgeChunk[] = rawChunks.map((c, i) => ({
      id: uuidv4(),
      documentId,
      chunkIndex: c.index,
      content: c.content,
      embedding: embeddings[i],
      tokenCount: c.tokenCount,
    }));

    return { chunks, skippedEmbeddings: false };
  }

  if (mode === "vector") {
    skippedEmbeddings = true;
  }

  const chunks: KnowledgeChunk[] = rawChunks.map((c) => ({
    id: uuidv4(),
    documentId,
    chunkIndex: c.index,
    content: c.content,
    tokenCount: c.tokenCount,
  }));

  return { chunks, skippedEmbeddings };
}

export { retrieve, formatContext } from "./retriever";
export { loadEmbedder, isEmbedderLoaded } from "./embedder";
