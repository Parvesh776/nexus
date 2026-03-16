import { create } from "zustand";
import { v4 as uuidv4 } from "uuid";
import type { LLMProvider, LLMProviderType } from "../types/llm";
import { OllamaAdapter } from "../lib/llm/ollama";
import { createAdapter } from "../lib/llm";
import { getProviderDefaults } from "../lib/llm/router";
import * as queries from "../lib/db/queries";

interface LLMState {
  providers: LLMProvider[];
  activeProviderId: string | null;

  activeProvider: () => LLMProvider | null;

  loadProviders: () => Promise<void>;
  discoverOllama: () => Promise<void>;
  addProvider: (config: {
    type: LLMProviderType;
    name: string;
    baseUrl: string;
    apiKey?: string;
  }) => Promise<LLMProvider>;
  removeProvider: (id: string) => Promise<void>;
  updateProvider: (id: string, updates: Partial<LLMProvider>) => Promise<void>;
  testProvider: (provider: LLMProvider) => Promise<{ ok: boolean; error?: string; models?: string[] }>;
  refreshModels: (id: string) => Promise<void>;
  setActiveProvider: (id: string) => void;
  setActiveModel: (providerId: string, model: string) => Promise<void>;
}

export const useLLMStore = create<LLMState>((set, get) => ({
  providers: [],
  activeProviderId: null,

  activeProvider: () => {
    const { providers, activeProviderId } = get();
    return providers.find((p) => p.id === activeProviderId) ?? null;
  },

  loadProviders: async () => {
    const providers = await queries.getAllProviders();
    for (const p of providers) {
      const key = await queries.getProviderApiKey(p.id);
      if (key) p.apiKey = key;
    }
    set({
      providers,
      activeProviderId: providers.length > 0 ? providers[0].id : null,
    });
  },

  discoverOllama: async () => {
    const adapter = new OllamaAdapter();
    const isHealthy = await adapter.healthCheck();
    if (!isHealthy) return;

    const models = await adapter.listModels();
    if (models.length === 0) return;

    const existing = get().providers.find((p) => p.type === "ollama");
    const provider: LLMProvider = {
      id: existing?.id ?? "ollama-local",
      name: "Ollama (Local)",
      type: "ollama",
      baseUrl: "http://localhost:11434",
      models,
      activeModel: existing?.activeModel ?? models[0],
      supportsTools: false,
      supportsVision: false,
      contextWindow: 4096,
    };

    await queries.upsertProvider(provider);
    await get().loadProviders();
    if (!get().activeProviderId) {
      set({ activeProviderId: provider.id });
    }
  },

  addProvider: async (config) => {
    const defaults = getProviderDefaults(config.type);
    const provider: LLMProvider = {
      id: uuidv4(),
      name: config.name || defaults.name,
      type: config.type,
      baseUrl: config.baseUrl || defaults.baseUrl,
      apiKey: config.apiKey,
      models: defaults.defaultModels,
      activeModel: defaults.defaultModels[0] ?? "",
      supportsTools: defaults.supportsTools,
      supportsVision: false,
      contextWindow: defaults.contextWindow,
    };

    // Try to fetch real models
    try {
      const adapter = createAdapter(provider);
      const models = await adapter.listModels();
      if (models.length > 0) {
        provider.models = models;
        provider.activeModel = models[0];
      }
    } catch {
      // Use default models
    }

    await queries.upsertProvider(provider);
    if (config.apiKey) {
      await queries.setProviderApiKey(provider.id, config.apiKey);
    }

    set((state) => ({
      providers: [...state.providers, provider],
      activeProviderId: state.activeProviderId ?? provider.id,
    }));

    return provider;
  },

  removeProvider: async (id) => {
    await queries.deleteProvider(id);
    const { providers, activeProviderId } = get();
    const updated = providers.filter((p) => p.id !== id);
    set({
      providers: updated,
      activeProviderId: activeProviderId === id
        ? (updated.length > 0 ? updated[0].id : null)
        : activeProviderId,
    });
  },

  updateProvider: async (id, updates) => {
    set((state) => ({
      providers: state.providers.map((p) =>
        p.id === id ? { ...p, ...updates } : p
      ),
    }));
    const provider = get().providers.find((p) => p.id === id);
    if (provider) {
      await queries.upsertProvider(provider);
      if (updates.apiKey !== undefined) {
        await queries.setProviderApiKey(id, updates.apiKey ?? "");
      }
    }
  },

  testProvider: async (provider) => {
    try {
      const adapter = createAdapter(provider);
      const healthy = await adapter.healthCheck();
      if (!healthy) {
        return { ok: false, error: "Connection failed — check URL and API key" };
      }
      const models = await adapter.listModels();
      return { ok: true, models };
    } catch (err: unknown) {
      const error = err as Error;
      return { ok: false, error: error.message };
    }
  },

  refreshModels: async (id) => {
    const provider = get().providers.find((p) => p.id === id);
    if (!provider) return;

    try {
      const adapter = createAdapter(provider);
      const models = await adapter.listModels();
      if (models.length > 0) {
        const activeModel = models.includes(provider.activeModel)
          ? provider.activeModel
          : models[0];
        await get().updateProvider(id, { models, activeModel });
      }
    } catch {
      // Keep existing models
    }
  },

  setActiveProvider: (id) => {
    set({ activeProviderId: id });
  },

  setActiveModel: async (providerId, model) => {
    set((state) => ({
      providers: state.providers.map((p) =>
        p.id === providerId ? { ...p, activeModel: model } : p
      ),
    }));
    const provider = get().providers.find((p) => p.id === providerId);
    if (provider) {
      await queries.upsertProvider(provider);
    }
  },
}));
