import type { LLMAdapter, StreamChatParams, StreamChunk } from "../../types/llm";
import type { ChatMessage } from "../../types/chat";

/**
 * OpenAI-compatible adapter. Works with:
 * - OpenAI (api.openai.com)
 * - Groq (api.groq.com)
 * - LM Studio (localhost:1234)
 * - Any OpenAI-compatible endpoint
 */
export class OpenAIAdapter implements LLMAdapter {
  private baseUrl: string;
  private apiKey: string;

  constructor(baseUrl: string, apiKey: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.apiKey = apiKey;
  }

  async listModels(): Promise<string[]> {
    const res = await fetch(`${this.baseUrl}/v1/models`, {
      headers: this.headers(),
    });
    if (!res.ok) throw new Error(`List models failed: ${res.status}`);
    const data = await res.json();
    return (data.data ?? [])
      .map((m: { id: string }) => m.id)
      .sort((a: string, b: string) => a.localeCompare(b));
  }

  async healthCheck(): Promise<boolean> {
    try {
      const res = await fetch(`${this.baseUrl}/v1/models`, {
        headers: this.headers(),
      });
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
      temperature: params.temperature ?? 0.7,
      ...(params.maxTokens ? { max_tokens: params.maxTokens } : {}),
    };

    const res = await fetch(`${this.baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: {
        ...this.headers(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => res.statusText);
      yield { type: "error", message: `OpenAI error ${res.status}: ${errText}` };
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
        if (data === "[DONE]") continue;

        try {
          const chunk = JSON.parse(data);
          const delta = chunk.choices?.[0]?.delta;

          if (delta?.content) {
            yield { type: "text", delta: delta.content };
          }

          // Tool call streaming
          if (delta?.tool_calls) {
            for (const tc of delta.tool_calls) {
              if (tc.function?.name) {
                yield {
                  type: "tool_call",
                  id: tc.id ?? "",
                  name: tc.function.name,
                  args: tc.function.arguments ?? "",
                };
              } else if (tc.function?.arguments) {
                yield {
                  type: "tool_call_delta",
                  id: tc.id ?? "",
                  argsDelta: tc.function.arguments,
                };
              }
            }
          }

          if (chunk.usage) {
            totalInputTokens = chunk.usage.prompt_tokens ?? 0;
            totalOutputTokens = chunk.usage.completion_tokens ?? 0;
          }
        } catch {
          // Skip malformed SSE lines
        }
      }
    }

    yield {
      type: "done",
      usage: { inputTokens: totalInputTokens, outputTokens: totalOutputTokens },
    };
  }

  private headers(): Record<string, string> {
    const h: Record<string, string> = {};
    if (this.apiKey) {
      h["Authorization"] = `Bearer ${this.apiKey}`;
    }
    return h;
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
