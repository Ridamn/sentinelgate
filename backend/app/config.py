from functools import lru_cache
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    redis_url: str = Field(default="redis://localhost:6379/0")
    gateway_host: str = Field(default="0.0.0.0")
    gateway_port: int = Field(default=8000)
    upstream_base_url: str = Field(default="http://localhost:9000")
    default_algorithm: str = Field(default="token_bucket")
    default_limit: int = Field(default=100, ge=1)
    default_window_seconds: int = Field(default=60, ge=1)
    default_burst_capacity: int = Field(default=100, ge=1)
    default_refill_rate: float = Field(default=1.6667, gt=0)
    telemetry_channel: str = Field(default="sentinelgate:telemetry")
    rules_hash_key: str = Field(default="sentinelgate:rules")
    stats_hash_key: str = Field(default="sentinelgate:stats")
    fail_open: bool = Field(default=True)
    cors_origins: str = Field(default="http://localhost:5173,http://127.0.0.1:5173")
    admin_api_key: str = Field(default="")
    proxy_timeout_seconds: float = Field(default=15.0, gt=0)
    trusted_proxies: str = Field(default="")

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def trusted_proxy_set(self) -> frozenset[str]:
        return frozenset(ip.strip() for ip in self.trusted_proxies.split(",") if ip.strip())


@lru_cache
def get_settings() -> Settings:
    return Settings()
