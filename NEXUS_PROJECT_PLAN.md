# Nexus — Complete Project Plan

> **A desktop AI chat application with first-class VM MCP support, Knowledge RAG, and multi-LLM routing.**
> Built for developers and security researchers who run tools on Linux VMs (Kali, Ubuntu etc.) and want to use them seamlessly with any LLM.

---

## Table of Contents

1. [Problem Statement](#1-problem-statement)
2. [What Nexus Is](#2-what-nexus-is)
3. [Architecture Overview](#3-architecture-overview)
4. [Tech Stack](#4-tech-stack)
5. [Project Structure](#5-project-structure)
6. [Core Modules — Detailed Spec](#6-core-modules)
   - 6.1 Chat UI
   - 6.2 LLM Manager
   - 6.3 MCP Manager + VM Bridge
   - 6.4 Knowledge / RAG System
   - 6.5 Tool Call Debugger
   - 6.6 NexusBridge Daemon (Kali side)
7. [Database Schema](#7-database-schema)
8. [API Contracts](#8-api-contracts)
9. [UI Screens](#9-ui-screens)
10. [Build & Release Plan](#10-build--release-plan)
11. [Phase-wise Development Plan](#11-phase-wise-development-plan)
12. [Key Technical Decisions](#12-key-technical-decisions)

---

## 1. Problem Statement

### The exact bug developers face

When running MCP servers inside a Linux VM (e.g. Kali Linux) and trying to connect them from a Windows host using tools like OpenWebUI or 5ire:

- Connection test shows **green / success**
- But when LLM actually calls a tool → **silent failure or timeout**
- Root cause: MCP servers inside VMs run in `stdio` mode (local process pipe). They are not accessible over the network.
- OpenWebUI and 5ire expect either `SSE` or `Streamable HTTP` transport — both are network protocols.
- When protocol version mismatches (client sends Streamable HTTP 2025 spec, server responds with SSE 2024 spec) → tools silently fail.

### Who has this problem

- Security researchers using Kali Linux in a VM with custom MCP tools (nmap, metasploit, burpsuite wrappers)
- Developers who run Docker/Linux VMs and want LLM agents to execute code or commands on them
- Anyone building MCP-powered agentic workflows across machine boundaries

### Why existing tools don't solve it

| Tool | Problem |
|---|---|
| OpenWebUI | Web-only, Docker networking issues, no VM concept, Streamable HTTP bug |
| 5ire | Desktop app but MCP is stdio-local only, no remote VM support |
| AnythingLLM | Best RAG but no MCP-over-network support |
| mcp-proxy (CLI) | Solves the bridge part but is just a CLI — no UI, no management, no integration |

---

## 2. What Nexus Is

Nexus is a **desktop application** (Windows / macOS / Linux) that:

1. **Acts as a full LLM chat client** — like 5ire but better
2. **Manages MCP servers** — both local (stdio) and remote (VM over network)
3. **Includes a Knowledge/RAG system** — PDF, Word, URLs, plain text
4. **Ships with NexusBridge** — a lightweight daemon that runs on the VM (Kali etc.) and exposes stdio MCP servers over HTTP

The key insight: **Nexus is the only app where VM MCP is a first-class feature, not an afterthought.**

---

## 3. Architecture Overview

```
┌─────────────────────────────────────────────────────┐
│              NEXUS DESKTOP APP                      │
│         (Tauri + React + TypeScript)                │
│                                                     │
│  ┌──────────┐  ┌──────────┐  ┌──────────────────┐  │
│  │ Chat UI  │  │ LLM Mgr  │  │   Knowledge/RAG  │  │
│  └──────────┘  └──────────┘  └──────────────────┘  │
│                                                     │
│  ┌─────────────────────────────────────────────┐    │
│  │         MCP Client Core (TS SDK)            │    │
│  │   stdio | SSE | Streamable HTTP (all 3)     │    │
│  └─────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────┘
           │                        │
    (local stdio)            (HTTP over VM network)
           │                        │
    ┌──────────────┐      ┌─────────────────────────┐
    │ Local MCP    │      │    KALI LINUX VM         │
    │ (same PC)    │      │                          │
    │              │      │  ┌────────────────────┐  │
    │ - filesystem │      │  │  NexusBridge Daemon│  │
    │ - git        │      │  │  (Python + FastAPI) │  │
    │ - custom     │      │  │  Port: 7474         │  │
    └──────────────┘      │  └────────────────────┘  │
                          │         │                 │
                          │  ┌──────┴───────┐         │
                          │  │ stdio MCP    │         │
                          │  │ servers      │         │
                          │  │ - nmap       │         │
                          │  │ - metasploit │         │
                          │  │ - custom     │         │
                          │  └─────────────┘         │
                          └─────────────────────────  ┘

┌─────────────────────────────────────────────────────┐
│              LLM PROVIDERS                          │
│  Ollama | LM Studio | OpenAI | Claude | Gemini      │
│  Groq | Mistral | any OpenAI-compatible endpoint    │
└─────────────────────────────────────────────────────┘
```

---

## 4. Tech Stack

### Frontend (Nexus App)

| Layer | Technology | Reason |
|---|---|---|
| Desktop shell | **Tauri v2** (Rust) | Lightweight (~5MB), no Chromium bundle, native OS APIs |
| UI framework | **React 18** + TypeScript | Ecosystem, component reuse |
| Styling | **Tailwind CSS v3** | Utility-first, consistent design |
| State management | **Zustand** | Simple, no boilerplate, works great with TypeScript |
| Routing | **React Router v6** | Standard |
| Chat rendering | **react-markdown** + **rehype-highlight** | Code syntax highlight, GFM tables |
| MCP client | **@modelcontextprotocol/sdk** | Official SDK — handles all 3 transports |
| Database | **SQLite via tauri-plugin-sql** | Local, offline, no server needed |
| Vector search | **@xenova/transformers** (WASM) | Run embeddings locally, no Python needed |
| PDF parsing | **pdfjs-dist** | Browser-compatible PDF text extraction |
| Word parsing | **mammoth** | .docx to text |
| HTTP client | **tauri-plugin-http** | Goes through Tauri, not browser sandbox |

### Backend (NexusBridge Daemon — runs on Kali VM)

| Layer | Technology | Reason |
|---|---|---|
| Language | **Python 3.10+** | mcp SDK is Python-first |
| HTTP server | **FastAPI** + **uvicorn** | Fast async, SSE support built-in |
| MCP bridge | **mcp-proxy** library | Official, handles stdio↔HTTP translation |
| Process management | **asyncio subprocess** | Manage multiple MCP server processes |
| Service management | **systemd** unit file | Auto-start on boot |
| Install script | **bash** | One-line curl install |

---

## 5. Project Structure

```
nexus/                              ← root (monorepo)
├── src/                            ← React frontend
│   ├── main.tsx                    ← entry point
│   ├── App.tsx                     ← root component + router
│   ├── components/
│   │   ├── chat/
│   │   │   ├── ChatWindow.tsx      ← main chat interface
│   │   │   ├── MessageList.tsx     ← renders all messages
│   │   │   ├── MessageBubble.tsx   ← single message (user/assistant)
│   │   │   ├── ToolCallCard.tsx    ← shows tool call + result inline
│   │   │   ├── ChatInput.tsx       ← input bar with attach button
│   │   │   └── ContextMeter.tsx    ← live token usage bar
│   │   ├── llm/
│   │   │   ├── LLMPanel.tsx        ← LLM provider management page
│   │   │   ├── LLMCard.tsx         ← single provider card
│   │   │   ├── AddLLMModal.tsx     ← add new provider modal
│   │   │   └── ModelSelector.tsx   ← dropdown to pick active model
│   │   ├── mcp/
│   │   │   ├── MCPPanel.tsx        ← MCP management page
│   │   │   ├── ServerCard.tsx      ← single MCP server card with status
│   │   │   ├── AddServerModal.tsx  ← add local or remote server
│   │   │   ├── VMSetupWizard.tsx   ← step-by-step VM bridge setup
│   │   │   ├── ToolDebugger.tsx    ← inspect tool call JSON in/out
│   │   │   └── ToolProfileEditor.tsx ← create/edit tool profiles
│   │   ├── knowledge/
│   │   │   ├── KnowledgePanel.tsx  ← knowledge base management page
│   │   │   ├── CollectionCard.tsx  ← single knowledge collection
│   │   │   ├── UploadModal.tsx     ← upload PDF/Word/text files
│   │   │   ├── URLScrapeModal.tsx  ← add webpage as knowledge source
│   │   │   └── RAGToggle.tsx       ← switch between simple/vector RAG
│   │   ├── settings/
│   │   │   ├── SettingsPanel.tsx   ← settings page
│   │   │   ├── AppearanceSection.tsx
│   │   │   └── ShortcutsSection.tsx
│   │   └── shared/
│   │       ├── Sidebar.tsx         ← left navigation
│   │       ├── StatusBar.tsx       ← bottom bar with connection status
│   │       ├── Modal.tsx           ← reusable modal wrapper
│   │       ├── Badge.tsx           ← status badge (online/offline/error)
│   │       └── CodeBlock.tsx       ← syntax highlighted code
│   ├── store/
│   │   ├── chatStore.ts            ← conversations, messages state
│   │   ├── llmStore.ts             ← LLM providers, active model
│   │   ├── mcpStore.ts             ← MCP servers, tool profiles, status
│   │   ├── knowledgeStore.ts       ← collections, documents
│   │   └── settingsStore.ts        ← app settings
│   ├── hooks/
│   │   ├── useChat.ts              ← chat logic, streaming, tool calls
│   │   ├── useMCP.ts               ← MCP connection management
│   │   ├── useRAG.ts               ← knowledge retrieval
│   │   └── useLLM.ts               ← LLM provider abstraction
│   ├── lib/
│   │   ├── llm/
│   │   │   ├── index.ts            ← unified LLM interface
│   │   │   ├── ollama.ts           ← Ollama adapter
│   │   │   ├── openai.ts           ← OpenAI + compatible adapter
│   │   │   ├── anthropic.ts        ← Claude adapter
│   │   │   ├── gemini.ts           ← Gemini adapter
│   │   │   └── router.ts           ← Smart Model Router logic
│   │   ├── mcp/
│   │   │   ├── client.ts           ← MCP client wrapper (all transports)
│   │   │   ├── transport.ts        ← auto-detect transport type
│   │   │   └── toolInjector.ts     ← inject tools into LLM context
│   │   ├── rag/
│   │   │   ├── index.ts            ← RAG pipeline entry
│   │   │   ├── chunker.ts          ← split documents into chunks
│   │   │   ├── embedder.ts         ← generate embeddings (Xenova WASM)
│   │   │   ├── vectorStore.ts      ← SQLite vector search
│   │   │   ├── textSearch.ts       ← simple BM25 text search
│   │   │   └── retriever.ts        ← retrieval logic (auto/manual)
│   │   ├── parsers/
│   │   │   ├── pdf.ts              ← PDF → text
│   │   │   ├── docx.ts             ← Word → text
│   │   │   ├── webScraper.ts       ← URL → text (via Tauri HTTP)
│   │   │   └── markdown.ts         ← MD → text
│   │   └── db/
│   │       ├── index.ts            ← SQLite connection
│   │       ├── migrations.ts       ← schema migrations
│   │       └── queries.ts          ← typed query helpers
│   └── types/
│       ├── llm.ts                  ← LLM provider types
│       ├── mcp.ts                  ← MCP server, tool types
│       ├── knowledge.ts            ← collection, document types
│       └── chat.ts                 ← message, conversation types
│
├── src-tauri/                      ← Tauri Rust backend
│   ├── src/
│   │   ├── main.rs                 ← entry point
│   │   ├── commands/
│   │   │   ├── mcp.rs              ← spawn local MCP stdio processes
│   │   │   ├── files.rs            ← file read/write
│   │   │   └── ssh.rs              ← SSH to VM for bridge install
│   │   └── lib.rs
│   └── tauri.conf.json             ← app config, permissions
│
├── nexus-bridge/                   ← Python daemon (runs on Kali VM)
│   ├── bridge/
│   │   ├── __init__.py
│   │   ├── main.py                 ← entry point, FastAPI app
│   │   ├── gateway.py              ← HTTP/SSE endpoint handlers
│   │   ├── process_pool.py         ← manage stdio MCP subprocesses
│   │   ├── health.py               ← health check + metrics endpoint
│   │   └── config.py               ← load nexus-bridge.json config
│   ├── nexus-bridge.json           ← example config file
│   ├── requirements.txt
│   ├── install.sh                  ← one-line install script
│   └── nexus-bridge.service        ← systemd unit file
│
├── docs/
│   ├── ARCHITECTURE.md
│   ├── VM_SETUP.md                 ← how to set up Kali VM bridge
│   └── MCP_GUIDE.md                ← how to write MCP servers for Nexus
│
├── package.json
├── vite.config.ts
├── tailwind.config.ts
└── tsconfig.json
```

---

## 6. Core Modules — Detailed Spec

### 6.1 Chat UI

**What it does:** Full streaming chat interface with tool call visualization.

**Key features:**
- Streaming responses (token by token) from any LLM
- Markdown rendering: bold, italic, tables, code blocks with syntax highlight
- Tool call cards — show which tool was called, with what args, and result
- Tool result approval — user can approve or block a tool call before it executes (optional setting)
- Context meter — live bar showing token usage (message history + tools + knowledge)
- Auto-summarize when context hits 80% — user prompted, or auto if setting enabled
- Conversation history — stored in SQLite, searchable
- Multiple conversations (tabs or sidebar list)
- Attach files inline (added to context, not knowledge base)
- @ mention to insert knowledge collection into context
- Copy message button, regenerate button, edit message button

**Component hierarchy:**
```
ChatWindow
├── ModelSelector (top bar)
├── ContextMeter (top bar)
├── MessageList
│   └── MessageBubble (for each message)
│       └── ToolCallCard (if message has tool calls)
└── ChatInput
    ├── AttachButton
    ├── KnowledgeSelector (@mention)
    └── SendButton
```

**Streaming implementation:**
```typescript
// lib/llm/index.ts — unified streaming interface
async function* streamChat(
  messages: Message[],
  model: LLMProvider,
  tools: MCPTool[],
  knowledgeContext: string
): AsyncGenerator<StreamChunk> {
  // 1. Inject knowledge context into system prompt
  // 2. Inject tool definitions
  // 3. Stream from LLM provider
  // 4. Parse tool_call deltas
  // 5. Execute tool calls via MCP client
  // 6. Re-inject tool results and continue streaming
}
```

---

### 6.2 LLM Manager

**What it does:** Configure and connect to any LLM provider.

**Supported providers:**

| Provider | Connection | Model list |
|---|---|---|
| Ollama | `http://localhost:11434` | Auto-fetched via `/api/tags` |
| LM Studio | `http://localhost:1234` | Auto-fetched via `/v1/models` |
| OpenAI | API key | Static list + user-added |
| Anthropic (Claude) | API key | Static list |
| Google Gemini | API key | Static list |
| Groq | API key | Auto-fetched |
| Any OpenAI-compatible | Base URL + optional key | User-defined |

**Smart Model Router:**
- User defines routing rules: e.g. "simple queries → Ollama llama3, complex tool calls → claude-3-5-sonnet"
- Auto-detect query type: simple question, code task, tool-heavy, RAG-heavy
- Fallback chain: if primary model fails → try next in chain

**LLM Provider Interface:**
```typescript
interface LLMProvider {
  id: string
  name: string
  type: 'ollama' | 'openai' | 'anthropic' | 'gemini' | 'groq' | 'custom'
  baseUrl?: string
  apiKey?: string
  models: string[]
  activeModel: string
  supportsTools: boolean
  supportsVision: boolean
  contextWindow: number
}
```

---

### 6.3 MCP Manager + VM Bridge

**This is the core differentiator of Nexus.**

#### Local MCP servers (stdio)

- User adds a command like `python /path/to/server.py` or `npx @modelcontextprotocol/server-filesystem`
- Tauri spawns it as a child process (via `src-tauri/commands/mcp.rs`)
- Communicates via stdin/stdout using JSON-RPC
- Standard MCP protocol — compatible with any stdio MCP server

#### Remote MCP servers (VM bridge)

- User enters VM IP address and port (default: 7474)
- Nexus connects via HTTP to `http://<vm-ip>:7474/mcp`
- NexusBridge daemon on Kali receives the connection and routes to the appropriate stdio MCP server

**VM Setup Wizard (step by step in UI):**
1. Enter VM IP address
2. Nexus pings the VM — checks if bridge is already running
3. If not: shows the one-line install command (copy button)
4. User runs it on VM, Nexus polls until bridge comes online
5. Bridge online: show discovered MCP servers
6. User selects which servers to enable
7. Done — tools appear in MCP panel

**Auto-detect transport:**
```typescript
// lib/mcp/transport.ts
async function detectTransport(url: string): Promise<'sse' | 'streamable-http'> {
  // 1. Try Streamable HTTP (2025 spec): POST /mcp with initialize
  // 2. If 4xx or timeout: fall back to SSE (2024 spec): GET /sse
  // 3. Return whichever worked
  // 4. Cache result per server URL
}
```

**Tool Profiles:**
```typescript
interface ToolProfile {
  id: string
  name: string           // "Security Mode", "Research Mode"
  description: string
  serverIds: string[]    // which MCP servers to include
  toolFilter?: string[]  // optional: specific tools only
  autoActivate?: {       // auto-switch profile based on query keywords
    keywords: string[]
  }
}
```

**Tool Call Debugger:**
- Every tool call is logged: request JSON, response JSON, duration, success/error
- Accessible from chat: click any tool call card → opens debug panel
- Error analysis: parse error message → suggest fix (e.g. "VM bridge not running: run this command")
- Raw JSON view with copy button

---

### 6.4 Knowledge / RAG System

**Supported sources:**
- PDF files → extracted with pdfjs-dist
- Word (.docx) files → extracted with mammoth
- Plain text / Markdown files
- Web URLs → scraped via Tauri HTTP plugin (bypasses CORS)
- Manual notes → typed directly in app

**Collections:**
- User creates named collections (e.g. "Pentest Notes", "API Docs")
- Each collection contains multiple documents/sources
- Collections can be attached to a conversation

**Two RAG modes (toggleable per conversation):**

**Simple mode (fast, fully offline):**
- BM25 keyword search on document chunks
- No embeddings, no model needed
- Good for exact term lookup

**Vector mode (accurate, needs embedding model):**
- Embeddings generated with `@xenova/transformers` (WASM, runs in-process, no Python)
- Default model: `Xenova/all-MiniLM-L6-v2` (small, fast, ~23MB)
- Stored in SQLite as float arrays
- Cosine similarity search at query time
- Top-K chunks retrieved, injected into context

**Auto-attach flow:**
```
User sends message
       ↓
Extract query embedding
       ↓
Search all enabled collections
       ↓
Retrieve top-5 most relevant chunks
       ↓
Check if relevance score > threshold (0.7)
       ↓
If yes: inject as system context before LLM call
If no: skip (don't pollute context with irrelevant data)
```

**Knowledge Freshness:**
- Each URL source stores last-scraped timestamp
- If older than user-defined threshold (default: 7 days) → show "stale" badge
- Option to auto-refresh on conversation start

**Chunking strategy:**
- Chunk size: 512 tokens
- Overlap: 50 tokens
- Split on paragraph boundaries when possible
- Store: source filename, page number (for PDFs), chunk index

---

### 6.5 Tool Call Debugger

**Purpose:** Make MCP failures visible and fixable — the #1 pain point.

**What is logged per tool call:**
```typescript
interface ToolCallLog {
  id: string
  timestamp: Date
  serverId: string
  serverName: string
  toolName: string
  input: Record<string, unknown>    // exact JSON sent
  output?: Record<string, unknown>  // exact JSON received
  error?: string                    // error message if failed
  durationMs: number
  transport: 'stdio' | 'sse' | 'streamable-http'
  conversationId: string
  messageId: string
}
```

**Error diagnosis engine:**
```typescript
function diagnoseError(log: ToolCallLog): DiagnosisResult {
  if (log.error?.includes('ECONNREFUSED')) {
    return {
      cause: 'VM bridge not running',
      fix: 'Run this on your VM: uvx nexus-bridge --config nexus-bridge.json',
      severity: 'critical'
    }
  }
  if (log.error?.includes('timeout')) {
    return {
      cause: 'MCP server not responding',
      fix: 'Check if the server process is running on the VM',
      severity: 'warning'
    }
  }
  // ... more patterns
}
```

---

### 6.6 NexusBridge Daemon (Kali / Linux VM side)

**What it does:** Runs on the VM. Takes stdio MCP servers → exposes them over HTTP.

**Install (one command on Kali):**
```bash
curl -fsSL https://nexus-app.dev/install-bridge.sh | bash
```

**Config file (`nexus-bridge.json`):**
```json
{
  "port": 7474,
  "host": "0.0.0.0",
  "servers": [
    {
      "id": "nmap",
      "name": "Nmap Scanner",
      "command": "python",
      "args": ["/opt/mcp-servers/nmap_server.py"],
      "env": {}
    },
    {
      "id": "filesystem",
      "name": "Kali Filesystem",
      "command": "uvx",
      "args": ["mcp-server-filesystem", "/home/kali"]
    }
  ]
}
```

**HTTP Endpoints:**
```
GET  /health                    → { status: "ok", servers: [...] }
GET  /servers                   → list all configured servers + status
POST /mcp/{server_id}           → Streamable HTTP MCP (2025 spec)
GET  /sse/{server_id}           → SSE MCP endpoint (2024 spec fallback)
GET  /logs/{server_id}          → recent server logs (for debugger)
```

**Process management:**
- Each MCP server runs as a subprocess
- If process crashes → auto-restart after 3 seconds (max 5 retries)
- Logs stored in `/tmp/nexus-bridge/{server_id}.log`
- Health endpoint shows: PID, uptime, restart count, last error

**Transport handling:**
```python
# gateway.py
@app.post("/mcp/{server_id}")
async def streamable_http_endpoint(server_id: str, request: Request):
    # Handle Streamable HTTP (MCP 2025-03-26 spec)
    # Route to correct stdio server process
    # Return proper Content-Type: application/json or text/event-stream

@app.get("/sse/{server_id}")
async def sse_endpoint(server_id: str):
    # Handle SSE (MCP 2024-11-05 spec)
    # Fallback for older clients
```

---

## 7. Database Schema

All stored in SQLite via `tauri-plugin-sql`.

```sql
-- Conversations
CREATE TABLE conversations (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  llm_provider_id TEXT,
  active_model TEXT,
  active_tool_profile_id TEXT,
  active_knowledge_ids TEXT  -- JSON array of collection IDs
);

-- Messages
CREATE TABLE messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id),
  role TEXT NOT NULL CHECK(role IN ('user','assistant','system','tool')),
  content TEXT NOT NULL,
  tool_calls TEXT,            -- JSON array of tool calls
  tool_call_id TEXT,          -- for tool result messages
  created_at INTEGER NOT NULL,
  token_count INTEGER
);

-- LLM Providers
CREATE TABLE llm_providers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  base_url TEXT,
  api_key_encrypted TEXT,
  models TEXT NOT NULL,       -- JSON array
  active_model TEXT,
  settings TEXT               -- JSON: temperature, max_tokens etc
);

-- MCP Servers
CREATE TABLE mcp_servers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('local-stdio', 'remote-http')),
  -- for local-stdio:
  command TEXT,
  args TEXT,                  -- JSON array
  env TEXT,                   -- JSON object
  -- for remote-http:
  url TEXT,                   -- http://192.168.x.x:7474
  server_path TEXT,           -- /mcp/{server_id} path on bridge
  -- common:
  enabled INTEGER DEFAULT 1,
  last_connected_at INTEGER,
  transport TEXT              -- 'sse' | 'streamable-http' | null (auto)
);

-- Tool Profiles
CREATE TABLE tool_profiles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  server_ids TEXT NOT NULL,   -- JSON array
  tool_filter TEXT,           -- JSON array, null = all tools
  is_default INTEGER DEFAULT 0
);

-- Knowledge Collections
CREATE TABLE knowledge_collections (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  created_at INTEGER NOT NULL,
  rag_mode TEXT DEFAULT 'vector' CHECK(rag_mode IN ('simple','vector'))
);

-- Knowledge Documents
CREATE TABLE knowledge_documents (
  id TEXT PRIMARY KEY,
  collection_id TEXT NOT NULL REFERENCES knowledge_collections(id),
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('pdf','docx','txt','md','url','note')),
  source TEXT,                -- file path or URL
  content TEXT,               -- extracted full text
  chunk_count INTEGER,
  last_indexed_at INTEGER,
  created_at INTEGER NOT NULL,
  is_stale INTEGER DEFAULT 0
);

-- Knowledge Chunks (for vector search)
CREATE TABLE knowledge_chunks (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES knowledge_documents(id),
  chunk_index INTEGER NOT NULL,
  content TEXT NOT NULL,
  embedding BLOB,             -- float32 array serialized as bytes
  token_count INTEGER
);

-- Tool Call Logs
CREATE TABLE tool_call_logs (
  id TEXT PRIMARY KEY,
  conversation_id TEXT,
  message_id TEXT,
  server_id TEXT,
  tool_name TEXT NOT NULL,
  input TEXT NOT NULL,        -- JSON
  output TEXT,                -- JSON
  error TEXT,
  duration_ms INTEGER,
  transport TEXT,
  created_at INTEGER NOT NULL
);
```

---

## 8. API Contracts

### LLM Unified Interface

```typescript
// All LLM adapters implement this interface
interface LLMAdapter {
  listModels(): Promise<string[]>
  healthCheck(): Promise<boolean>
  streamChat(params: {
    messages: ChatMessage[]
    model: string
    tools?: ToolDefinition[]
    systemPrompt?: string
    temperature?: number
    maxTokens?: number
  }): AsyncGenerator<StreamChunk>
}

type StreamChunk =
  | { type: 'text'; delta: string }
  | { type: 'tool_call'; id: string; name: string; args: string }
  | { type: 'tool_call_delta'; id: string; argsDelta: string }
  | { type: 'done'; usage: { inputTokens: number; outputTokens: number } }
  | { type: 'error'; message: string }
```

### MCP Client Interface

```typescript
interface MCPClient {
  connect(): Promise<void>
  disconnect(): Promise<void>
  listTools(): Promise<MCPTool[]>
  callTool(name: string, args: Record<string, unknown>): Promise<MCPToolResult>
  getStatus(): MCPServerStatus
}

interface MCPTool {
  name: string
  description: string
  inputSchema: JSONSchema
}

interface MCPServerStatus {
  connected: boolean
  transport: 'stdio' | 'sse' | 'streamable-http'
  lastPingMs?: number
  error?: string
}
```

### NexusBridge REST API

```
GET /health
Response: {
  "status": "ok",
  "version": "1.0.0",
  "uptime_seconds": 3600,
  "servers": [
    { "id": "nmap", "name": "Nmap", "running": true, "pid": 1234, "restarts": 0 }
  ]
}

GET /servers
Response: [
  {
    "id": "nmap",
    "name": "Nmap Scanner",
    "running": true,
    "tools": ["scan_host", "port_scan"],
    "endpoint_sse": "/sse/nmap",
    "endpoint_http": "/mcp/nmap"
  }
]

POST /mcp/{server_id}                (Streamable HTTP — 2025 spec)
GET  /sse/{server_id}                (SSE — 2024 spec)
GET  /logs/{server_id}?lines=50      (recent logs)
POST /servers/{server_id}/restart    (restart a crashed server)
```

---

## 9. UI Screens

### Screen 1: Chat (main screen)
```
┌─────────────────────────────────────────────────────────────┐
│ [Nexus logo]  [+ New Chat]  [Chat title...]     [⚙ Settings]│
├──────────┬──────────────────────────────────────────────────┤
│          │  Model: claude-3-5-sonnet ▼   Context: ████░ 62% │
│ Chat     ├──────────────────────────────────────────────────┤
│ History  │                                                   │
│          │   ┌─────────────────────────────────────────┐    │
│ > Chat 1 │   │ User: scan the target 192.168.1.100    │    │
│   Chat 2 │   └─────────────────────────────────────────┘    │
│   Chat 3 │                                                   │
│──────────│   [🔧 nmap · scan_host]                          │
│          │   Input: { "target": "192.168.1.100" }           │
│ MCP      │   Status: ✓ completed (1.2s)                     │
│ Tools    │   ▶ Show result                                   │
│          │                                                   │
│ Knowl.   │   ┌─────────────────────────────────────────┐    │
│          │   │ Assistant: The scan found 3 open ports: │    │
│ Settings │   │ 22 (SSH), 80 (HTTP), 443 (HTTPS)...     │    │
│          │   └─────────────────────────────────────────┘    │
│          │                                                   │
│          ├──────────────────────────────────────────────────┤
│          │  [@Knowledge] [📎 File]  [Type a message...] [↑] │
└──────────┴──────────────────────────────────────────────────┘
```

### Screen 2: MCP Manager
```
┌─────────────────────────────────────────────────────────────┐
│  MCP Servers                              [+ Add Server]     │
├──────────────────────────────────────────────────────────────┤
│  LOCAL SERVERS                                               │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ 🟢 Filesystem    stdio · 3 tools    [Configure] [X]│    │
│  └─────────────────────────────────────────────────────┘    │
│                                                              │
│  VM SERVERS                                [+ Add VM]        │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ 🟢 Kali VM  192.168.56.101:7474  NexusBridge v1.0  │    │
│  │    ├── 🟢 nmap        · 4 tools · 12ms ping        │    │
│  │    ├── 🟢 metasploit  · 8 tools · 15ms ping        │    │
│  │    └── 🔴 sqlmap      · crashed  [View logs]       │    │
│  └─────────────────────────────────────────────────────┘    │
│                                                              │
│  TOOL PROFILES                                               │
│  ┌──────────────────┐  ┌──────────────────┐                 │
│  │ 🛡 Security Mode │  │ 📚 Research Mode │  [+ New]        │
│  │ nmap, metasploit │  │ filesystem, web  │                 │
│  └──────────────────┘  └──────────────────┘                 │
└─────────────────────────────────────────────────────────────┘
```

### Screen 3: Knowledge Base
```
┌─────────────────────────────────────────────────────────────┐
│  Knowledge Base                     RAG Mode: [Vector ▼]    │
├──────────────────────────────────────────────────────────────┤
│  [+ New Collection]                                          │
│                                                              │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ 📁 Pentest Notes              12 docs · 2 days ago  │    │
│  │    report.pdf  · nmap-cheat.md  · target-list.txt   │    │
│  │    [+ Add]  [Use in Chat]  [Delete]                 │    │
│  └─────────────────────────────────────────────────────┘    │
│                                                              │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ 📁 API Docs                   3 docs · ⚠ 8 days    │    │
│  │    ⚠ openapi.pdf — stale (scraped 8 days ago)      │    │
│  │    [Refresh]  [Use in Chat]                         │    │
│  └─────────────────────────────────────────────────────┘    │
│                                                              │
│  Upload: [📄 PDF/Word]  [🌐 URL]  [📝 Note]                │
└─────────────────────────────────────────────────────────────┘
```

---

## 10. Build & Release Plan

### Development builds
```bash
# Install dependencies
npm install

# Run in dev mode (with hot reload)
npm run tauri:dev

# Build for current platform
npm run tauri:build
```

### Output artifacts
- Windows: `nexus_1.0.0_x64.exe` (NSIS installer) + `nexus_1.0.0_x64_en-US.msi`
- macOS: `nexus_1.0.0_x64.dmg`
- Linux: `nexus_1.0.0_amd64.deb` + `nexus_1.0.0_amd64.AppImage`

### NexusBridge release
- PyPI package: `pip install nexus-bridge`
- One-line install script hosted at `/install-bridge.sh`
- GitHub Releases with pre-built binaries

---

## 11. Phase-wise Development Plan

### Phase 1 — Foundation (Week 1-2)
**Goal: Basic chat working with one LLM**

- [ ] Tauri + React + Tailwind project setup
- [ ] SQLite schema + migrations
- [ ] Sidebar navigation + routing
- [ ] Ollama adapter (simplest to test locally)
- [ ] Basic chat UI — send/receive, no streaming yet
- [ ] Add streaming
- [ ] Zustand stores: chatStore, llmStore

### Phase 2 — Multi-LLM (Week 3)
**Goal: All LLM providers working**

- [ ] OpenAI adapter
- [ ] Anthropic Claude adapter
- [ ] Google Gemini adapter
- [ ] Groq adapter
- [ ] Custom OpenAI-compatible adapter
- [ ] LLM Manager UI — add/edit/delete providers
- [ ] Model selector in chat
- [ ] Smart Model Router (basic version)

### Phase 3 — MCP Local (Week 4)
**Goal: Local stdio MCP servers working**

- [ ] Tauri Rust command to spawn stdio process
- [ ] MCP TypeScript SDK integration
- [ ] Tool injection into LLM context
- [ ] Tool call execution in chat loop
- [ ] ToolCallCard component
- [ ] MCP Manager UI (local servers only)
- [ ] Tool Call Debugger (basic)

### Phase 4 — VM Bridge (Week 5-6)
**Goal: Kali VM MCP working end-to-end**

- [ ] NexusBridge Python daemon — basic version
- [ ] FastAPI + SSE endpoint
- [ ] Streamable HTTP endpoint
- [ ] Process pool (manage stdio subprocesses)
- [ ] Health endpoint
- [ ] Auto-detect transport in Nexus client
- [ ] VM Setup Wizard UI
- [ ] MCP Manager UI — remote servers
- [ ] Install script for Kali
- [ ] systemd service file

### Phase 5 — Knowledge/RAG (Week 7-8)
**Goal: Full RAG system working**

- [ ] PDF parser (pdfjs-dist)
- [ ] Word parser (mammoth)
- [ ] URL scraper (via Tauri HTTP)
- [ ] Text chunker
- [ ] Xenova/transformers embeddings (WASM)
- [ ] SQLite vector store
- [ ] BM25 text search
- [ ] RAG toggle (simple/vector)
- [ ] Auto-attach retrieval
- [ ] Knowledge Manager UI
- [ ] @mention in chat input

### Phase 6 — Polish (Week 9-10)
**Goal: Production-ready UX**

- [ ] Context meter component
- [ ] Auto-summarize when context full
- [ ] Tool Profiles — create/edit/use
- [ ] Knowledge Freshness tracking
- [ ] LLM Fallback Chain
- [ ] Settings panel (themes, shortcuts, defaults)
- [ ] Error handling + user-friendly error messages
- [ ] Tool Call Debugger — full version with diagnosis

### Phase 7 — Release (Week 11-12)
**Goal: Public release**

- [ ] Windows installer build + code signing
- [ ] macOS DMG build
- [ ] Linux AppImage + deb
- [ ] NexusBridge on PyPI
- [ ] Documentation site
- [ ] README with install guide

---

## 12. Key Technical Decisions

### Why Tauri over Electron
- Tauri app size: ~5-8MB. Electron: ~120MB minimum
- Tauri uses OS webview (no bundled Chromium)
- Rust backend for native performance
- Better security model (explicit permissions)

### Why SQLite for vector storage (not a vector DB)
- No extra service to run — fully embedded
- For <1M chunks, SQLite with cosine similarity in JS is fast enough
- Simplifies distribution — one binary, no Docker

### Why @xenova/transformers for embeddings
- Runs in-process as WASM — no Python runtime needed
- Model downloads once, cached locally
- `all-MiniLM-L6-v2` is 23MB and fast enough for local use
- Alternative: if user has Ollama, use Ollama embedding API (nomic-embed-text)

### Why support both SSE and Streamable HTTP in bridge
- SSE = MCP spec 2024-11-05 (older, widely supported)
- Streamable HTTP = MCP spec 2025-03-26 (newer, not all clients support it yet)
- Nexus client auto-detects — tries Streamable HTTP first, falls back to SSE
- This solves the #1 reason tools silently fail with other clients

### Why mcp-proxy as the bridge core
- Official community tool, maintained by MCP ecosystem
- Already handles the hard parts: session management, message framing
- NexusBridge wraps it with: multi-server config, health checks, process management, REST API

---

*Document version: 1.0 — Nexus Project*
*For GitHub Copilot: start from Phase 1, implement each file listed in the project structure, follow the interfaces defined in Section 8.*
