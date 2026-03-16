import { create } from "zustand";
import { v4 as uuidv4 } from "uuid";
import type { MCPServer, MCPServerStatus, MCPTool, ToolCallLog, ToolProfile } from "../types/mcp";
import { MCPStdioClient } from "../lib/mcp/client";
import { MCPHttpClient } from "../lib/mcp/remoteClient";
import * as queries from "../lib/db/queries";

type AnyMCPClient = MCPStdioClient | MCPHttpClient;

interface MCPState {
  servers: MCPServer[];
  statuses: Record<string, MCPServerStatus>;
  toolLogs: ToolCallLog[];
  toolProfiles: ToolProfile[];
  activeProfileId: string | null;

  allTools: () => MCPTool[];

  loadServers: () => Promise<void>;
  addServer: (server: Omit<MCPServer, "id">) => Promise<MCPServer>;
  removeServer: (id: string) => Promise<void>;
  updateServer: (id: string, updates: Partial<MCPServer>) => Promise<void>;
  connectServer: (id: string) => Promise<void>;
  disconnectServer: (id: string) => Promise<void>;
  connectAll: () => Promise<void>;
  callTool: (
    toolName: string,
    args: Record<string, unknown>,
    meta?: { conversationId?: string; messageId?: string }
  ) => Promise<unknown>;
  loadToolLogs: (conversationId?: string) => Promise<void>;

  loadToolProfiles: () => Promise<void>;
  addToolProfile: (name: string, description: string, serverIds: string[]) => Promise<ToolProfile>;
  deleteToolProfile: (id: string) => Promise<void>;
  setActiveProfile: (id: string | null) => void;
}

// In-memory client registry (both stdio and http clients)
const clients = new Map<string, AnyMCPClient>();

