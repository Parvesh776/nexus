import { useSettingsStore } from "../../store/settingsStore";

export function SettingsPanel() {
  const settings = useSettingsStore();

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-2xl mx-auto px-6 py-6">
        <h2 className="text-xl font-bold text-white mb-6">Settings</h2>

        <div className="space-y-6">
          {/* Context & Summarization */}
          <section className="rounded-xl border border-nexus-border bg-nexus-panel p-4 space-y-4">
            <h3 className="text-sm font-semibold text-white">Context Management</h3>

            <label className="flex items-center justify-between">
              <div>
                <p className="text-sm text-nexus-text">Auto-summarize</p>
                <p className="text-xs text-nexus-text-muted">
                  Automatically summarize old messages when context is full
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.autoSummarize}
                onChange={(e) => settings.update({ autoSummarize: e.target.checked })}
                className="accent-nexus-accent w-4 h-4"
              />
            </label>

            <div>
              <label className="flex items-center justify-between mb-2">
                <span className="text-sm text-nexus-text">Context warning threshold</span>
                <span className="text-xs text-nexus-accent tabular-nums">{settings.contextWarningPct}%</span>
              </label>
              <input
                type="range"
                min={50}
                max={95}
                step={5}
                value={settings.contextWarningPct}
                onChange={(e) => settings.update({ contextWarningPct: Number(e.target.value) })}
                className="w-full accent-nexus-accent"
              />
            </div>

            <div>
              <label className="flex items-center justify-between mb-2">
                <span className="text-sm text-nexus-text">Messages to keep after summarize</span>
                <span className="text-xs text-nexus-accent tabular-nums">{settings.maxSummarizeKeep}</span>
              </label>
              <input
                type="range"
                min={2}
                max={10}
                step={1}
                value={settings.maxSummarizeKeep}
                onChange={(e) => settings.update({ maxSummarizeKeep: Number(e.target.value) })}
                className="w-full accent-nexus-accent"
              />
            </div>
          </section>

          {/* Knowledge / RAG */}
          <section className="rounded-xl border border-nexus-border bg-nexus-panel p-4 space-y-4">
            <h3 className="text-sm font-semibold text-white">Knowledge / RAG</h3>

            <div>
              <p className="text-sm text-nexus-text mb-2">Default RAG mode for new collections</p>
              <div className="flex gap-2">
                {(["simple", "vector"] as const).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => settings.update({ defaultRagMode: mode })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      settings.defaultRagMode === mode
                        ? "bg-nexus-accent text-white"
                        : "border border-nexus-border text-nexus-text-muted hover:text-white"
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
              <p className="text-xs text-nexus-text-muted mt-2">
                <b>simple</b> = fast keyword search &nbsp;|&nbsp; <b>vector</b> = semantic search (requires model download)
              </p>
            </div>
          </section>

          {/* Reset */}
          <div className="flex justify-end">
            <button
              onClick={settings.reset}
              className="px-4 py-2 rounded-lg border border-nexus-border text-sm text-nexus-text-muted hover:text-white hover:border-red-500/50 transition-colors"
            >
              Reset to defaults
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
