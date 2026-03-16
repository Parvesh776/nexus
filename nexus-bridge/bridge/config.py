import json
import os
from dataclasses import dataclass, field


@dataclass
class ServerConfig:
    id: str
    name: str
    command: str
    args: list[str] = field(default_factory=list)
    env: dict[str, str] = field(default_factory=dict)


@dataclass
class BridgeConfig:
    port: int = 7474
    host: str = "0.0.0.0"
    servers: list[ServerConfig] = field(default_factory=list)


def load_config(path: str = "nexus-bridge.json") -> BridgeConfig:
    if not os.path.exists(path):
        raise FileNotFoundError(f"Config file not found: {path}")

    with open(path) as f:
        data = json.load(f)

    servers = [
        ServerConfig(
            id=s["id"],
            name=s["name"],
            command=s["command"],
            args=s.get("args", []),
            env=s.get("env", {}),
        )
        for s in data.get("servers", [])
    ]

    return BridgeConfig(
        port=data.get("port", 7474),
        host=data.get("host", "0.0.0.0"),
        servers=servers,
    )
