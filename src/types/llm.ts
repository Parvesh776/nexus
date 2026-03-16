import type { ChatMessage } from "./chat";

export type LLMProviderType =
  | "ollama"
  | "openai"
  | "anthropic"
  | "gemini"
  | "groq"
  | "custom";

export interface LLMProvider {
  id: string;
  name: string;
  type: LLMProviderType;
  baseUrl?: string;
  apiKey?: string;
  models: string[];
  activeModel: string;
  supportsTools: boolean;
  supportsVision: boolean;
  contextWindow: number;
}

export interface LLMAdapter {
  listModels(): Promise<string[]>;
  healthCheck(): Promise<boolean>;
  streamChat(params: StreamChatParams): AsyncGenerator<StreamChunk>;
}

export interface StreamChatParams {
  messages: ChatMessage[];
  model: string;
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
  tools?: object[];
}

export type StreamChunk =
  | { type: "text"; delta: string }
  | { type: "tool_call"; id: string; name: string; args: string }
  | { type: "tool_call_delta"; id: string; argsDelta: string }
  | { type: "done"; usage: { inputTokens: number; outputTokens: number } }
  | { type: "error"; message: string };
