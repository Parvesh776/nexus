import { useLLMStore } from "../../store/llmStore";

export function ModelSelector() {
  const providers = useLLMStore((s) => s.providers);
  const activeProviderId = useLLMStore((s) => s.activeProviderId);
  const setActiveProvider = useLLMStore((s) => s.setActiveProvider);
  const setActiveModel = useLLMStore((s) => s.setActiveModel);

  const provider = providers.find((p) => p.id === activeProviderId);

  if (providers.length === 0) {
    return <span className="text-xs text-red-400">No LLM connected</span>;
  }

  return (
    <div className="flex items-center gap-3">
      {/* Provider selector (only show if multiple providers) */}
      {providers.length > 1 && (
        <select
          value={activeProviderId ?? ""}
          onChange={(e) => setActiveProvider(e.target.value)}
          className="bg-nexus-panel border border-nexus-border rounded-md px-2 py-1
                     text-xs text-nexus-text focus:outline-none focus:border-nexus-accent/50"
        >
          {providers.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      )}

      {/* Model selector */}
      {provider && provider.models.length > 0 && (
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-nexus-text-muted">Model:</span>
          <select
            value={provider.activeModel}
            onChange={(e) => setActiveModel(provider.id, e.target.value)}
            className="bg-nexus-panel border border-nexus-border rounded-md px-2 py-1
                       text-sm text-nexus-text focus:outline-none focus:border-nexus-accent/50
                       max-w-[200px]"
          >
            {provider.models.map((model) => (
              <option key={model} value={model}>
                {model}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
