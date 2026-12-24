import asyncio
import time
from pathlib import Path
from typing import Any
from redis.asyncio import ConnectionPool, Redis
from redis.exceptions import NoScriptError

LUA_DIR = Path(__file__).resolve().parent.parent / "lua"
RECONNECT_COOLDOWN_SECONDS = 5.0


class RedisManager:
    def __init__(self, redis_url: str) -> None:
        self._redis_url = redis_url
        self._pool: ConnectionPool | None = None
        self._client: Redis | None = None
        self._script_shas: dict[str, str] = {}
        self._script_sources: dict[str, str] = {}
        self._reload_lock = asyncio.Lock()
        self._connect_lock = asyncio.Lock()
        self._last_connect_attempt = 0.0
        self._attached = False

    async def connect(self) -> None:
        async with self._connect_lock:
            if self._client is not None:
                return
            self._last_connect_attempt = time.monotonic()
            pool = ConnectionPool.from_url(
                self._redis_url,
                decode_responses=True,
                max_connections=100,
                socket_connect_timeout=2.0,
                socket_timeout=2.0,
            )
            client = Redis(connection_pool=pool)
            try:
                await client.ping()
                self._pool = pool
                self._client = client
                await self.load_lua_scripts()
            except Exception:
                await client.aclose()
                await pool.disconnect()
                raise

    async def ensure_connected(self) -> Redis:
        if self._client is not None:
            return self._client
        if self._attached:
            raise RuntimeError("Attached Redis client is not initialized")
        now = time.monotonic()
        if (now - self._last_connect_attempt) < RECONNECT_COOLDOWN_SECONDS:
            raise ConnectionError("Redis reconnect cooldown active")
        await self.connect()
        if self._client is None:
            raise RuntimeError("Redis client is not initialized")
        return self._client

    async def attach_client(self, client: Redis) -> None:
        self._client = client
        self._attached = True
        await self.load_lua_scripts()

    async def close(self) -> None:
        if self._client is not None:
            await self._client.aclose()
            self._client = None
        if self._pool is not None:
            await self._pool.disconnect()
            self._pool = None

    @property
    def client(self) -> Redis:
        if self._client is None:
            raise RuntimeError("Redis client is not initialized")
        return self._client

    async def ping(self) -> bool:
        try:
            client = await self.ensure_connected()
            return bool(await client.ping())
        except Exception:
            return False

    def _read_script(self, name: str) -> str:
        if name not in self._script_sources:
            path = LUA_DIR / f"{name}.lua"
            if not path.exists():
                raise FileNotFoundError(f"Lua script not found: {path}")
            self._script_sources[name] = path.read_text(encoding="utf-8")
        return self._script_sources[name]

    async def _load_script_locked(self, name: str, stale_sha: str | None = None) -> str:
        async with self._reload_lock:
            current_sha = self._script_shas.get(name)
            if current_sha and current_sha != stale_sha:
                return current_sha
            source = self._read_script(name)
            sha = await self.client.script_load(source)
            self._script_shas[name] = sha
            return sha

    async def load_lua_scripts(self) -> None:
        for name in ("token_bucket", "sliding_window"):
            await self._load_script_locked(name)

    async def eval_script(
        self,
        name: str,
        keys: list[str],
        args: list[Any],
    ) -> list[int]:
        client = await self.ensure_connected()
        sha = self._script_shas.get(name)
        if not sha:
            sha = await self._load_script_locked(name)

        try:
            result = await client.evalsha(sha, len(keys), *keys, *args)
        except NoScriptError:
            sha = await self._load_script_locked(name, stale_sha=sha)
            result = await client.evalsha(sha, len(keys), *keys, *args)

        if not isinstance(result, (list, tuple)) or len(result) != 4:
            raise ValueError(f"Unexpected Lua script response for '{name}': {result!r}")

        return [int(value) for value in result]

    def create_pubsub_client(self) -> Redis:
        return Redis.from_url(
            self._redis_url,
            decode_responses=True,
            socket_connect_timeout=2.0,
        )
