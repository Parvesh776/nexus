export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  llmProviderId: string | null;
  activeModel: string | null;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  toolCalls?: ToolCall[];
  toolCallId?: string;
  createdAt: number;
  tokenCount?: number;
}

export interface ToolCall {
  id: string;
  name: string;
  args: string;
}
