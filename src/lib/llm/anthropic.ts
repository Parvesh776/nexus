import type { LLMAdapter, StreamChatParams, StreamChunk } from "../../types/llm";
import type { ChatMessage } from "../../types/chat";

const ANTHROPIC_API_URL = "https://api.anthropic.com";
const ANTHROPIC_VERSION = "2023-06-01";

export class AnthropicAdapter implements LLMAdapter {
  private apiKey: string;
  private baseUrl: string;

  constructor(apiKey: string, baseUrl?: string) {
    this.apiKey = apiKey;
    this.baseUrl = (baseUrl ?? ANTHROPIC_API_URL).replace(/\/+$/, "");
  }

  async listModels(): Promise<string[]> {
    // Anthropic doesn't have a public list models endpoint, return known models
    return [
      "claude-sonnet-4-20250514",
      "claude-haiku-4-20250414",
      "claude-3-5-sonnet-20241022",
      "claude-3-5-haiku-20241022",
      "claude-3-opus-20240229",
    ];
  }

  async healthCheck(): Promise<boolean> {
    try {
      // Simple check: try to hit the messages endpoint with minimal request
      const res = await fetch(`${this.baseUrl}/v1/messages`, {
        method: "POST",
        headers: this.headers(),
        body: JSON.stringify({
          model: "claude-3-5-haiku-20241022",
          max_tokens: 1,
          messages: [{ role: "user", content: "hi" }],
        }),
      });
      // 200 or 401 both mean API is reachable
      return res.status !== 0;
    } catch {
      return false;
    }
  }

  async *streamChat(params: StreamChatParams): AsyncGenerator<StreamChunk> {
    const { messages, systemPrompt } = this.formatMessages(params.messages, params.systemPrompt);

    const body: Record<string, unknown> = {
      model: params.model,
      messages,
      max_tokens: params.maxTokens ?? 4096,
      stream: true,
    };

    if (systemPrompt) {
      body.system = systemPrompt;
    }
    if (params.temperature !== undefined) {
      body.temperature = params.temperature;
    }

    const res = await fetch(`${this.baseUrl}/v1/messages`, {
      method: "POST",
      headers: {
        ...this.headers(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => res.statusText);
      yield { type: "error", message: `Anthropic error ${res.status}: ${errText}` };
      return;
    }

    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let inputTokens = 0;
    let outputTokens = 0;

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
          const event = JSON.parse(data);

          switch (event.type) {
            case "content_block_delta":
              if (event.delta?.type === "text_delta" && event.delta.text) {
                yield { type: "text", delta: event.delta.text };
              }
              break;

            case "message_start":
              if (event.message?.usage) {
                inputTokens = event.message.usage.input_tokens ?? 0;
              }
              break;

            case "message_delta":
              if (event.usage) {
                outputTokens = event.usage.output_tokens ?? 0;
              }
              break;

            case "error":
              yield { type: "error", message: event.error?.message ?? "Unknown Anthropic error" };
              break;
          }
        } catch {
          // Skip malformed lines
        }
      }
    }

    yield {
      type: "done",
      usage: { inputTokens, outputTokens },
    };
  }

  private headers(): Record<string, string> {
    return {
      "x-api-key": this.apiKey,
      "anthropic-version": ANTHROPIC_VERSION,
      "anthropic-dangerous-direct-browser-access": "true",
    };
  }

  private formatMessages(
    messages: ChatMessage[],
    systemPrompt?: string
  ): { messages: { role: string; content: string }[]; systemPrompt?: string } {
    const formatted: { role: string; content: string }[] = [];
    let extractedSystem = systemPrompt;

    for (const msg of messages) {
      if (msg.role === "system") {
        extractedSystem = (extractedSystem ? extractedSystem + "\n" : "") + msg.content;
      } else {
        formatted.push({ role: msg.role, content: msg.content });
      }
    }

    // Anthropic requires messages to start with user role
    // and alternate user/assistant
    return { messages: formatted, systemPrompt: extractedSystem };
  }
}
