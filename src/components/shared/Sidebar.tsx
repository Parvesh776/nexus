import { useNavigate, useParams, useLocation } from "react-router-dom";
import { useChatStore } from "../../store/chatStore";
import { useLLMStore } from "../../store/llmStore";
import { useMCPStore } from "../../store/mcpStore";
import { useKnowledgeStore } from "../../store/knowledgeStore";

type NavTab = "chat" | "llm" | "mcp" | "knowledge";

export function Sidebar() {
  const conversations = useChatStore((s) => s.conversations);
  const createConversation = useChatStore((s) => s.createConversation);
  const deleteConversation = useChatStore((s) => s.deleteConversation);
  const activeProvider = useLLMStore((s) => s.activeProvider);
  const providers = useLLMStore((s) => s.providers);
  const mcpServers = useMCPStore((s) => s.servers);
  const mcpStatuses = useMCPStore((s) => s.statuses);
  const allTools = useMCPStore((s) => s.allTools);
  const collections = useKnowledgeStore((s) => s.collections);
  const navigate = useNavigate();
  const { id: activeId } = useParams();
  const location = useLocation();

  const currentTab: NavTab = location.pathname.startsWith("/llm") ? "llm"
    : location.pathname.startsWith("/mcp") ? "mcp"
    : location.pathname.startsWith("/knowledge") ? "knowledge"
    : "chat";

  const connectedCount = mcpServers.filter(
    (s) => mcpStatuses[s.id]?.state === "connected"
  ).length;
  const toolCount = allTools().length;

  const handleNewChat = async () => {
    const id = await createConversation();
    navigate(`/chat/${id}`);
  };

  const handleSelect = (id: string) => navigate(`/chat/${id}`);

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    await deleteConversation(id);
    navigate("/chat");
  };

  const provider = activeProvider();

  const tabs: { id: NavTab; label: string; badge?: string }[] = [
    { id: "chat", label: "Chat" },
    { id: "llm", label: "LLM", badge: providers.length > 0 ? String(providers.length) : undefined },
    { id: "mcp", label: "MCP", badge: toolCount > 0 ? String(toolCount) : connectedCount > 0 ? String(connectedCount) : undefined },
    { id: "knowledge", label: "KB", badge: collections.length > 0 ? String(collections.length) : undefined },
  ];

  return (
    <aside className="w-64 flex-shrink-0 bg-nexus-sidebar border-r border-nexus-border flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-nexus-border">
        <h1 className="text-lg font-bold text-white tracking-tight">Nexus</h1>
        {provider && (
          <p className="text-xs text-nexus-text-muted mt-1 truncate">
            {provider.name} / {provider.activeModel}
          </p>
        )}
      </div>

      {/* Nav tabs */}
      <div className="flex border-b border-nexus-border">
        {tabs.map((tab) => (
          <button key={tab.id}
            onClick={() => navigate(`/${tab.id}`)}
            className={`flex-1 px-2 py-2.5 text-xs font-medium transition-colors relative ${
              currentTab === tab.id
                ? "text-nexus-accent border-b-2 border-nexus-accent"
                : "text-nexus-text-muted hover:text-white"
            }`}
          >
            {tab.label}
            {tab.badge && (
              <span className="ml-1 text-[10px] bg-nexus-panel px-1 py-0.5 rounded-full">
                {tab.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Chat tab */}
      {currentTab === "chat" && (
        <>
          <div className="p-3">
            <button onClick={handleNewChat}
              className="w-full px-3 py-2 rounded-lg bg-nexus-accent hover:bg-nexus-accent-hover
                         text-white text-sm font-medium transition-colors">
              + New Chat
            </button>
          </div>
          <nav className="flex-1 overflow-y-auto px-2 pb-2">
            {conversations.map((conv) => (
              <div key={conv.id} onClick={() => handleSelect(conv.id)}
                className={`group flex items-center justify-between px-3 py-2 mb-0.5 rounded-lg
                            cursor-pointer text-sm transition-colors
                            ${conv.id === activeId
                              ? "bg-nexus-panel text-white"
                              : "text-nexus-text-muted hover:bg-nexus-panel/50 hover:text-white"}`}>
                <span className="truncate flex-1">{conv.title}</span>
                <button onClick={(e) => handleDelete(e, conv.id)}
                  className="opacity-0 group-hover:opacity-100 ml-2 text-nexus-text-muted
                             hover:text-red-400 transition-opacity">×</button>
              </div>
            ))}
            {conversations.length === 0 && (
              <p className="text-nexus-text-muted text-xs text-center mt-8 px-4">
                No conversations yet. Click "+ New Chat" to start.
              </p>
            )}
          </nav>
        </>
      )}

      {/* LLM tab */}
      {currentTab === "llm" && (
        <div className="flex-1 overflow-y-auto px-2 py-3">
          {providers.map((p) => (
            <div key={p.id}
              className={`flex items-center gap-2 px-3 py-2 mb-0.5 rounded-lg text-sm
                          ${p.id === provider?.id ? "bg-nexus-panel text-white" : "text-nexus-text-muted"}`}>
              <span className={`w-2 h-2 rounded-full ${
                p.type === "ollama" ? "bg-blue-500" :
                p.type === "openai" ? "bg-green-500" :
                p.type === "anthropic" ? "bg-orange-500" :
                p.type === "gemini" ? "bg-purple-500" :
                p.type === "groq" ? "bg-yellow-500" : "bg-gray-500"}`} />
              <span className="truncate">{p.name}</span>
            </div>
          ))}
          {providers.length === 0 && (
            <p className="text-nexus-text-muted text-xs text-center mt-8 px-4">No providers yet.</p>
          )}
        </div>
      )}

      {/* MCP tab */}
      {currentTab === "mcp" && (
        <div className="flex-1 overflow-y-auto px-2 py-3">
          {mcpServers.map((s) => {
            const status = mcpStatuses[s.id];
            const isConn = status?.state === "connected";
            const isErr = status?.state === "error";
            return (
              <div key={s.id}
                className="flex items-center gap-2 px-3 py-2 mb-0.5 rounded-lg text-sm text-nexus-text-muted">
                <span className={`w-2 h-2 rounded-full ${
                  isConn ? "bg-green-500" : isErr ? "bg-red-500" : "bg-gray-500"}`} />
                <span className="truncate flex-1">{s.name}</span>
                {isConn && (
                  <span className="text-[10px] text-green-400">
                    {(status as { state: "connected"; tools: unknown[] }).tools.length}t
                  </span>
                )}
              </div>
            );
          })}
          {mcpServers.length === 0 && (
            <p className="text-nexus-text-muted text-xs text-center mt-8 px-4">No MCP servers.</p>
          )}
        </div>
      )}

      {/* Knowledge tab */}
      {currentTab === "knowledge" && (
        <div className="flex-1 overflow-y-auto px-2 py-3">
          {collections.map((c) => (
            <div key={c.id}
              className="flex items-center gap-2 px-3 py-2 mb-0.5 rounded-lg text-sm text-nexus-text-muted">
              <span className="text-sm">📁</span>
              <span className="truncate flex-1">{c.name}</span>
              <span className="text-[10px] text-nexus-text-muted/60">{c.ragMode}</span>
            </div>
          ))}
          {collections.length === 0 && (
            <p className="text-nexus-text-muted text-xs text-center mt-8 px-4">No collections.</p>
          )}
        </div>
      )}

      {/* Footer */}
      <div className="p-3 border-t border-nexus-border space-y-2">
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${provider ? "bg-green-500" : "bg-red-500"}`} />
          <span className="text-xs text-nexus-text-muted truncate">
            {provider ? provider.name : "No LLM"}
          </span>
        </div>
        {toolCount > 0 && (
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-green-500" />
            <span className="text-xs text-nexus-text-muted">{toolCount} MCP tools active</span>
          </div>
        )}
        <button
          onClick={() => navigate("/settings")}
          className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs text-nexus-text-muted hover:text-white hover:bg-nexus-panel/50 transition-colors"
        >
          <span>⚙</span>
          <span>Settings</span>
        </button>
      </div>
    </aside>
  );
}
