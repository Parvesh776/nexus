import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { MCPTool } from "../../types/mcp";

let _nextId = 1;
const nextId = () => _nextId++;

interface JsonRpcRequest {
  jsonrpc: "2.0";
  id?: number;
  method: string;
  params?: unknown;
}

interface JsonRpcResponse {
  jsonrpc: "2.0";
  id?: number;
  result?: unknown;
  error?: { code: number; message: string };
}

type PendingResolver = {
  resolve: (v: unknown) => void;
  reject: (e: Error) => void;
};

export class MCPStdioClient {
  private serverId: string;
  private pending = new Map<number, PendingResolver>();
  private unlistenStdout?: UnlistenFn;
  private unlistenExit?: UnlistenFn;
  private connected = false;
  private tools: MCPTool[] = [];

  constructor(serverId: string) {
    this.serverId = serverId;
  }

  async connect(
    command: string,
    args: string[],
    env?: Record<string, string>
  ): Promise<MCPTool[]> {
    // Listen for stdout lines before spawning
    this.unlistenStdout = await listen<string>(
      `mcp-stdout:${this.serverId}`,
      (event) => this._handleLine(event.payload)
    );

    this.unlistenExit = await listen(
      `mcp-exit:${this.serverId}`,
      () => {
        this.connected = false;
        this.pending.forEach((r) =>
          r.reject(new Error("MCP process exited unexpectedly"))
        );
        this.pending.clear();
      }
    );

    // Spawn process
    await invoke("mcp_spawn", {
      id: this.serverId,
      command,
      args,
      env: env ?? {},
    });

    // MCP handshake
    await this._send("initialize", {
      protocolVersion: "2024-11-05",
      capabilities: { tools: {} },
      clientInfo: { name: "nexus", version: "0.1.0" },
    });

    // Initialized notification (no response expected)
    await this._notify("notifications/initialized", {});

    // Fetch tools
    const listResult = await this._send("tools/list", {}) as { tools?: unknown[] };
    const rawTools: unknown[] = listResult?.tools ?? [];

    this.tools = rawTools.map((t) => {
      const tool = t as Record<string, unknown>;
      return {
        name: tool.name as string,
        description: (tool.description as string) ?? "",
        inputSchema: (tool.inputSchema as Record<string, unknown>) ?? {},
        serverId: this.serverId,
        serverName: this.serverId,
      };
    });

    this.connected = true;
    return this.tools;
  }

  async callTool(
    name: string,
    args: Record<string, unknown>
  ): Promise<unknown> {
    const result = await this._send("tools/call", { name, arguments: args });
    return result;
  }

  async disconnect(): Promise<void> {
    this.connected = false;
    this.unlistenStdout?.();
    this.unlistenExit?.();
    this.pending.forEach((r) =>
      r.reject(new Error("MCP client disconnected"))
    );
    this.pending.clear();
    try {
      await invoke("mcp_kill", { id: this.serverId });
    } catch {
      // ignore
    }
  }

  isConnected(): boolean {
    return this.connected;
  }

  getTools(): MCPTool[] {
    return this.tools;
  }

  private async _send(method: string, params: unknown): Promise<unknown> {
    const id = nextId();
    const req: JsonRpcRequest = { jsonrpc: "2.0", id, method, params };
    const json = JSON.stringify(req);

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(
        () => {
          this.pending.delete(id);
          reject(new Error(`MCP timeout waiting for '${method}' response`));
        },
        15000
      );

      this.pending.set(id, {
        resolve: (v) => { clearTimeout(timeout); resolve(v); },
        reject: (e) => { clearTimeout(timeout); reject(e); },
      });

      invoke("mcp_write", { id: this.serverId, data: json }).catch((e) => {
        this.pending.delete(id);
        clearTimeout(timeout);
        reject(new Error(`Write failed: ${e}`));
      });
    });
  }

  private async _notify(method: string, params: unknown): Promise<void> {
    const req: JsonRpcRequest = { jsonrpc: "2.0", method, params };
    await invoke("mcp_write", {
      id: this.serverId,
      data: JSON.stringify(req),
    }).catch(() => {});
  }

  private _handleLine(line: string): void {
    const trimmed = line.trim();
    if (!trimmed) return;

    let msg: JsonRpcResponse;
    try {
      msg = JSON.parse(trimmed);
    } catch {
      return;
    }

    if (msg.id === undefined) return; // notification

    const pending = this.pending.get(msg.id as number);
    if (!pending) return;

    this.pending.delete(msg.id as number);

    if (msg.error) {
      pending.reject(new Error(`MCP error: ${msg.error.message}`));
    } else {
      pending.resolve(msg.result);
    }
  }
}
