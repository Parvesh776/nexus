import { useEffect, useRef } from "react";
import type { ChatMessage } from "../../types/chat";
import { MessageBubble } from "./MessageBubble";

interface Props {
  messages: ChatMessage[];
  isStreaming: boolean;
}

export function MessageList({ messages, isStreaming }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isStreaming]);

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-nexus-text-muted text-sm">
        Send a message to start the conversation.
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6">
      <div className="max-w-3xl mx-auto space-y-4">
        {messages.map((msg, i) => {
          // For tool result messages, find the matching tool call name from prior assistant message
          let toolCallName: string | undefined;
          if (msg.role === "tool" && msg.toolCallId) {
            for (let j = i - 1; j >= 0; j--) {
              const tc = messages[j].toolCalls?.find((c) => c.id === msg.toolCallId);
              if (tc) { toolCallName = tc.name; break; }
            }
          }
          return (
            <MessageBubble
              key={msg.id}
              message={msg}
              isStreaming={isStreaming && i === messages.length - 1}
              toolCallName={toolCallName}
            />
          );
        })}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
