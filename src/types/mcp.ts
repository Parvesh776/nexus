export interface MCPServer {
  id: string;
  name: string;
  type: "local-stdio" | "remote-http";
  // stdio
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  // remote http
  url?: string;
  serverPath?: string;
  // common
  enabled: boolean;
  transport?: "sse" | "streamable-http" | null;
  lastConnectedAt?: number;
}

export interface MCPTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  serverId: string;
  serverName: string;
}

export type MCPServerStatus =
  | { state: "disconnected" }
  | { state: "connecting" }
  | { state: "connected"; tools: MCPTool[]; pid?: number }
  | { state: "error"; error: string };

export interface ToolCallLog {
  id: string;
  conversationId?: string;
  messageId?: string;
  serverId: string;
  serverName: string;
  toolName: string;
  input: Record<string, unknown>;
  output?: unknown;
  error?: string;
  durationMs: number;
  transport: "stdio" | "sse" | "streamable-http";
  createdAt: number;
}

export interface ToolProfile {
  id: string;
  name: string;
  description?: string;
  serverIds: string[];
  toolFilter?: string[];
  isDefault: boolean;
  createdAt: number;
}
