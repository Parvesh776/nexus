/**
 * MCPHttpClient — connects to a NexusBridge HTTP gateway.
 *
 * NexusBridge REST API:
 *   GET  /health              → bridge health + servers list
 *   GET  /servers             → [{id, name, running, tools, endpoint_call}]
 *   POST /call/{server_id}    → { tool, args } → { result | error }
 */

import type { MCPTool } from "../../types/mcp";

export interface BridgeServerInfo {
  id: string;
  name: string;
  running: boolean;
  tools: Array<{
    name: string;
    description: string;
    inputSchema: Record<string, unknown>;
  }>;
}

export interface BridgeHealth {
  status: string;
  version: string;
  uptime_seconds: number;
  servers: Array<{
    id: string;
    name: string;
    running: boolean;
    restarts: number;
    last_error: string | null;
  }>;
}

export class MCPHttpClient {
  private baseUrl: string;
  private serverId: string;
  private tools: MCPTool[] = [];
  private _connected = false;

  /**
   * @param bridgeUrl  Base URL of the NexusBridge daemon, e.g. "http://192.168.56.101:7474"
   * @param serverId   Server ID on the bridge, e.g. "nmap"
   * @param serverName Human-readable name for tool metadata
   */
  constructor(
    bridgeUrl: string,
    serverId: string,
    private serverName: string
  ) {
    this.baseUrl = bridgeUrl.replace(/\/$/, "");
    this.serverId = serverId;
  }

  /** Fetch bridge health — use to test if bridge is reachable. */
  static async checkHealth(bridgeUrl: string): Promise<BridgeHealth> {
    const url = bridgeUrl.replace(/\/$/, "") + "/health";
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(`Bridge returned ${res.status}`);
    return res.json();
  }

  /** Fetch all servers from bridge — use for VM discovery. */
  static async listServers(bridgeUrl: string): Promise<BridgeServerInfo[]> {
    const url = bridgeUrl.replace(/\/$/, "") + "/servers";
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(`Bridge returned ${res.status}`);
    return res.json();
  }

  async connect(): Promise<MCPTool[]> {
    // Validate server exists and is running
    const servers = await MCPHttpClient.listServers(this.baseUrl);
    const serverInfo = servers.find((s) => s.id === this.serverId);

    if (!serverInfo) {
      throw new Error(
        `Server '${this.serverId}' not found on bridge. Available: ${servers.map((s) => s.id).join(", ")}`
      );
    }
    if (!serverInfo.running) {
      throw new Error(`Server '${this.serverId}' is not running on the bridge`);
    }

    this.tools = serverInfo.tools.map((t) => ({
      name: t.name,
      description: t.description ?? "",
      inputSchema: t.inputSchema ?? {},
      serverId: this.serverId,
      serverName: this.serverName,
    }));

    this._connected = true;
    return this.tools;
  }

  async callTool(
    name: string,
    args: Record<string, unknown>
  ): Promise<unknown> {
    const res = await fetch(`${this.baseUrl}/call/${this.serverId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tool: name, args }),
      signal: AbortSignal.timeout(30000),
    });

    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.detail ?? `Bridge error ${res.status}`);
    }
    return json.result;
  }

  /** Re-fetch tool list from bridge (in case server restarted). */
  async refreshTools(): Promise<MCPTool[]> {
    const servers = await MCPHttpClient.listServers(this.baseUrl);
    const serverInfo = servers.find((s) => s.id === this.serverId);
    if (serverInfo) {
      this.tools = serverInfo.tools.map((t) => ({
        name: t.name,
        description: t.description ?? "",
        inputSchema: t.inputSchema ?? {},
        serverId: this.serverId,
        serverName: this.serverName,
      }));
    }
    return this.tools;
  }

  async disconnect(): Promise<void> {
    this._connected = false;
    this.tools = [];
  }

  isConnected(): boolean {
    return this._connected;
  }

  getTools(): MCPTool[] {
    return this.tools;
  }
}
