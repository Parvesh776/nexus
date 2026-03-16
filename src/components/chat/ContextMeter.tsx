import { useMemo } from "react";
import type { ChatMessage } from "../../types/chat";
import { useLLMStore } from "../../store/llmStore";

interface Props {
  messages: ChatMessage[];
}

// Rough token estimate: 4 chars per token
const charsToTokens = (s: string) => Math.ceil(s.length / 4);

const CONTEXT_WINDOWS: Record<string, number> = {
  ollama: 8192,
  openai: 128000,
  anthropic: 200000,
  gemini: 1000000,
  groq: 32768,
  custom: 8192,
};

export function ContextMeter({ messages }: Props) {
  const provider = useLLMStore((s) => s.activeProvider)();

  const { used, total, pct } = useMemo(() => {
    const used = messages.reduce((sum, m) => sum + charsToTokens(m.content), 0);
    const total = provider ? (CONTEXT_WINDOWS[provider.type] ?? 8192) : 8192;
    const pct = Math.min(100, Math.round((used / total) * 100));
    return { used, total, pct };
  }, [messages, provider]);

  const color =
    pct >= 90 ? "bg-red-500" :
    pct >= 75 ? "bg-yellow-500" :
    "bg-nexus-accent";

  const label =
    pct >= 90 ? "text-red-400" :
    pct >= 75 ? "text-yellow-400" :
    "text-nexus-text-muted";

  return (
    <div className="flex items-center gap-2 min-w-[120px]">
      <div className="flex-1 h-1.5 bg-nexus-border rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${color}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className={`text-[10px] tabular-nums shrink-0 ${label}`}>
        {used.toLocaleString()}/{(total / 1000).toFixed(0)}k
      </span>
    </div>
  );
}
