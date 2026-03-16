import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import type { ChatMessage } from "../../types/chat";
import { CodeBlock } from "../shared/CodeBlock";
import { ToolCallCard } from "./ToolCallCard";

interface Props {
  message: ChatMessage;
  isStreaming: boolean;
  toolCallName?: string;
}

export function MessageBubble({ message, isStreaming, toolCallName }: Props) {
  const isUser = message.role === "user";

  if (message.role === "tool") {
    return <ToolCallCard message={message} toolCallName={toolCallName} />;
  }

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] rounded-xl px-4 py-3 ${
          isUser
            ? "bg-nexus-accent text-white"
            : "bg-nexus-panel text-nexus-text border border-nexus-border"
        }`}
      >
        {isUser ? (
          <p className="whitespace-pre-wrap text-sm">{message.content}</p>
        ) : (
          <div className="prose prose-invert prose-sm max-w-none">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              rehypePlugins={[rehypeHighlight]}
              components={{
                code({ className, children, ...props }) {
                  const match = /language-(\w+)/.exec(className || "");
                  const isInline = !match;
                  if (isInline) {
                    return (
                      <code className="bg-black/30 px-1 py-0.5 rounded text-xs" {...props}>
                        {children}
                      </code>
                    );
                  }
                  return (
                    <CodeBlock language={match![1]}>
                      {String(children).replace(/\n$/, "")}
                    </CodeBlock>
                  );
                },
              }}
            >
              {message.content}
            </ReactMarkdown>
            {isStreaming && (
              <span className="inline-block w-2 h-4 bg-nexus-accent animate-pulse ml-0.5" />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
