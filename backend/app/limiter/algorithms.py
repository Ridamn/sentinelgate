import time
import uuid
from pydantic import BaseModel
from app.core.redis_client import RedisManager
from app.limiter.rules import RateLimitRule


class RateLimitResult(BaseModel):
    allowed: bool
    limit: int
    remaining: int
    reset_epoch: int
    retry_after: int
    algorithm: str
    rule_id: str
    degraded: bool = False


class RateLimiter:
    def __init__(self, redis_manager: RedisManager, fail_open: bool = True) -> None:
        self._redis = redis_manager
        self._fail_open = fail_open

    async def check(self, client_id: str, rule: RateLimitRule) -> RateLimitResult:
        now_ms = int(time.time() * 1000)
        key = f"sentinelgate:rl:{rule.algorithm}:{rule.rule_id}:{client_id}"

        try:
            if rule.algorithm == "token_bucket":
                capacity = rule.burst_capacity or rule.limit
                refill_rate = rule.refill_rate or (rule.limit / rule.window_seconds)
                raw = await self._redis.eval_script(
                    "token_bucket",
                    keys=[key],
                    args=[capacity, refill_rate, 1],
                )
                effective_limit = capacity
            else:
                window_ms = rule.window_seconds * 1000
                member = f"{now_ms}:{uuid.uuid4().hex}"
                raw = await self._redis.eval_script(
                    "sliding_window",
                    keys=[key],
                    args=[rule.limit, window_ms, member],
                )
                effective_limit = rule.limit

            allowed, remaining, reset_epoch, retry_after = raw
            return RateLimitResult(
                allowed=bool(allowed),
                limit=effective_limit,
                remaining=max(0, remaining),
                reset_epoch=reset_epoch,
                retry_after=max(0, retry_after),
                algorithm=rule.algorithm,
                rule_id=rule.rule_id,
            )
        except Exception:
            reset_epoch = int(time.time()) + rule.window_seconds
            return RateLimitResult(
                allowed=self._fail_open,
                limit=rule.limit,
                remaining=rule.limit if self._fail_open else 0,
                reset_epoch=reset_epoch,
                retry_after=0 if self._fail_open else 1,
                algorithm=rule.algorithm,
                rule_id=rule.rule_id,
                degraded=True,
            )
