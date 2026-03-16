"""
FastAPI routes for NexusBridge.

Endpoints:
  GET  /health                     — bridge + server status
  GET  /servers                    — list servers with tools
  POST /call/{server_id}           — call a tool on a server
  POST /servers/{server_id}/restart — restart a crashed server
"""

import logging
import time

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .process_pool import ProcessPool

logger = logging.getLogger(__name__)

START_TIME = time.time()


def build_app(pool: ProcessPool) -> FastAPI:
    app = FastAPI(title="NexusBridge", version="1.0.0")

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/health")
    async def health():
        infos = pool.all_info()
        return {
            "status": "ok",
            "version": "1.0.0",
            "uptime_seconds": round(time.time() - START_TIME),
            "servers": [
                {
                    "id": i.server_id,
                    "name": i.name,
                    "running": i.running,
                    "pid": i.pid,
                    "restarts": i.restart_count,
                    "last_error": i.last_error,
                }
                for i in infos
            ],
        }

    @app.get("/servers")
    async def list_servers():
        infos = pool.all_info()
        return [
            {
                "id": i.server_id,
                "name": i.name,
                "running": i.running,
                "tools": i.tools,
                "endpoint_call": f"/call/{i.server_id}",
            }
            for i in infos
        ]

    @app.post("/call/{server_id}")
    async def call_tool(server_id: str, request: Request):
        proc = pool.get(server_id)
        if not proc:
            raise HTTPException(status_code=404, detail=f"Server '{server_id}' not found")
        if not proc.initialized:
            raise HTTPException(status_code=503, detail=f"Server '{server_id}' not ready")

        body = await request.json()
        tool_name: str = body.get("tool")
        args: dict = body.get("args", {})

        if not tool_name:
            raise HTTPException(status_code=400, detail="'tool' field required")

        try:
            result = await proc.rpc_call("tools/call", {"name": tool_name, "arguments": args})
            return JSONResponse({"result": result})
        except TimeoutError as exc:
            raise HTTPException(status_code=504, detail=str(exc))
        except Exception as exc:
            logger.error("Tool call error [%s/%s]: %s", server_id, tool_name, exc)
            raise HTTPException(status_code=500, detail=str(exc))

    @app.post("/servers/{server_id}/restart")
    async def restart_server(server_id: str):
        proc = pool.get(server_id)
        if not proc:
            raise HTTPException(status_code=404, detail=f"Server '{server_id}' not found")
        await proc.restart()
        return {"status": "restarting", "server_id": server_id}

    return app
