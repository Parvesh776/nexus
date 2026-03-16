import type { LLMProvider, LLMProviderType } from "../../types/llm";

export interface RouterRule {
  id: string;
  name: string;
  keywords: string[];
  providerId: string;
}

/**
 * Smart Model Router — routes queries to the best provider based on keywords.
 * Falls back through a chain if the primary provider fails.
 */
export function routeQuery(
  query: string,
  rules: RouterRule[],
  providers: LLMProvider[]
): LLMProvider | null {
  const lowerQuery = query.toLowerCase();

  // Check rules for keyword matches
  for (const rule of rules) {
    if (rule.keywords.some((kw) => lowerQuery.includes(kw.toLowerCase()))) {
      const provider = providers.find((p) => p.id === rule.providerId);
      if (provider) return provider;
    }
  }

  return null; // No match — use default active provider
}

/**
 * Classify what kind of query this is (for future auto-routing)
 */
export type QueryType = "simple" | "code" | "tool_heavy" | "rag_heavy" | "complex";

export function classifyQuery(query: string): QueryType {
  const lower = query.toLowerCase();

  // Code-related keywords
  const codeKeywords = ["code", "function", "debug", "error", "implement", "refactor", "class", "api", "sql", "regex"];
  if (codeKeywords.some((kw) => lower.includes(kw))) return "code";

  // Tool-heavy keywords
  const toolKeywords = ["scan", "nmap", "exploit", "pentest", "run", "execute", "terminal", "command"];
  if (toolKeywords.some((kw) => lower.includes(kw))) return "tool_heavy";

  // Short queries are simple
  if (query.split(/\s+/).length < 10) return "simple";

  return "complex";
}

/**
 * Get default provider config for a given type
 */
export function getProviderDefaults(type: LLMProviderType): {
  name: string;
  baseUrl: string;
  needsApiKey: boolean;
  defaultModels: string[];
  supportsTools: boolean;
  contextWindow: number;
} {
  switch (type) {
    case "ollama":
      return {
        name: "Ollama (Local)",
        baseUrl: "http://localhost:11434",
        needsApiKey: false,
        defaultModels: [],
        supportsTools: false,
        contextWindow: 4096,
      };
    case "openai":
      return {
        name: "OpenAI",
        baseUrl: "https://api.openai.com",
        needsApiKey: true,
        defaultModels: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo", "gpt-3.5-turbo"],
        supportsTools: true,
        contextWindow: 128000,
      };
    case "anthropic":
      return {
        name: "Anthropic (Claude)",
        baseUrl: "https://api.anthropic.com",
        needsApiKey: true,
        defaultModels: [
          "claude-sonnet-4-20250514",
          "claude-haiku-4-20250414",
          "claude-3-5-sonnet-20241022",
          "claude-3-5-haiku-20241022",
        ],
        supportsTools: true,
        contextWindow: 200000,
      };
    case "gemini":
      return {
        name: "Google Gemini",
        baseUrl: "https://generativelanguage.googleapis.com",
        needsApiKey: true,
        defaultModels: [
          "gemini-2.5-flash-preview-05-20",
          "gemini-2.0-flash",
          "gemini-1.5-pro",
          "gemini-1.5-flash",
        ],
        supportsTools: true,
        contextWindow: 1048576,
      };
    case "groq":
      return {
        name: "Groq",
        baseUrl: "https://api.groq.com/openai",
        needsApiKey: true,
        defaultModels: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "mixtral-8x7b-32768"],
        supportsTools: true,
        contextWindow: 32768,
      };
    case "custom":
      return {
        name: "Custom (OpenAI-compatible)",
        baseUrl: "http://localhost:1234",
        needsApiKey: false,
        defaultModels: [],
        supportsTools: false,
        contextWindow: 4096,
      };
  }
}
