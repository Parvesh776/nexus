# NexusBridge

**HTTP gateway for stdio MCP servers** — Run MCP tools on Linux VMs and access them over the network.

NexusBridge is the companion daemon for [Nexus](https://github.com/nexus-app/nexus), a desktop AI chat application with first-class VM MCP support.

## Quick Start

### One-line Install (Linux/macOS)

```bash
curl -fsSL https://raw.githubusercontent.com/nexus-app/nexus/main/nexus-bridge/install.sh | bash
```

### Manual Install

```bash
pip install nexus-bridge
```

## Usage

### 1. Create a config file

Create `nexus-bridge.json`:

```json
{
  "port": 7474,
  "host": "0.0.0.0",
  "servers": [
    {
      "id": "filesystem",
      "name": "Filesystem",
      "command": "uvx",
      "args": ["mcp-server-filesystem", "/home/kali"]
    },
    {
      "id": "nmap",
      "name": "Nmap Scanner",
      "command": "python",
      "args": ["/opt/mcp-servers/nmap_server.py"]
    }
  ]
}
```

### 2. Start the bridge

```bash
nexus-bridge --config nexus-bridge.json
```

Or run as a module:

```bash
python -m bridge.main --config nexus-bridge.json
```

### 3. Connect from Nexus

In the Nexus desktop app:
1. Go to **MCP Servers** > **+ Add Server**
2. Select **VM Bridge** tab
3. Enter your VM's IP address and port (default: 7474)
4. Click **Discover** to see available servers

## API Endpoints

| Endpoint | Method | Description |
|---|---|---|
| `/health` | GET | Health check with server status |
| `/servers` | GET | List all configured servers and their tools |
| `/call/{server_id}` | POST | Call a tool on a specific server |

### Example: Health Check

```bash
curl http://192.168.56.101:7474/health
```

```json
{
  "status": "ok",
  "version": "0.1.0",
  "uptime_seconds": 3600,
  "servers": [
    { "id": "filesystem", "name": "Filesystem", "running": true, "tools": 5 }
  ]
}
```

### Example: Call a Tool

```bash
curl -X POST http://192.168.56.101:7474/call/filesystem \
  -H "Content-Type: application/json" \
  -d '{"tool": "read_file", "arguments": {"path": "/etc/passwd"}}'
```

## Running as a Service

### systemd (Linux)

Copy the service file:

```bash
sudo cp nexus-bridge.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable nexus-bridge
sudo systemctl start nexus-bridge
```

Check status:

```bash
sudo systemctl status nexus-bridge
journalctl -u nexus-bridge -f
```

## Configuration Options

| Field | Type | Default | Description |
|---|---|---|---|
| `port` | int | 7474 | HTTP server port |
| `host` | string | "0.0.0.0" | Bind address |
| `servers` | array | [] | List of MCP server configurations |

### Server Configuration

| Field | Type | Required | Description |
|---|---|---|---|
| `id` | string | Yes | Unique server identifier |
| `name` | string | Yes | Display name |
| `command` | string | Yes | Command to run (e.g., "python", "uvx") |
| `args` | array | No | Command arguments |
| `env` | object | No | Environment variables |

## Development

```bash
# Clone the repo
git clone https://github.com/nexus-app/nexus.git
cd nexus/nexus-bridge

# Install in development mode
pip install -e .

# Run
nexus-bridge
```

## License

MIT License — see [LICENSE](LICENSE) for details.
