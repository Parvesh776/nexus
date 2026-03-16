import type { LLMAdapter, StreamChatParams, StreamChunk } from "../../types/llm";
import type { ChatMessage } from "../../types/chat";

const GEMINI_API_URL = "https://generativelanguage.googleapis.com";

export class GeminiAdapter implements LLMAdapter {
  private apiKey: string;
  private baseUrl: string;

  constructor(apiKey: string, baseUrl?: string) {
    this.apiKey = apiKey;
    this.baseUrl = (baseUrl ?? GEMINI_API_URL).replace(/\/+$/, "");
  }

  async listModels(): Promise<string[]> {
    try {
      const res = await fetch(
        `${this.baseUrl}/v1beta/models?key=${this.apiKey}`
      );
      if (!res.ok) throw new Error(`${res.status}`);
      const data = await res.json();
      return (data.models ?? [])
        .filter((m: { supportedGenerationMethods?: string[] }) =>
          m.supportedGenerationMethods?.includes("generateContent")
        )
        .map((m: { name: string }) => m.name.replace("models/", ""))
        .sort((a: string, b: string) => a.localeCompare(b));
    } catch {
      return [
        "gemini-2.5-flash-preview-05-20",
        "gemini-2.5-pro-preview-05-06",
        "gemini-2.0-flash",
        "gemini-1.5-pro",
        "gemini-1.5-flash",
      ];
    }
  }

  async healthCheck(): Promise<boolean> {
    try {
      const res = await fetch(
        `${this.baseUrl}/v1beta/models?key=${this.apiKey}`
      );
      return res.ok;
    } catch {
      return false;
    }
  }

  async *streamChat(params: StreamChatParams): AsyncGenerator<StreamChunk> {
    const contents = this.formatMessages(params.messages);
    const model = params.model;

    const body: Record<string, unknown> = {
      contents,
      generationConfig: {
        temperature: params.temperature ?? 0.7,
        ...(params.maxTokens ? { maxOutputTokens: params.maxTokens } : {}),
      },
    };

    if (params.systemPrompt) {
      body.systemInstruction = {
        parts: [{ text: params.systemPrompt }],
      };
    }

    const url = `${this.baseUrl}/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${this.apiKey}`;

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => res.statusText);
      yield { type: "error", message: `Gemini error ${res.status}: ${errText}` };
      return;
    }

    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let totalInputTokens = 0;
    let totalOutputTokens = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith("data: ")) continue;
        const data = trimmed.slice(6);

        try {
          const chunk = JSON.parse(data);
          const parts = chunk.candidates?.[0]?.content?.parts;

          if (parts) {
            for (const part of parts) {
              if (part.text) {
                yield { type: "text", delta: part.text };
              }
            }
          }

          if (chunk.usageMetadata) {
            totalInputTokens = chunk.usageMetadata.promptTokenCount ?? 0;
            totalOutputTokens = chunk.usageMetadata.candidatesTokenCount ?? 0;
          }
        } catch {
          // Skip malformed lines
        }
      }
    }

    yield {
      type: "done",
      usage: { inputTokens: totalInputTokens, outputTokens: totalOutputTokens },
    };
  }

  private formatMessages(
    messages: ChatMessage[]
  ): { role: string; parts: { text: string }[] }[] {
    return messages
      .filter((m) => m.role !== "system")
      .map((msg) => ({
        role: msg.role === "assistant" ? "model" : "user",
        parts: [{ text: msg.content }],
      }));
  }
}
