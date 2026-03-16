import { pipeline, env } from "@xenova/transformers";

// Cache models in IndexedDB, not re-download on every launch
env.cacheDir = "./.model-cache";

type EmbeddingPipeline = Awaited<ReturnType<typeof pipeline>>;
let _pipe: EmbeddingPipeline | null = null;
let _loading = false;
let _loadCallbacks: Array<(pipe: EmbeddingPipeline) => void> = [];

const MODEL = "Xenova/all-MiniLM-L6-v2";

export type EmbedderProgress = { loaded: number; total: number };

/** Load the embedding model (lazy, cached after first load). */
export async function loadEmbedder(
  onProgress?: (p: EmbedderProgress) => void
): Promise<EmbeddingPipeline> {
  if (_pipe) return _pipe;

  return new Promise((resolve) => {
    _loadCallbacks.push(resolve);

    if (_loading) return;
    _loading = true;

    pipeline("feature-extraction", MODEL, {
      progress_callback: (info: { loaded?: number; total?: number }) => {
        if (onProgress && info.loaded !== undefined && info.total !== undefined) {
          onProgress({ loaded: info.loaded, total: info.total });
        }
      },
    }).then((pipe) => {
      _pipe = pipe;
      _loading = false;
      _loadCallbacks.forEach((cb) => cb(pipe));
      _loadCallbacks = [];
    });
  });
}

/** Generate a normalized embedding vector for a text string. */
export async function embed(text: string): Promise<Float32Array> {
  const pipe = await loadEmbedder();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const output = await (pipe as any)(text, { pooling: "mean", normalize: true });
  return output.data as Float32Array;
}

/** Generate embeddings for multiple texts in batch. */
export async function embedBatch(
  texts: string[],
  onProgress?: (done: number, total: number) => void
): Promise<Float32Array[]> {
  const results: Float32Array[] = [];
  for (let i = 0; i < texts.length; i++) {
    results.push(await embed(texts[i]));
    onProgress?.(i + 1, texts.length);
  }
  return results;
}

export function isEmbedderLoaded(): boolean {
  return _pipe !== null;
}
