import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Sidebar } from "./components/shared/Sidebar";
import { ChatWindow } from "./components/chat/ChatWindow";
import { LLMPanel } from "./components/llm/LLMPanel";
import { MCPPanel } from "./components/mcp/MCPPanel";
import { KnowledgePanel } from "./components/knowledge/KnowledgePanel";
import { SettingsPanel } from "./components/settings/SettingsPanel";
import { useChatStore } from "./store/chatStore";
import { useLLMStore } from "./store/llmStore";
import { useMCPStore } from "./store/mcpStore";
import { useKnowledgeStore } from "./store/knowledgeStore";

function App() {
  const loadConversations = useChatStore((s) => s.loadConversations);
  const loadProviders = useLLMStore((s) => s.loadProviders);
  const discoverOllama = useLLMStore((s) => s.discoverOllama);
  const loadServers = useMCPStore((s) => s.loadServers);
  const loadToolProfiles = useMCPStore((s) => s.loadToolProfiles);
  const connectAll = useMCPStore((s) => s.connectAll);
  const loadCollections = useKnowledgeStore((s) => s.loadCollections);

  useEffect(() => {
    async function init() {
      await loadProviders();
      await loadConversations();
      await loadServers();
      await loadToolProfiles();
      await loadCollections();
      await discoverOllama();
      await connectAll();
    }
    init();
  }, [loadProviders, loadConversations, loadServers, loadToolProfiles, loadCollections, discoverOllama, connectAll]);

  return (
    <BrowserRouter>
      <div className="flex h-screen overflow-hidden bg-nexus-bg">
        <Sidebar />
        <main className="flex-1 flex flex-col overflow-hidden">
          <Routes>
            <Route path="/chat/:id?" element={<ChatWindow />} />
            <Route path="/llm" element={<LLMPanel />} />
            <Route path="/mcp" element={<MCPPanel />} />
            <Route path="/knowledge" element={<KnowledgePanel />} />
            <Route path="/settings" element={<SettingsPanel />} />
            <Route path="*" element={<Navigate to="/chat" replace />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;
