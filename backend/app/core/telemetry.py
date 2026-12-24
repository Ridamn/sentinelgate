import json
import time
from typing import Any
from app.core.redis_client import RedisManager


class TelemetryPublisher:
    def __init__(
        self,
        redis_manager: RedisManager,
        channel: str,
        stats_hash_key: str,
    ) -> None:
        self._redis = redis_manager
        self._channel = channel
        self._stats_key = stats_hash_key

    async def publish_event(
        self,
        *,
        client_id: str,
        path: str,
        method: str,
        allowed: bool,
        status_code: int,
        algorithm: str,
        remaining: int,
        limit: int,
        latency_ms: float,
        rule_id: str,
    ) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "timestamp": time.time(),
            "client_id": client_id,
            "path": path,
            "method": method,
            "allowed": allowed,
            "status_code": status_code,
            "algorithm": algorithm,
            "remaining": remaining,
            "limit": limit,
            "latency_ms": round(latency_ms, 2),
            "rule_id": rule_id,
        }

        try:
            client = self._redis.client
            pipe = client.pipeline(transaction=False)
            pipe.hincrby(self._stats_key, "total_requests", 1)
            pipe.hincrby(self._stats_key, "allowed_requests" if allowed else "blocked_requests", 1)
            pipe.publish(self._channel, json.dumps(payload))
            await pipe.execute()
        except Exception:
            pass

        return payload

    async def get_stats(self) -> dict[str, int]:
        try:
            raw = await self._redis.client.hgetall(self._stats_key)
        except Exception:
            raw = {}
        total = int(raw.get("total_requests", 0))
        allowed = int(raw.get("allowed_requests", 0))
        blocked = int(raw.get("blocked_requests", 0))
        return {
            "total_requests": total,
            "allowed_requests": allowed,
            "blocked_requests": blocked,
        }

    async def reset_stats(self) -> None:
        await self._redis.client.delete(self._stats_key)
