import type { LLMAdapter, StreamChatParams, StreamChunk } from "../../types/llm";
import type { ChatMessage } from "../../types/chat";

const DEFAULT_BASE_URL = "http://localhost:11434";

export class OllamaAdapter implements LLMAdapter {
  private baseUrl: string;

  constructor(baseUrl?: string) {
    this.baseUrl = baseUrl ?? DEFAULT_BASE_URL;
  }

  async listModels(): Promise<string[]> {
    const res = await fetch(`${this.baseUrl}/api/tags`);
    if (!res.ok) throw new Error(`Ollama list models failed: ${res.status}`);
    const data = await res.json();
    return (data.models ?? []).map((m: { name: string }) => m.name);
  }

  async healthCheck(): Promise<boolean> {
    try {
      const res = await fetch(`${this.baseUrl}/api/tags`);
      return res.ok;
    } catch {
      return false;
    }
  }

  async *streamChat(params: StreamChatParams): AsyncGenerator<StreamChunk> {
    const body = {
      model: params.model,
      messages: this.formatMessages(params.messages, params.systemPrompt),
      stream: true,
      options: {
        temperature: params.temperature ?? 0.7,
        ...(params.maxTokens ? { num_predict: params.maxTokens } : {}),
      },
    };

    const res = await fetch(`${this.baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      yield { type: "error", message: `Ollama error: ${res.status} ${res.statusText}` };
      return;
    }

    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const chunk = JSON.parse(line);
          if (chunk.done) {
            yield {
              type: "done",
              usage: {
                inputTokens: chunk.prompt_eval_count ?? 0,
                outputTokens: chunk.eval_count ?? 0,
              },
            };
          } else if (chunk.message?.content) {
            yield { type: "text", delta: chunk.message.content };
          }
        } catch {
          // Skip malformed JSON lines
        }
      }
    }

    if (buffer.trim()) {
      try {
        const chunk = JSON.parse(buffer);
        if (chunk.done) {
          yield {
            type: "done",
            usage: {
              inputTokens: chunk.prompt_eval_count ?? 0,
              outputTokens: chunk.eval_count ?? 0,
            },
          };
        }
      } catch {
        // Ignore
      }
    }
  }

  private formatMessages(
    messages: ChatMessage[],
    systemPrompt?: string
  ): { role: string; content: string }[] {
    const formatted: { role: string; content: string }[] = [];

    if (systemPrompt) {
      formatted.push({ role: "system", content: systemPrompt });
    }

    for (const msg of messages) {
      formatted.push({ role: msg.role, content: msg.content });
    }

    return formatted;
  }
}
