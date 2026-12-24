from contextlib import asynccontextmanager
import httpx
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api import admin, proxy, stream
from app.config import Settings, get_settings
from app.core.redis_client import RedisManager
from app.core.telemetry import TelemetryPublisher
from app.limiter.algorithms import RateLimiter
from app.limiter.middleware import RateLimitMiddleware
from app.limiter.rules import RuleStore


def create_app(
    settings: Settings | None = None,
    redis_manager: RedisManager | None = None,
    http_client: httpx.AsyncClient | None = None,
) -> FastAPI:
    app_settings = settings or get_settings()
    app_redis = redis_manager or RedisManager(app_settings.redis_url)
    owns_redis = redis_manager is None
    owns_http = http_client is None

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        if owns_redis:
            try:
                await app_redis.connect()
            except Exception:
                pass

        app.state.settings = app_settings
        app.state.redis_manager = app_redis
        app.state.rule_store = RuleStore(app_redis, app_settings)
        app.state.limiter = RateLimiter(app_redis, fail_open=app_settings.fail_open)
        app.state.telemetry = TelemetryPublisher(
            app_redis,
            channel=app_settings.telemetry_channel,
            stats_hash_key=app_settings.stats_hash_key,
        )
        app.state.http_client = http_client or httpx.AsyncClient(
            timeout=httpx.Timeout(app_settings.proxy_timeout_seconds),
            follow_redirects=False,
        )

        if await app_redis.ping():
            await app.state.rule_store.seed_default_rule()

        yield

        if owns_http:
            await app.state.http_client.aclose()
        if owns_redis:
            await app_redis.close()

    app = FastAPI(
        title="SentinelGate API Gateway",
        version="1.0.0",
        description="Real-time distributed rate limiter and reverse-proxy API gateway backed by Redis Lua scripts.",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=app_settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
        expose_headers=[
            "X-RateLimit-Limit",
            "X-RateLimit-Remaining",
            "X-RateLimit-Reset",
            "X-RateLimit-Algorithm",
            "X-RateLimit-Rule",
            "X-RateLimit-Degraded",
            "Retry-After",
            "X-Proxied-By",
        ],
    )
    app.add_middleware(RateLimitMiddleware, protected_prefix="/proxy")

    app.include_router(admin.router)
    app.include_router(proxy.router)
    app.include_router(stream.router)

    @app.get("/", tags=["root"])
    async def root() -> dict[str, str]:
        return {
            "service": "SentinelGate",
            "status": "running",
            "docs": "/docs",
        }

    @app.get("/health", tags=["root"])
    async def health() -> dict[str, object]:
        redis_ok = await app.state.redis_manager.ping()
        return {
            "status": "ok" if redis_ok else "degraded",
            "redis": "connected" if redis_ok else "unreachable",
        }

    return app


app = create_app()
