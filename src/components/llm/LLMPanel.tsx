import { useState } from "react";
import { useLLMStore } from "../../store/llmStore";
import { LLMCard } from "./LLMCard";
import { AddLLMModal } from "./AddLLMModal";

export function LLMPanel() {
  const providers = useLLMStore((s) => s.providers);
  const [showAddModal, setShowAddModal] = useState(false);

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-4xl mx-auto px-6 py-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl font-bold text-white">LLM Providers</h2>
            <p className="text-sm text-nexus-text-muted mt-1">
              Manage your AI model providers. Add API keys to use cloud models or connect to local instances.
            </p>
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2 rounded-lg bg-nexus-accent hover:bg-nexus-accent-hover
                       text-white text-sm font-medium transition-colors"
          >
            + Add Provider
          </button>
        </div>

        {/* Provider list */}
        <div className="space-y-3">
          {providers.map((provider) => (
            <LLMCard key={provider.id} provider={provider} />
          ))}

          {providers.length === 0 && (
            <div className="text-center py-12 text-nexus-text-muted">
              <p className="text-lg mb-2">No providers configured</p>
              <p className="text-sm">
                Click "+ Add Provider" to connect to Ollama, OpenAI, Claude, Gemini, or Groq.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <AddLLMModal onClose={() => setShowAddModal(false)} />
      )}
    </div>
  );
}
