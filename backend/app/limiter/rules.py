import json
from typing import Literal
from pydantic import BaseModel, Field, model_validator
from app.config import Settings
from app.core.redis_client import RedisManager

AlgorithmType = Literal["token_bucket", "sliding_window"]


class RateLimitRule(BaseModel):
    rule_id: str = Field(min_length=1, max_length=64)
    path_prefix: str = Field(default="/proxy", min_length=1)
    algorithm: AlgorithmType = Field(default="token_bucket")
    limit: int = Field(default=100, ge=1)
    window_seconds: int = Field(default=60, ge=1)
    burst_capacity: int | None = Field(default=None, ge=1)
    refill_rate: float | None = Field(default=None, gt=0)
    enabled: bool = Field(default=True)
    description: str = Field(default="")

    @model_validator(mode="after")
    def populate_token_bucket_defaults(self) -> "RateLimitRule":
        if not self.path_prefix.startswith("/"):
            self.path_prefix = f"/{self.path_prefix}"
        if self.burst_capacity is None:
            self.burst_capacity = self.limit
        if self.refill_rate is None:
            self.refill_rate = round(self.limit / self.window_seconds, 4)
        return self


class RuleStore:
    def __init__(self, redis_manager: RedisManager, settings: Settings) -> None:
        self._redis = redis_manager
        self._hash_key = settings.rules_hash_key
        self._default_rule = RateLimitRule(
            rule_id="default",
            path_prefix="/proxy",
            algorithm="sliding_window"
            if settings.default_algorithm == "sliding_window"
            else "token_bucket",
            limit=settings.default_limit,
            window_seconds=settings.default_window_seconds,
            burst_capacity=settings.default_burst_capacity,
            refill_rate=settings.default_refill_rate,
            enabled=True,
            description="Default global gateway rate limit rule",
        )

    @property
    def default_rule(self) -> RateLimitRule:
        return self._default_rule

    async def seed_default_rule(self) -> None:
        try:
            exists = await self._redis.client.hexists(self._hash_key, self._default_rule.rule_id)
            if not exists:
                await self.upsert_rule(self._default_rule)
        except Exception:
            pass

    async def list_rules(self) -> list[RateLimitRule]:
        try:
            raw_map = await self._redis.client.hgetall(self._hash_key)
        except Exception:
            return [self._default_rule]

        rules: list[RateLimitRule] = []
        for raw_json in raw_map.values():
            try:
                rules.append(RateLimitRule.model_validate_json(raw_json))
            except Exception:
                continue

        if not rules:
            return [self._default_rule]

        return sorted(rules, key=lambda r: (-len(r.path_prefix), r.rule_id))

    async def get_rule(self, rule_id: str) -> RateLimitRule | None:
        raw_json = await self._redis.client.hget(self._hash_key, rule_id)
        if not raw_json:
            return None
        return RateLimitRule.model_validate_json(raw_json)

    async def upsert_rule(self, rule: RateLimitRule) -> RateLimitRule:
        await self._redis.client.hset(
            self._hash_key,
            rule.rule_id,
            json.dumps(rule.model_dump()),
        )
        return rule

    async def delete_rule(self, rule_id: str) -> bool:
        deleted = await self._redis.client.hdel(self._hash_key, rule_id)
        return bool(deleted)

    async def match_rule(self, path: str) -> RateLimitRule:
        rules = await self.list_rules()
        for rule in rules:
            if not rule.enabled:
                continue
            if path.startswith(rule.path_prefix):
                return rule
        return self._default_rule
