#!/usr/bin/env bash
# NexusBridge install script
# Run on your Linux VM: curl -fsSL https://raw.githubusercontent.com/nexus-app/nexus/main/nexus-bridge/install.sh | bash

set -e

VERSION="0.1.0"
INSTALL_DIR="$HOME/.nexus-bridge"
CONFIG_DIR="$HOME/.config/nexus-bridge"
SERVICE_NAME="nexus-bridge"

echo "==> Installing NexusBridge v$VERSION..."

# Check Python 3.10+
python_cmd=""
for cmd in python3.12 python3.11 python3.10 python3 python; do
  if command -v "$cmd" &>/dev/null; then
    version=$("$cmd" -c "import sys; print(sys.version_info >= (3,10))" 2>/dev/null)
    if [ "$version" = "True" ]; then
      python_cmd="$cmd"
      break
    fi
  fi
done

if [ -z "$python_cmd" ]; then
  echo "Error: Python 3.10+ is required."
  exit 1
fi

echo "==> Using $python_cmd"

# Create install dir
mkdir -p "$INSTALL_DIR"
mkdir -p "$CONFIG_DIR"

# Copy files
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cp -r "$SCRIPT_DIR/bridge" "$INSTALL_DIR/"
cp "$SCRIPT_DIR/requirements.txt" "$INSTALL_DIR/"

# Create venv and install deps
echo "==> Creating virtual environment..."
"$python_cmd" -m venv "$INSTALL_DIR/venv"
"$INSTALL_DIR/venv/bin/pip" install -q --upgrade pip
"$INSTALL_DIR/venv/bin/pip" install -q -r "$INSTALL_DIR/requirements.txt"

# Create launcher script
cat > "$INSTALL_DIR/nexus-bridge" <<EOF
#!/usr/bin/env bash
exec "$INSTALL_DIR/venv/bin/python" -m bridge.main "\$@"
EOF
chmod +x "$INSTALL_DIR/nexus-bridge"

# Symlink to /usr/local/bin if writable, otherwise ~/.local/bin
if [ -w /usr/local/bin ]; then
  ln -sf "$INSTALL_DIR/nexus-bridge" /usr/local/bin/nexus-bridge
else
  mkdir -p "$HOME/.local/bin"
  ln -sf "$INSTALL_DIR/nexus-bridge" "$HOME/.local/bin/nexus-bridge"
  echo "==> Added $HOME/.local/bin to PATH (add to your .bashrc if needed)"
fi

# Create default config if not exists
if [ ! -f "$CONFIG_DIR/nexus-bridge.json" ]; then
  cp "$SCRIPT_DIR/nexus-bridge.json" "$CONFIG_DIR/nexus-bridge.json"
  echo "==> Default config created at $CONFIG_DIR/nexus-bridge.json"
fi

# Install systemd service (if available)
if command -v systemctl &>/dev/null; then
  SERVICE_FILE="/etc/systemd/system/$SERVICE_NAME.service"
  if [ -w /etc/systemd/system ]; then
    sed "s|__INSTALL_DIR__|$INSTALL_DIR|g; s|__CONFIG_DIR__|$CONFIG_DIR|g; s|__USER__|$USER|g" \
      "$SCRIPT_DIR/nexus-bridge.service" > "$SERVICE_FILE"
    systemctl daemon-reload
    echo "==> systemd service installed. Enable with: sudo systemctl enable --now nexus-bridge"
  fi
fi

echo ""
echo "==> NexusBridge installed successfully!"
echo ""
echo "  1. Edit your config:  nano $CONFIG_DIR/nexus-bridge.json"
echo "  2. Start the bridge:  nexus-bridge --config $CONFIG_DIR/nexus-bridge.json"
echo "  3. Or start service:  sudo systemctl start nexus-bridge"
echo ""
echo "  Bridge will listen on port 7474 by default."
