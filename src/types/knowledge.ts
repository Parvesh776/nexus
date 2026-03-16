export interface KnowledgeCollection {
  id: string;
  name: string;
  description?: string;
  createdAt: number;
  ragMode: "simple" | "vector";
}

export interface KnowledgeDocument {
  id: string;
  collectionId: string;
  name: string;
  type: "pdf" | "docx" | "txt" | "md" | "url" | "note";
  source?: string;
  content: string;
  chunkCount: number;
  lastIndexedAt?: number;
  createdAt: number;
  isStale: boolean;
}

export interface KnowledgeChunk {
  id: string;
  documentId: string;
  chunkIndex: number;
  content: string;
  embedding?: Float32Array;
  tokenCount: number;
}

export interface RetrievedChunk {
  chunk: KnowledgeChunk;
  score: number;
  documentName: string;
}
