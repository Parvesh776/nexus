import { useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useChatStore } from "../../store/chatStore";
import { useLLMStore } from "../../store/llmStore";
import { MessageList } from "./MessageList";
import { ChatInput } from "./ChatInput";
import { ModelSelector } from "../llm/ModelSelector";
import { ContextMeter } from "./ContextMeter";

export function ChatWindow() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const selectConversation = useChatStore((s) => s.selectConversation);
  const createConversation = useChatStore((s) => s.createConversation);
  const messages = useChatStore((s) => s.messages);
  const isStreaming = useChatStore((s) => s.isStreaming);
  const sendMessage = useChatStore((s) => s.sendMessage);
  const stopStreaming = useChatStore((s) => s.stopStreaming);
  const provider = useLLMStore((s) => s.activeProvider)();

  useEffect(() => {
    if (id) {
      selectConversation(id);
    }
  }, [id, selectConversation]);

  const handleSend = async (content: string) => {
    let convId = id;
    if (!convId) {
      convId = await createConversation();
      navigate(`/chat/${convId}`);
    }
    await sendMessage(content);
  };

  if (!id) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-nexus-text-muted">
        <h2 className="text-2xl font-semibold text-white mb-2">Nexus</h2>
        <p className="text-sm">Start a new chat or select a conversation</p>
        {!provider && (
          <p className="text-xs text-red-400 mt-4">
            No LLM provider connected. Make sure Ollama is running.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-4 px-4 py-2 border-b border-nexus-border bg-nexus-sidebar/50">
        <ModelSelector />
        <ContextMeter messages={messages} />
      </div>
      <MessageList messages={messages} isStreaming={isStreaming} />
      <ChatInput
        onSend={handleSend}
        isStreaming={isStreaming}
        onStop={stopStreaming}
        disabled={!provider}
      />
    </div>
  );
}
