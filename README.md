# Nexus

<p align="center">
  <strong>Desktop AI Chat with VM MCP Support</strong>
</p>

<p align="center">
  A powerful desktop AI chat application with first-class VM MCP support, Knowledge RAG, and multi-LLM routing.<br/>
  Built for developers and security researchers who run tools on Linux VMs and want to use them seamlessly with any LLM.
</p>

---

## Features

- **Multi-LLM Support** — Ollama, OpenAI, Anthropic Claude, Google Gemini, Groq, and any OpenAI-compatible endpoint
- **MCP Tools** — Connect local stdio MCP servers or remote servers running on VMs
- **VM Bridge** — First-class support for running MCP servers on Linux VMs (Kali, Ubuntu, etc.)
- **Knowledge RAG** — Upload PDFs, Word docs, text files, or scrape URLs for AI-powered retrieval
- **Tool Profiles** — Create profiles to organize and filter your MCP tools
- **Context Metering** — Real-time token usage visualization
- **Streaming Chat** — Token-by-token streaming with markdown rendering and syntax highlighting

## Screenshots

*Coming soon*

## Installation

### Windows

1. Download the latest `.exe` installer from [Releases](https://github.com/nexus-app/nexus/releases)
2. Run the installer and follow the prompts
3. Launch Nexus from the Start menu

### macOS

1. Download the latest `.dmg` from [Releases](https://github.com/nexus-app/nexus/releases)
2. Open the DMG and drag Nexus to Applications
3. Launch from Applications (you may need to right-click > Open on first launch)

### Linux

**Debian/Ubuntu:**
```bash
wget https://github.com/nexus-app/nexus/releases/latest/download/nexus_0.1.0_amd64.deb
sudo dpkg -i nexus_0.1.0_amd64.deb
```

**AppImage (any distro):**
```bash
wget https://github.com/nexus-app/nexus/releases/latest/download/nexus_0.1.0_amd64.AppImage
chmod +x nexus_0.1.0_amd64.AppImage
./nexus_0.1.0_amd64.AppImage
```

## Quick Start

### 1. Set up an LLM

**Ollama (recommended for local):**
1. Install [Ollama](https://ollama.ai/)
2. Run `ollama pull llama3.2` (or any model)
3. Nexus auto-discovers Ollama on startup

**Cloud LLMs:**
1. Go to **LLM Providers** in the sidebar
2. Click **+ Add Provider**
3. Enter your API key for OpenAI, Anthropic, Gemini, or Groq

### 2. Start chatting

1. Click **+ New Chat** in the sidebar
2. Select a model from the dropdown
3. Type your message and hit Enter

### 3. Add MCP tools (optional)

**Local MCP server:**
1. Go to **MCP Servers** > **+ Add Server**
2. Select **Local** tab
3. Enter the command (e.g., `npx -y @modelcontextprotocol/server-filesystem .`)

**VM MCP server:**
1. Install NexusBridge on your VM (see below)
2. Go to **MCP Servers** > **+ Add Server** > **VM Bridge**
3. Enter your VM's IP and port

### 4. Add knowledge (optional)

1. Go to **Knowledge** in the sidebar
2. Click **+ New Collection**
3. Upload PDFs, Word docs, or scrape URLs
4. Knowledge is automatically injected into your chat context

## NexusBridge (VM MCP Support)

NexusBridge is a lightweight Python daemon that runs on your Linux VM and exposes stdio MCP servers over HTTP.

### Install on VM

```bash
curl -fsSL https://raw.githubusercontent.com/nexus-app/nexus/main/nexus-bridge/install.sh | bash
```

Or install via pip:

```bash
pip install nexus-bridge
```

### Configure

Edit `~/.config/nexus-bridge/nexus-bridge.json`:

```json
{
  "port": 7474,
  "host": "0.0.0.0",
  "servers": [
    {
      "id": "filesystem",
      "name": "Kali Filesystem",
      "command": "uvx",
      "args": ["mcp-server-filesystem", "/home/kali"]
    }
  ]
}
```

### Run

```bash
nexus-bridge
```

Or as a systemd service:

```bash
sudo systemctl enable --now nexus-bridge
```

## Development

### Prerequisites

- Node.js 20+
- Rust 1.77+
- npm 10+

### Setup

```bash
# Clone the repo
git clone https://github.com/nexus-app/nexus.git
cd nexus

# Install dependencies
npm install

# Run in development mode
npm run tauri:dev
```

### Build

```bash
# Build for current platform
npm run tauri:build
```

Output will be in `src-tauri/target/release/bundle/`.

## Tech Stack

| Layer | Technology |
|---|---|
| Desktop shell | Tauri v2 (Rust) |
| UI | React 18 + TypeScript |
| Styling | Tailwind CSS v3 |
| State | Zustand v5 |
| Database | SQLite (tauri-plugin-sql) |
| Embeddings | @xenova/transformers (WASM) |
| PDF parsing | pdfjs-dist |
| Word parsing | mammoth |
| VM Bridge | Python + FastAPI |

## Architecture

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
│  │         MCP Client (stdio + HTTP)           │    │
│  └─────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────┘
           │                        │
    (local stdio)            (HTTP to VM)
           │                        │
    ┌──────────────┐      ┌────────────────────────┐
    │ Local MCP    │      │    LINUX VM            │
    │ Servers      │      │  ┌──────────────────┐  │
    │              │      │  │ NexusBridge      │  │
    │ - filesystem │      │  │ Port: 7474       │  │
    │ - git        │      │  └──────────────────┘  │
    └──────────────┘      │         │              │
                          │  ┌──────┴───────┐      │
                          │  │ stdio MCP    │      │
                          │  │ - nmap       │      │
                          │  │ - custom     │      │
                          │  └──────────────┘      │
                          └────────────────────────┘
```

## Contributing

Contributions are welcome! Please read our [Contributing Guide](CONTRIBUTING.md) before submitting PRs.

## License

MIT License — see [LICENSE](LICENSE) for details.
