import type { MCPTool } from "../../types/mcp";

/**
 * Convert MCP tools into OpenAI-compatible tool definitions
 * for injection into LLM API calls.
 */
export function injectTools(tools: MCPTool[]): object[] {
  return tools.map((tool) => ({
    type: "function",
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.inputSchema,
    },
  }));
}

/**
 * Find which MCP tool and server to use for a given tool name.
 */
export function resolveToolServer(
  toolName: string,
  tools: MCPTool[]
): MCPTool | null {
  return tools.find((t) => t.name === toolName) ?? null;
}