export const useMCPStore = create<MCPState>((set, get) => ({
  servers: [],
  statuses: {},
  toolLogs: [],
  toolProfiles: [],
  activeProfileId: null,

  allTools: () => {
    const { servers, statuses, toolProfiles, activeProfileId } = get();
    // If a profile is active, filter by its serverIds
    const activeProfile = activeProfileId ? toolProfiles.find((p) => p.id === activeProfileId) : null;
    const allowedServerIds = activeProfile ? new Set(activeProfile.serverIds) : null;

    return servers
      .filter((s) => s.enabled && (!allowedServerIds || allowedServerIds.has(s.id)))
      .flatMap((s) => {
        const status = statuses[s.id];
        if (status?.state === "connected") {
          let tools = status.tools.map((t) => ({ ...t, serverName: s.name }));
          // Further filter by toolFilter if profile specifies it
          if (activeProfile?.toolFilter) {
            const allowed = new Set(activeProfile.toolFilter);
            tools = tools.filter((t) => allowed.has(t.name));
          }
          return tools;
        }
        return [];
      });
  },

  loadServers: async () => {
    const servers = await queries.getAllMcpServers();
    set({ servers });
  },

  addServer: async (serverData) => {
    const server: MCPServer = { id: uuidv4(), ...serverData };
    await queries.insertMcpServer(server);
    set((state) => ({ servers: [...state.servers, server] }));
    return server;
  },

  removeServer: async (id) => {
    await get().disconnectServer(id);
    await queries.deleteMcpServer(id);
    set((state) => ({
      servers: state.servers.filter((s) => s.id !== id),
      statuses: Object.fromEntries(
        Object.entries(state.statuses).filter(([k]) => k !== id)
      ),
    }));
  },

  updateServer: async (id, updates) => {
    await queries.updateMcpServer(id, updates);
    set((state) => ({
      servers: state.servers.map((s) => (s.id === id ? { ...s, ...updates } : s)),
    }));
  },

  connectServer: async (id) => {
    const { servers } = get();
    const server = servers.find((s) => s.id === id);
    if (!server) return;

    set((state) => ({
      statuses: { ...state.statuses, [id]: { state: "connecting" } },
    }));

    // Disconnect existing client
    const existing = clients.get(id);
    if (existing) {
      await existing.disconnect().catch(() => {});
      clients.delete(id);
    }

    try {
      let tools: MCPTool[];

      if (server.type === "local-stdio") {
        const client = new MCPStdioClient(id);
        tools = await client.connect(server.command!, server.args ?? [], server.env);
        tools.forEach((t) => (t.serverName = server.name));
        clients.set(id, client);
      } else {
        // remote-http: connect to NexusBridge
        const bridgeUrl = server.url!;
        const serverId = server.serverPath ?? id;
        const client = new MCPHttpClient(bridgeUrl, serverId, server.name);
        tools = await client.connect();
        clients.set(id, client);
      }

      await queries.updateMcpServerConnected(id);
      set((state) => ({
        servers: state.servers.map((s) =>
          s.id === id ? { ...s, lastConnectedAt: Date.now() } : s
        ),
        statuses: { ...state.statuses, [id]: { state: "connected", tools } },
      }));
    } catch (err: unknown) {
      set((state) => ({
        statuses: {
          ...state.statuses,
          [id]: { state: "error", error: (err as Error).message },
        },
      }));
    }
  },

  disconnectServer: async (id) => {
    const client = clients.get(id);
    if (client) {
      await client.disconnect().catch(() => {});
      clients.delete(id);
    }
    set((state) => ({
      statuses: { ...state.statuses, [id]: { state: "disconnected" } },
    }));
  },

  connectAll: async () => {
    const { servers, connectServer } = get();
    await Promise.allSettled(
      servers.filter((s) => s.enabled).map((s) => connectServer(s.id))
    );
  },

  callTool: async (toolName, args, meta) => {
    const { statuses, servers } = get();
    const startMs = Date.now();

    // Find which server has this tool
    let targetServerId: string | null = null;
    for (const server of servers) {
      const status = statuses[server.id];
      if (status?.state === "connected" && status.tools.some((t) => t.name === toolName)) {
        targetServerId = server.id;
        break;
      }
    }

    if (!targetServerId) {
      throw new Error(`Tool '${toolName}' not found in any connected MCP server`);
    }

    const client = clients.get(targetServerId);
    if (!client) {
      throw new Error(`MCP client for server '${targetServerId}' not available`);
    }

    const server = servers.find((s) => s.id === targetServerId)!;
    const transport: ToolCallLog["transport"] =
      server.type === "remote-http" ? "streamable-http" : "stdio";

    let output: unknown;
    let error: string | undefined;

    try {
      output = await client.callTool(toolName, args);
    } catch (err: unknown) {
      error = (err as Error).message;
    }

    const log: ToolCallLog = {
      id: uuidv4(),
      conversationId: meta?.conversationId,
      messageId: meta?.messageId,
      serverId: targetServerId,
      serverName: server.name,
      toolName,
      input: args,
      output,
      error,
      durationMs: Date.now() - startMs,
      transport,
      createdAt: Date.now(),
    };

    await queries.insertToolCallLog(log);
    set((state) => ({
      toolLogs: [log, ...state.toolLogs].slice(0, 500),
    }));

    if (error) throw new Error(error);
    return output;
  },

  loadToolLogs: async (conversationId) => {
    const logs = await queries.getToolCallLogs(conversationId);
    set({ toolLogs: logs });
  },

  loadToolProfiles: async () => {
    const profiles = await queries.getAllToolProfiles();
    const defaultProfile = profiles.find((p) => p.isDefault);
    set({ toolProfiles: profiles, activeProfileId: defaultProfile?.id ?? null });
  },

  addToolProfile: async (name, description, serverIds) => {
    const profile: ToolProfile = {
      id: uuidv4(), name, description, serverIds,
      isDefault: false, createdAt: Date.now(),
    };
    await queries.insertToolProfile(profile);
    set((s) => ({ toolProfiles: [profile, ...s.toolProfiles] }));
    return profile;
  },

  deleteToolProfile: async (id) => {
    await queries.deleteToolProfile(id);
    set((s) => ({
      toolProfiles: s.toolProfiles.filter((p) => p.id !== id),
      activeProfileId: s.activeProfileId === id ? null : s.activeProfileId,
    }));
  },

  setActiveProfile: (id) => {
    set({ activeProfileId: id });
  },
}));
