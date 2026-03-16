"""
NexusBridge — entry point.

Usage:
  python -m bridge.main                       # uses nexus-bridge.json in cwd
  python -m bridge.main --config /path/to/nexus-bridge.json
  python -m bridge.main --port 7474

Or install with pip and run:
  nexus-bridge
"""

import argparse
import asyncio
import logging

import uvicorn

from .config import load_config
from .gateway import build_app
from .process_pool import ProcessPool

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)


async def main_async(config_path: str, host: str | None, port: int | None) -> None:
    config = load_config(config_path)
    if host:
        config.host = host
    if port:
        config.port = port

    pool = ProcessPool()
    logger.info("Starting %d MCP server(s)...", len(config.servers))
    await pool.start_all(config.servers)

    app = build_app(pool)

    server_config = uvicorn.Config(
        app,
        host=config.host,
        port=config.port,
        log_level="warning",
    )
    server = uvicorn.Server(server_config)

    logger.info("NexusBridge listening on %s:%d", config.host, config.port)
    try:
        await server.serve()
    finally:
        logger.info("Shutting down...")
        await pool.stop_all()


def main() -> None:
    parser = argparse.ArgumentParser(description="NexusBridge — VM MCP HTTP gateway")
    parser.add_argument("--config", default="nexus-bridge.json", help="Path to config file")
    parser.add_argument("--host", default=None, help="Override bind host")
    parser.add_argument("--port", type=int, default=None, help="Override port")
    args = parser.parse_args()

    asyncio.run(main_async(args.config, args.host, args.port))


if __name__ == "__main__":
    main()
