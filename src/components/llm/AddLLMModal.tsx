import { useState } from "react";
import type { LLMProviderType } from "../../types/llm";
import { useLLMStore } from "../../store/llmStore";
import { getProviderDefaults } from "../../lib/llm/router";

interface Props {
  onClose: () => void;
}

const PROVIDER_OPTIONS: { type: LLMProviderType; label: string; description: string }[] = [
  { type: "ollama", label: "Ollama", description: "Local LLMs — no API key needed" },
  { type: "openai", label: "OpenAI", description: "GPT-4o, GPT-4 Turbo, GPT-3.5" },
  { type: "anthropic", label: "Anthropic", description: "Claude Sonnet, Haiku, Opus" },
  { type: "gemini", label: "Google Gemini", description: "Gemini Pro, Flash" },
  { type: "groq", label: "Groq", description: "Ultra-fast inference — Llama, Mixtral" },
  { type: "custom", label: "Custom (OpenAI-compatible)", description: "LM Studio, vLLM, or any /v1/chat/completions endpoint" },
];

export function AddLLMModal({ onClose }: Props) {
  const addProvider = useLLMStore((s) => s.addProvider);

  const [step, setStep] = useState<"select" | "configure">("select");
  const [selectedType, setSelectedType] = useState<LLMProviderType | null>(null);
  const [name, setName] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSelectType = (type: LLMProviderType) => {
    setSelectedType(type);
    const defaults = getProviderDefaults(type);
    setName(defaults.name);
    setBaseUrl(defaults.baseUrl);
    setApiKey("");
    setError("");
    setStep("configure");
  };

  const handleAdd = async () => {
    if (!selectedType) return;
    const defaults = getProviderDefaults(selectedType);

    if (defaults.needsApiKey && !apiKey.trim()) {
      setError("API key is required for this provider");
      return;
    }

    setLoading(true);
    setError("");

    try {
      await addProvider({
        type: selectedType,
        name: name.trim() || defaults.name,
        baseUrl: baseUrl.trim() || defaults.baseUrl,
        apiKey: apiKey.trim() || undefined,
      });
      onClose();
    } catch (err: unknown) {
      const e = err as Error;
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div
        className="bg-nexus-sidebar border border-nexus-border rounded-2xl w-full max-w-lg mx-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-nexus-border">
          <h3 className="text-lg font-semibold text-white">
            {step === "select" ? "Add LLM Provider" : `Configure ${name}`}
          </h3>
          <button
            onClick={onClose}
            className="text-nexus-text-muted hover:text-white transition-colors text-lg"
          >
            x
          </button>
        </div>

        {/* Content */}
        <div className="px-6 py-4">
          {step === "select" && (
            <div className="space-y-2">
              {PROVIDER_OPTIONS.map((opt) => (
                <button
                  key={opt.type}
                  onClick={() => handleSelectType(opt.type)}
                  className="w-full text-left px-4 py-3 rounded-xl border border-nexus-border
                             hover:border-nexus-accent/50 hover:bg-nexus-accent/5
                             transition-colors group"
                >
                  <p className="text-sm font-medium text-white group-hover:text-nexus-accent">
                    {opt.label}
                  </p>
                  <p className="text-xs text-nexus-text-muted mt-0.5">{opt.description}</p>
                </button>
              ))}
            </div>
          )}

          {step === "configure" && selectedType && (
            <div className="space-y-4">
              {/* Name */}
              <div>
                <label className="block text-xs font-medium text-nexus-text-muted mb-1.5">
                  Display Name
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-nexus-panel border border-nexus-border
                             text-sm text-nexus-text focus:outline-none focus:border-nexus-accent/50"
                />
              </div>

              {/* Base URL */}
              <div>
                <label className="block text-xs font-medium text-nexus-text-muted mb-1.5">
                  Base URL
                </label>
                <input
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="https://api.openai.com"
                  className="w-full px-3 py-2 rounded-lg bg-nexus-panel border border-nexus-border
                             text-xs text-nexus-text focus:outline-none focus:border-nexus-accent/50
                             font-mono"
                />
              </div>

              {/* API Key */}
              {getProviderDefaults(selectedType).needsApiKey && (
                <div>
                  <label className="block text-xs font-medium text-nexus-text-muted mb-1.5">
                    API Key
                  </label>
                  <input
                    type="password"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="sk-..."
                    className="w-full px-3 py-2 rounded-lg bg-nexus-panel border border-nexus-border
                               text-xs text-nexus-text focus:outline-none focus:border-nexus-accent/50
                               font-mono"
                  />
                </div>
              )}

              {/* Error */}
              {error && (
                <p className="text-xs text-red-400 bg-red-500/10 px-3 py-2 rounded-lg">
                  {error}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-nexus-border">
          {step === "configure" && (
            <button
              onClick={() => setStep("select")}
              className="px-4 py-2 rounded-lg text-sm text-nexus-text-muted
                         hover:text-white transition-colors"
            >
              Back
            </button>
          )}
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm text-nexus-text-muted
                       hover:text-white transition-colors"
          >
            Cancel
          </button>
          {step === "configure" && (
            <button
              onClick={handleAdd}
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-nexus-accent hover:bg-nexus-accent-hover
                         text-white text-sm font-medium transition-colors disabled:opacity-50"
            >
              {loading ? "Adding..." : "Add Provider"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
