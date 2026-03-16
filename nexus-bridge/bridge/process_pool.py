"""
ProcessPool — manages stdio MCP subprocesses with auto-restart.

Each managed process:
  - Spawns the MCP server command
  - Performs the JSON-RPC MCP handshake (initialize + tools/list)
  - Exposes rpc_call() for arbitrary JSON-RPC requests
  - Auto-restarts on crash (max 5 retries)
"""

import asyncio
import json
import logging
import os
import time
from dataclasses import dataclass, field
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from .config import ServerConfig

logger = logging.getLogger(__name__)

MAX_RESTARTS = 5
RESTART_DELAY = 3.0  # seconds


@dataclass
class ProcessInfo:
    server_id: str
    name: str
    running: bool
    pid: int | None
    restart_count: int
    uptime_seconds: float
    last_error: str | None
    tools: list[dict]


class ManagedProcess:
    def __init__(self, config: "ServerConfig"):
        self.config = config
        self.proc: asyncio.subprocess.Process | None = None
        self.pending: dict[int, asyncio.Future] = {}
        self._rpc_id = 0
        self._lock = asyncio.Lock()
        self.tools: list[dict] = []
        self.initialized = False
        self.restart_count = 0
        self.last_error: str | None = None
        self._started_at: float = 0.0
        self._reader_task: asyncio.Task | None = None

    async def start(self) -> None:
        env = {**os.environ, **self.config.env}
        self.proc = await asyncio.create_subprocess_exec(
            self.config.command,
            *self.config.args,
            stdin=asyncio.subprocess.PIPE,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.DEVNULL,
            env=env,
        )
        self._started_at = time.time()
        self._reader_task = asyncio.create_task(self._read_loop())
        logger.info("[%s] started pid=%d", self.config.id, self.proc.pid)

        try:
            await self._do_handshake()
            self.initialized = True
            logger.info("[%s] ready — %d tools", self.config.id, len(self.tools))
        except Exception as exc:
            self.last_error = str(exc)
            logger.error("[%s] handshake failed: %s", self.config.id, exc)

    async def restart(self) -> None:
        if self.restart_count >= MAX_RESTARTS:
            logger.error("[%s] max restarts reached", self.config.id)
            return
        await self.stop()
        self.restart_count += 1
        await asyncio.sleep(RESTART_DELAY)
        logger.info("[%s] restarting (attempt %d)", self.config.id, self.restart_count)
        await self.start()

    async def stop(self) -> None:
        self.initialized = False
        if self._reader_task:
            self._reader_task.cancel()
            self._reader_task = None
        # reject all pending
        for fut in self.pending.values():
            if not fut.done():
                fut.set_exception(ConnectionError("Process stopped"))
        self.pending.clear()
        if self.proc and self.proc.returncode is None:
            try:
                self.proc.terminate()
                await asyncio.wait_for(self.proc.wait(), timeout=3.0)
            except Exception:
                self.proc.kill()
        self.proc = None

    async def rpc_call(self, method: str, params: dict) -> dict:
        async with self._lock:
            self._rpc_id += 1
            rpc_id = self._rpc_id

        fut: asyncio.Future = asyncio.get_event_loop().create_future()
        self.pending[rpc_id] = fut

        try:
            await self._write({"jsonrpc": "2.0", "id": rpc_id, "method": method, "params": params})
            return await asyncio.wait_for(fut, timeout=30.0)
        except asyncio.TimeoutError:
            self.pending.pop(rpc_id, None)
            raise TimeoutError(f"MCP timeout waiting for '{method}' response")
        except Exception:
            self.pending.pop(rpc_id, None)
            raise

    async def _do_handshake(self) -> None:
        await self.rpc_call(
            "initialize",
            {
                "protocolVersion": "2024-11-05",
                "capabilities": {"tools": {}},
                "clientInfo": {"name": "nexus-bridge", "version": "1.0.0"},
            },
        )
        # Notification — no response expected
        await self._write(
            {"jsonrpc": "2.0", "method": "notifications/initialized", "params": {}}
        )
        result = await self.rpc_call("tools/list", {})
        self.tools = result.get("tools", [])

    async def _write(self, obj: dict) -> None:
        assert self.proc and self.proc.stdin
        line = (json.dumps(obj) + "\n").encode()
        self.proc.stdin.write(line)
        await self.proc.stdin.drain()

    async def _read_loop(self) -> None:
        assert self.proc and self.proc.stdout
        try:
            while True:
                line = await self.proc.stdout.readline()
                if not line:
                    break
                self._handle_line(line.decode())
        except asyncio.CancelledError:
            pass
        except Exception as exc:
            logger.warning("[%s] read loop error: %s", self.config.id, exc)
        finally:
            # process exited — schedule restart
            if self.initialized:
                self.last_error = "Process exited unexpectedly"
                asyncio.create_task(self.restart())

    def _handle_line(self, line: str) -> None:
        line = line.strip()
        if not line:
            return
        try:
            msg = json.loads(line)
        except json.JSONDecodeError:
            return

        rpc_id = msg.get("id")
        if rpc_id is None:
            return  # notification

        fut = self.pending.pop(rpc_id, None)
        if not fut or fut.done():
            return

        if "error" in msg:
            fut.set_exception(RuntimeError(msg["error"].get("message", "MCP error")))
        else:
            fut.set_result(msg.get("result", {}))

    def info(self) -> ProcessInfo:
        return ProcessInfo(
            server_id=self.config.id,
            name=self.config.name,
            running=self.proc is not None and self.proc.returncode is None,
            pid=self.proc.pid if self.proc else None,
            restart_count=self.restart_count,
            uptime_seconds=time.time() - self._started_at if self._started_at else 0.0,
            last_error=self.last_error,
            tools=self.tools,
        )


class ProcessPool:
    def __init__(self) -> None:
        self._processes: dict[str, ManagedProcess] = {}

    async def start_all(self, configs: list["ServerConfig"]) -> None:
        await asyncio.gather(
            *(self._start_one(cfg) for cfg in configs), return_exceptions=True
        )

    async def _start_one(self, config: "ServerConfig") -> None:
        proc = ManagedProcess(config)
        self._processes[config.id] = proc
        await proc.start()

    async def stop_all(self) -> None:
        await asyncio.gather(*(p.stop() for p in self._processes.values()))

    def get(self, server_id: str) -> ManagedProcess | None:
        return self._processes.get(server_id)

    def all_info(self) -> list[ProcessInfo]:
        return [p.info() for p in self._processes.values()]
