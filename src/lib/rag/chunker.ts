/** Approx chars per token — used for chunk size estimation. */
const CHARS_PER_TOKEN = 4;
const CHUNK_TOKENS = 512;
const OVERLAP_TOKENS = 50;

const CHUNK_SIZE = CHUNK_TOKENS * CHARS_PER_TOKEN; // ~2048 chars
const OVERLAP_SIZE = OVERLAP_TOKENS * CHARS_PER_TOKEN; // ~200 chars

export interface TextChunk {
  content: string;
  index: number;
  tokenCount: number;
}

/**
 * Split text into overlapping chunks.
 * Tries to split on paragraph boundaries; falls back to character split.
 */
export function chunkText(text: string): TextChunk[] {
  const normalized = text.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!normalized) return [];

  const paragraphs = normalized.split(/\n\n+/);
  const chunks: TextChunk[] = [];
  let buffer = "";
  let index = 0;

  for (const para of paragraphs) {
    if (buffer.length + para.length + 2 <= CHUNK_SIZE) {
      buffer = buffer ? `${buffer}\n\n${para}` : para;
    } else {
      if (buffer) {
        chunks.push(makeChunk(buffer, index++));
        // Keep overlap from end of current buffer
        buffer = buffer.slice(-OVERLAP_SIZE) + "\n\n" + para;
      } else {
        // Single paragraph larger than chunk size — hard split
        let start = 0;
        while (start < para.length) {
          const slice = para.slice(start, start + CHUNK_SIZE);
          chunks.push(makeChunk(slice, index++));
          start += CHUNK_SIZE - OVERLAP_SIZE;
        }
        buffer = "";
      }
    }
  }

  if (buffer.trim()) {
    chunks.push(makeChunk(buffer, index));
  }

  return chunks;
}

function makeChunk(content: string, index: number): TextChunk {
  return {
    content: content.trim(),
    index,
    tokenCount: Math.ceil(content.length / CHARS_PER_TOKEN),
  };
}
