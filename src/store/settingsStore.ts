import { create } from "zustand";
import { persist } from "zustand/middleware";

interface Settings {
  autoSummarize: boolean;
  contextWarningPct: number;    // 0-100, default 80
  defaultRagMode: "simple" | "vector";
  maxSummarizeKeep: number;     // messages to keep after summarize
  theme: "dark";                // only dark for now
}

interface SettingsState extends Settings {
  update: (patch: Partial<Settings>) => void;
  reset: () => void;
}

const DEFAULTS: Settings = {
  autoSummarize: false,
  contextWarningPct: 80,
  defaultRagMode: "simple",
  maxSummarizeKeep: 4,
  theme: "dark",
};

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      update: (patch) => set((s) => ({ ...s, ...patch })),
      reset: () => set(DEFAULTS),
    }),
    { name: "nexus-settings" }
  )
);
