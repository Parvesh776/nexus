import { create } from "zustand";
import { v4 as uuidv4 } from "uuid";
import type { KnowledgeCollection, KnowledgeDocument, KnowledgeChunk } from "../types/knowledge";
import * as queries from "../lib/db/queries";
import { indexText, retrieve, formatContext } from "../lib/rag/index";

interface KnowledgeState {
  collections: KnowledgeCollection[];
  documents: Record<string, KnowledgeDocument[]>; // collectionId → docs
  chunks: Record<string, KnowledgeChunk[]>;        // collectionId → chunks (lazy)

  loadCollections: () => Promise<void>;
  createCollection: (name: string, description?: string, ragMode?: "simple" | "vector") => Promise<KnowledgeCollection>;
  deleteCollection: (id: string) => Promise<void>;
  setRagMode: (id: string, mode: "simple" | "vector") => Promise<void>;

  loadDocuments: (collectionId: string) => Promise<void>;
  addDocument: (
    collectionId: string,
    name: string,
    type: KnowledgeDocument["type"],
    content: string,
    source?: string
  ) => Promise<void>;
  deleteDocument: (docId: string, collectionId: string) => Promise<void>;

  /** Retrieve relevant context for a query across enabled collections. */
  retrieveContext: (query: string, collectionIds: string[]) => Promise<string>;
}

export const useKnowledgeStore = create<KnowledgeState>((set, get) => ({
  collections: [],
  documents: {},
  chunks: {},

  loadCollections: async () => {
    const collections = await queries.getAllCollections();
    set({ collections });
  },

  createCollection: async (name, description, ragMode = "simple") => {
    const collection: KnowledgeCollection = {
      id: uuidv4(), name, description, createdAt: Date.now(), ragMode,
    };
    await queries.insertCollection(collection);
    set((s) => ({ collections: [collection, ...s.collections] }));
    return collection;
  },

  deleteCollection: async (id) => {
    await queries.deleteCollection(id);
    set((s) => {
      const collections = s.collections.filter((c) => c.id !== id);
      const documents = { ...s.documents };
      const chunks = { ...s.chunks };
      delete documents[id];
      delete chunks[id];
      return { collections, documents, chunks };
    });
  },

  setRagMode: async (id, mode) => {
    await queries.updateCollectionRagMode(id, mode);
    set((s) => ({
      collections: s.collections.map((c) => c.id === id ? { ...c, ragMode: mode } : c),
    }));
  },

  loadDocuments: async (collectionId) => {
    const docs = await queries.getDocuments(collectionId);
    set((s) => ({ documents: { ...s.documents, [collectionId]: docs } }));
  },

  addDocument: async (collectionId, name, type, content, source) => {
    const collection = get().collections.find((c) => c.id === collectionId);
    if (!collection) return;

    const doc: KnowledgeDocument = {
      id: uuidv4(), collectionId, name, type, source,
      content, chunkCount: 0, createdAt: Date.now(), isStale: false,
    };
    await queries.insertDocument(doc);

    // Index the document (chunk + optionally embed)
    const { chunks } = await indexText(doc.id, content, collection.ragMode);
    await queries.deleteChunksForDocument(doc.id);
    await queries.insertChunks(chunks);
    await queries.updateDocumentIndexed(doc.id, chunks.length);
    doc.chunkCount = chunks.length;
    doc.lastIndexedAt = Date.now();

    // Update in-memory state
    set((s) => ({
      documents: {
        ...s.documents,
        [collectionId]: [doc, ...(s.documents[collectionId] ?? [])],
      },
      chunks: {
        ...s.chunks,
        [collectionId]: [...(s.chunks[collectionId] ?? []), ...chunks],
      },
    }));
  },

  deleteDocument: async (docId, collectionId) => {
    await queries.deleteDocument(docId);
    set((s) => ({
      documents: {
        ...s.documents,
        [collectionId]: (s.documents[collectionId] ?? []).filter((d) => d.id !== docId),
      },
      chunks: {
        ...s.chunks,
        [collectionId]: (s.chunks[collectionId] ?? []).filter((c) => c.documentId !== docId),
      },
    }));
  },

  retrieveContext: async (query, collectionIds) => {
    const { collections } = get();
    const contextParts: string[] = [];

    for (const colId of collectionIds) {
      const collection = collections.find((c) => c.id === colId);
      if (!collection) continue;

      // Lazy-load chunks if not in memory
      let colChunks = get().chunks[colId];
      if (!colChunks) {
        colChunks = await queries.getChunksForCollection(colId);
        set((s) => ({ chunks: { ...s.chunks, [colId]: colChunks } }));
      }

      const docs = get().documents[colId] ?? await queries.getDocuments(colId);
      const results = await retrieve(query, colChunks, docs, collection.ragMode, 5);

      if (results.length > 0) {
        contextParts.push(formatContext(results, collection.name));
      }
    }

    return contextParts.join("\n\n");
  },
}));
