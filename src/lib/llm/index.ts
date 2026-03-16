import type { LLMAdapter } from "../../types/llm";
import type { LLMProvider } from "../../types/llm";
import { OllamaAdapter } from "./ollama";
import { OpenAIAdapter } from "./openai";
import { AnthropicAdapter } from "./anthropic";
import { GeminiAdapter } from "./gemini";

export function createAdapter(provider: LLMProvider): LLMAdapter {
  switch (provider.type) {
    case "ollama":
      return new OllamaAdapter(provider.baseUrl);

    case "openai":
      return new OpenAIAdapter(
        provider.baseUrl ?? "https://api.openai.com",
        provider.apiKey ?? ""
      );

    case "anthropic":
      return new AnthropicAdapter(
        provider.apiKey ?? "",
        provider.baseUrl
      );

    case "gemini":
      return new GeminiAdapter(
        provider.apiKey ?? "",
        provider.baseUrl
      );

    case "groq":
      return new OpenAIAdapter(
        provider.baseUrl ?? "https://api.groq.com/openai",
        provider.apiKey ?? ""
      );

    case "custom":
      return new OpenAIAdapter(
        provider.baseUrl ?? "http://localhost:1234",
        provider.apiKey ?? ""
      );

    default:
      throw new Error(`Unsupported LLM provider type: ${provider.type}`);
  }
}
