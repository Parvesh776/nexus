import { create } from "zustand";
import { v4 as uuidv4 } from "uuid";
import type { Conversation, ChatMessage } from "../types/chat";
import { createAdapter } from "../lib/llm";
import { injectTools } from "../lib/mcp/toolInjector";
import { useLLMStore } from "./llmStore";
import { useMCPStore } from "./mcpStore";
import { useKnowledgeStore } from "./knowledgeStore";
import * as queries from "../lib/db/queries";

interface ChatState {
  conversations: Conversation[];
  activeConversationId: string | null;
  messages: ChatMessage[];
  isStreaming: boolean;

  loadConversations: () => Promise<void>;
  createConversation: () => Promise<string>;
  selectConversation: (id: string) => Promise<void>;
  deleteConversation: (id: string) => Promise<void>;
  sendMessage: (content: string) => Promise<void>;
  stopStreaming: () => void;
}

let abortController: AbortController | null = null;

export const useChatStore = create<ChatState>((set, get) => ({
  conversations: [],
  activeConversationId: null,
  messages: [],
  isStreaming: false,

  loadConversations: async () => {
    const conversations = await queries.getAllConversations();
    set({ conversations });
  },

  createConversation: async () => {
    const id = uuidv4();
    const now = Date.now();
    const conv: Conversation = {
      id, title: "New Chat", createdAt: now, updatedAt: now,
      llmProviderId: null, activeModel: null,
    };
    await queries.insertConversation(conv);
    set((s) => ({
      conversations: [conv, ...s.conversations],
      activeConversationId: id, messages: [],
    }));
    return id;
  },

  selectConversation: async (id) => {
    const messages = await queries.getMessages(id);
    set({ activeConversationId: id, messages });
  },

  deleteConversation: async (id) => {
    await queries.deleteConversation(id);
    const { conversations, activeConversationId } = get();
    const updated = conversations.filter((c) => c.id !== id);
    set({
      conversations: updated,
      activeConversationId: activeConversationId === id ? null : activeConversationId,
      messages: activeConversationId === id ? [] : get().messages,
    });
  },

  sendMessage: async (content) => {
    const { activeConversationId, messages } = get();
    const provider = useLLMStore.getState().activeProvider();
    if (!activeConversationId || !provider) return;

    // User message
    const userMsg: ChatMessage = {
      id: uuidv4(), conversationId: activeConversationId,
      role: "user", content, createdAt: Date.now(),
    };
    await queries.insertMessage(userMsg);

    const assistantMsgId = uuidv4();
    const assistantMsg: ChatMessage = {
      id: assistantMsgId, conversationId: activeConversationId,
      role: "assistant", content: "", createdAt: Date.now(),
    };

    set({
      messages: [...messages, userMsg, assistantMsg],
      isStreaming: true,
    });

    const adapter = createAdapter(provider);
    abortController = new AbortController();
    let fullContent = "";

    // Get available MCP tools
    const mcpTools = useMCPStore.getState().allTools();
    const toolDefs = mcpTools.length > 0 ? injectTools(mcpTools) : undefined;

    // RAG context injection
    const knowledgeState = useKnowledgeStore.getState();
    const collectionIds = knowledgeState.collections.map((c) => c.id);
    let ragContext = "";
    if (collectionIds.length > 0) {
      try {
        ragContext = await knowledgeState.retrieveContext(content, collectionIds);
      } catch {
        // RAG failure is non-fatal
      }
    }

    try {
      const baseMessages = [...messages, userMsg];
      // Prepend RAG context as system message if any
      const allMessages: ChatMessage[] = ragContext
        ? [
            {
              id: "rag-context",
              conversationId: activeConversationId,
              role: "system",
              content: ragContext,
              createdAt: Date.now(),
            },
            ...baseMessages,
          ]
        : baseMessages;
      let continueLoop = true;

      // Agentic tool-call loop
      while (continueLoop && !abortController.signal.aborted) {
        continueLoop = false;

        const stream = adapter.streamChat({
          messages: allMessages,
          model: provider.activeModel,
          tools: toolDefs,
        });

        // Accumulate tool calls from stream
        const pendingToolCalls: Record<string, { name: string; args: string }> = {};

        for await (const chunk of stream) {
          if (abortController.signal.aborted) break;

          if (chunk.type === "text") {
            fullContent += chunk.delta;
            set((s) => {
              const updated = [...s.messages];
              updated[updated.length - 1] = {
                ...updated[updated.length - 1], content: fullContent,
              };
              return { messages: updated };
            });
          } else if (chunk.type === "tool_call") {
            pendingToolCalls[chunk.id] = { name: chunk.name, args: chunk.args };
          } else if (chunk.type === "tool_call_delta") {
            if (pendingToolCalls[chunk.id]) {
              pendingToolCalls[chunk.id].args += chunk.argsDelta;
            }
          } else if (chunk.type === "done") {
            assistantMsg.tokenCount =
              (chunk.usage.inputTokens ?? 0) + (chunk.usage.outputTokens ?? 0);
          } else if (chunk.type === "error") {
            fullContent += `\n\n**Error:** ${chunk.message}`;
            set((s) => {
              const updated = [...s.messages];
              updated[updated.length - 1] = { ...updated[updated.length - 1], content: fullContent };
              return { messages: updated };
            });
          }
        }

        // Execute tool calls if any
        if (Object.keys(pendingToolCalls).length > 0 && !abortController.signal.aborted) {
          // Save assistant message with tool_calls
          const toolCallsList = Object.entries(pendingToolCalls).map(([id, tc]) => ({
            id, name: tc.name, args: tc.args,
          }));
          assistantMsg.content = fullContent;
          assistantMsg.toolCalls = toolCallsList;
          await queries.insertMessage(assistantMsg);

          allMessages.push({ ...assistantMsg });

          for (const [tcId, tc] of Object.entries(pendingToolCalls)) {
            let toolResult = "";
            let parsedArgs: Record<string, unknown> = {};

            try {
              parsedArgs = JSON.parse(tc.args || "{}");
            } catch {
              parsedArgs = {};
            }

            // Show tool call card in UI
            const toolMsg: ChatMessage = {
              id: uuidv4(), conversationId: activeConversationId,
              role: "tool", content: "Running...",
              toolCallId: tcId, createdAt: Date.now(),
            };
            set((s) => ({ messages: [...s.messages, toolMsg] }));

            try {
              const result = await useMCPStore.getState().callTool(
                tc.name, parsedArgs,
                { conversationId: activeConversationId, messageId: assistantMsgId }
              );

              // Extract text from MCP result
              const resultContent = extractToolResult(result);
              toolResult = resultContent;

              const finalToolMsg: ChatMessage = {
                ...toolMsg, content: toolResult,
              };
              await queries.insertMessage(finalToolMsg);
              set((s) => {
                const updated = [...s.messages];
                const idx = updated.findIndex((m) => m.id === toolMsg.id);
                if (idx !== -1) updated[idx] = finalToolMsg;
                return { messages: updated };
              });
              allMessages.push(finalToolMsg);
            } catch (err: unknown) {
              toolResult = `Error: ${(err as Error).message}`;
              const errorMsg: ChatMessage = {
                ...toolMsg, content: toolResult,
              };
              await queries.insertMessage(errorMsg);
              set((s) => {
                const updated = [...s.messages];
                const idx = updated.findIndex((m) => m.id === toolMsg.id);
                if (idx !== -1) updated[idx] = errorMsg;
                return { messages: updated };
              });
              allMessages.push(errorMsg);
            }
          }

          // Reset for next LLM call with tool results
          fullContent = "";
          const nextAssistantMsg: ChatMessage = {
            id: uuidv4(), conversationId: activeConversationId,
            role: "assistant", content: "", createdAt: Date.now(),
          };
          set((s) => ({ messages: [...s.messages, nextAssistantMsg] }));
          Object.assign(assistantMsg, nextAssistantMsg);
          continueLoop = true;
        }
      }
    } catch (err: unknown) {
      const error = err as Error;
      if (error.name !== "AbortError") {
        fullContent += `\n\n**Error:** ${error.message}`;
        set((s) => {
          const updated = [...s.messages];
          updated[updated.length - 1] = {
            ...updated[updated.length - 1], content: fullContent,
          };
          return { messages: updated };
        });
      }
    } finally {
      assistantMsg.content = fullContent;
      if (!assistantMsg.toolCalls) {
        await queries.insertMessage(assistantMsg);
      } else {
        await queries.updateMessageContent(assistantMsg.id, fullContent);
      }

      // Update conversation title on first message
      if (messages.length === 0) {
        const title = content.length > 50 ? content.substring(0, 50) + "..." : content;
        await queries.updateConversation(activeConversationId, { title, updatedAt: Date.now() });
        set((s) => ({
          conversations: s.conversations.map((c) =>
            c.id === activeConversationId ? { ...c, title, updatedAt: Date.now() } : c
          ),
        }));
      } else {
        await queries.updateConversation(activeConversationId, { updatedAt: Date.now() });
      }

      set({ isStreaming: false });
      abortController = null;
    }
  },

  stopStreaming: () => {
    abortController?.abort();
    set({ isStreaming: false });
  },
}));

function extractToolResult(result: unknown): string {
  if (result === null || result === undefined) return "(no result)";
  if (typeof result === "string") return result;

  // MCP tool result format: { content: [{ type: "text", text: "..." }] }
  const r = result as Record<string, unknown>;
  if (Array.isArray(r.content)) {
    return (r.content as { type: string; text?: string }[])
      .filter((c) => c.type === "text" && c.text)
      .map((c) => c.text)
      .join("\n");
  }
  return JSON.stringify(result, null, 2);
}
