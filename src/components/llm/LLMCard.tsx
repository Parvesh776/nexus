import { useState } from "react";
import type { LLMProvider } from "../../types/llm";
import { useLLMStore } from "../../store/llmStore";

interface Props {
  provider: LLMProvider;
}

export function LLMCard({ provider }: Props) {
  const activeProviderId = useLLMStore((s) => s.activeProviderId);
  const setActiveProvider = useLLMStore((s) => s.setActiveProvider);
  const removeProvider = useLLMStore((s) => s.removeProvider);
  const refreshModels = useLLMStore((s) => s.refreshModels);
  const testProvider = useLLMStore((s) => s.testProvider);

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; error?: string } | null>(null);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);

  const isActive = provider.id === activeProviderId;

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const result = await testProvider(provider);
    setTestResult(result);
    setTesting(false);

    if (result.ok && result.models && result.models.length > 0) {
      await refreshModels(provider.id);
    }
  };

  const handleDelete = async () => {
    await removeProvider(provider.id);
    setShowConfirmDelete(false);
  };

  const providerTypeLabel: Record<string, string> = {
    ollama: "Ollama (Local)",
    openai: "OpenAI",
    anthropic: "Anthropic",
    gemini: "Google Gemini",
    groq: "Groq",
    custom: "Custom",
  };

  const providerColor: Record<string, string> = {
    ollama: "bg-blue-500",
    openai: "bg-green-500",
    anthropic: "bg-orange-500",
    gemini: "bg-purple-500",
    groq: "bg-yellow-500",
    custom: "bg-gray-500",
  };

  return (
    <div
      className={`rounded-xl border p-4 transition-colors ${
        isActive
          ? "border-nexus-accent bg-nexus-accent/5"
          : "border-nexus-border bg-nexus-panel"
      }`}
    >
      {/* Top row */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className={`w-3 h-3 rounded-full ${providerColor[provider.type] ?? "bg-gray-500"}`} />
          <div>
            <h3 className="text-sm font-semibold text-white">{provider.name}</h3>
            <p className="text-xs text-nexus-text-muted">
              {providerTypeLabel[provider.type] ?? provider.type} — {provider.models.length} model{provider.models.length !== 1 ? "s" : ""}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!isActive && (
            <button
              onClick={() => setActiveProvider(provider.id)}
              className="px-3 py-1.5 rounded-lg bg-nexus-accent/10 text-nexus-accent
                         hover:bg-nexus-accent/20 text-xs font-medium transition-colors"
            >
              Set Active
            </button>
          )}
          {isActive && (
            <span className="px-3 py-1.5 rounded-lg bg-nexus-accent/20 text-nexus-accent text-xs font-medium">
              Active
            </span>
          )}
        </div>
      </div>

      {/* Details row */}
      <div className="text-xs text-nexus-text-muted space-y-1 mb-3">
        {provider.baseUrl && (
          <p>
            <span className="text-nexus-text/60">URL:</span> {provider.baseUrl}
          </p>
        )}
        <p>
          <span className="text-nexus-text/60">Active model:</span>{" "}
          <span className="text-white">{provider.activeModel || "none"}</span>
        </p>
        <p>
          <span className="text-nexus-text/60">Context:</span> {provider.contextWindow.toLocaleString()} tokens
          {provider.supportsTools && " — Tools supported"}
        </p>
      </div>

      {/* Test result */}
      {testResult && (
        <div
          className={`text-xs px-3 py-2 rounded-lg mb-3 ${
            testResult.ok
              ? "bg-green-500/10 text-green-400"
              : "bg-red-500/10 text-red-400"
          }`}
        >
          {testResult.ok ? "Connection successful!" : `Error: ${testResult.error}`}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2">
        <button
          onClick={handleTest}
          disabled={testing}
          className="px-3 py-1.5 rounded-lg border border-nexus-border text-xs
                     text-nexus-text-muted hover:text-white hover:border-nexus-text-muted
                     transition-colors disabled:opacity-50"
        >
          {testing ? "Testing..." : "Test Connection"}
        </button>
        <button
          onClick={() => refreshModels(provider.id)}
          className="px-3 py-1.5 rounded-lg border border-nexus-border text-xs
                     text-nexus-text-muted hover:text-white hover:border-nexus-text-muted
                     transition-colors"
        >
          Refresh Models
        </button>

        {showConfirmDelete ? (
          <div className="flex items-center gap-2 ml-auto">
            <span className="text-xs text-red-400">Delete?</span>
            <button
              onClick={handleDelete}
              className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs hover:bg-red-700 transition-colors"
            >
              Yes
            </button>
            <button
              onClick={() => setShowConfirmDelete(false)}
              className="px-3 py-1.5 rounded-lg border border-nexus-border text-xs text-nexus-text-muted
                         hover:text-white transition-colors"
            >
              No
            </button>
          </div>
        ) : (
          <button
            onClick={() => setShowConfirmDelete(true)}
            className="px-3 py-1.5 rounded-lg border border-nexus-border text-xs ml-auto
                       text-nexus-text-muted hover:text-red-400 hover:border-red-400/30
                       transition-colors"
          >
            Delete
          </button>
        )}
      </div>
    </div>
  );
}
