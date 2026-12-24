import asyncio
import sys
from pathlib import Path
import fakeredis.aioredis
import httpx
import pytest
import pytest_asyncio

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.config import Settings
from app.core.redis_client import RedisManager
from app.limiter.algorithms import RateLimiter
from app.limiter.rules import RateLimitRule, RuleStore
from app.main import create_app


@pytest_asyncio.fixture
async def fake_redis_manager() -> RedisManager:
    fake_client = fakeredis.aioredis.FakeRedis(decode_responses=True)
    manager = RedisManager("redis://localhost:6379/0")
    await manager.attach_client(fake_client)
    yield manager
    await fake_client.aclose()


@pytest.mark.asyncio
async def test_token_bucket_allows_burst_and_blocks_excess(fake_redis_manager: RedisManager) -> None:
    limiter = RateLimiter(fake_redis_manager)
    rule = RateLimitRule(
        rule_id="tb-test",
        path_prefix="/proxy",
        algorithm="token_bucket",
        limit=3,
        window_seconds=60,
        burst_capacity=3,
        refill_rate=1.0,
    )

    results = [await limiter.check("client-1", rule) for _ in range(4)]
    assert [r.allowed for r in results] == [True, True, True, False]
    assert results[0].remaining == 2
    assert results[2].remaining == 0
    assert results[3].retry_after >= 1


@pytest.mark.asyncio
async def test_token_bucket_refills_over_time(fake_redis_manager: RedisManager) -> None:
    limiter = RateLimiter(fake_redis_manager)
    rule = RateLimitRule(
        rule_id="tb-refill",
        path_prefix="/proxy",
        algorithm="token_bucket",
        limit=1,
        window_seconds=1,
        burst_capacity=1,
        refill_rate=4.0,
    )

    first = await limiter.check("client-refill", rule)
    second = await limiter.check("client-refill", rule)
    assert first.allowed is True
    assert second.allowed is False

    await asyncio.sleep(0.35)
    third = await limiter.check("client-refill", rule)
    assert third.allowed is True


@pytest.mark.asyncio
async def test_sliding_window_concurrent_atomicity(fake_redis_manager: RedisManager) -> None:
    limiter = RateLimiter(fake_redis_manager)
    rule = RateLimitRule(
        rule_id="sw-concurrent",
        path_prefix="/proxy",
        algorithm="sliding_window",
        limit=5,
        window_seconds=10,
    )

    results = await asyncio.gather(*(limiter.check("client-race", rule) for _ in range(12)))
    allowed_count = sum(1 for r in results if r.allowed)
    blocked_count = sum(1 for r in results if not r.allowed)

    assert allowed_count == 5
    assert blocked_count == 7


@pytest.mark.asyncio
async def test_rule_store_longest_prefix_match(fake_redis_manager: RedisManager) -> None:
    settings = Settings(default_limit=100, default_window_seconds=60)
    store = RuleStore(fake_redis_manager, settings)
    await store.seed_default_rule()
    await store.upsert_rule(
        RateLimitRule(
            rule_id="orders-strict",
            path_prefix="/proxy/orders",
            algorithm="sliding_window",
            limit=2,
            window_seconds=10,
        )
    )

    matched_orders = await store.match_rule("/proxy/orders/123")
    matched_other = await store.match_rule("/proxy/users")

    assert matched_orders.rule_id == "orders-strict"
    assert matched_other.rule_id == "default"


@pytest.mark.asyncio
async def test_gateway_proxy_and_429_headers(fake_redis_manager: RedisManager) -> None:
    settings = Settings(
        upstream_base_url="http://mock-upstream",
        default_algorithm="sliding_window",
        default_limit=2,
        default_window_seconds=10,
        default_burst_capacity=2,
        default_refill_rate=0.2,
    )

    async def mock_handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"proxied": True, "path": request.url.path})

    mock_http = httpx.AsyncClient(transport=httpx.MockTransport(mock_handler))
    app = create_app(
        settings=settings,
        redis_manager=fake_redis_manager,
        http_client=mock_http,
    )

    async with app.router.lifespan_context(app):
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://gateway",
        ) as client:
            r1 = await client.get("/proxy/hello", headers={"X-API-Key": "tenant-a"})
            r2 = await client.get("/proxy/hello", headers={"X-API-Key": "tenant-a"})
            r3 = await client.get("/proxy/hello", headers={"X-API-Key": "tenant-a"})

            assert r1.status_code == 200
            assert r1.headers.get("X-Proxied-By") == "SentinelGate"
            assert r1.headers.get("X-RateLimit-Remaining") == "1"

            assert r2.status_code == 200
            assert r2.headers.get("X-RateLimit-Remaining") == "0"

            assert r3.status_code == 429
            assert int(r3.headers["Retry-After"]) >= 1

            metrics = await client.get("/admin/metrics")
            assert metrics.status_code == 200
            body = metrics.json()
            assert body["total_requests"] == 3
            assert body["allowed_requests"] == 2
            assert body["blocked_requests"] == 1

    await mock_http.aclose()


@pytest.mark.asyncio
async def test_fail_open_when_redis_unavailable() -> None:
    broken_manager = RedisManager("redis://localhost:6399/0")
    limiter = RateLimiter(broken_manager, fail_open=True)
    rule = RateLimitRule(rule_id="fail-open-rule", path_prefix="/proxy", limit=1, window_seconds=10)

    result = await limiter.check("client-x", rule)
    assert result.allowed is True
    assert result.degraded is True


@pytest.mark.asyncio
async def test_proxy_strips_content_encoding_and_preserves_set_cookie(
    fake_redis_manager: RedisManager,
) -> None:
    settings = Settings(
        upstream_base_url="http://mock-upstream",
        default_limit=10,
        default_window_seconds=60,
        default_burst_capacity=10,
        default_refill_rate=1.0,
    )

    import gzip

    async def mock_handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            content=gzip.compress(b'{"ok":true}'),
            headers=[
                ("Content-Type", "application/json"),
                ("Content-Encoding", "gzip"),
                ("Connection", "X-Hop-Secret"),
                ("X-Hop-Secret", "drop-me"),
                ("Set-Cookie", "a=1; Path=/"),
                ("Set-Cookie", "b=2; Path=/"),
            ],
        )

    mock_http = httpx.AsyncClient(transport=httpx.MockTransport(mock_handler))
    app = create_app(
        settings=settings,
        redis_manager=fake_redis_manager,
        http_client=mock_http,
    )

    async with app.router.lifespan_context(app):
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://gateway",
        ) as client:
            resp = await client.get("/proxy/cookies", headers={"X-API-Key": "cookie-client"})
            assert resp.status_code == 200
            assert "content-encoding" not in resp.headers
            assert "x-hop-secret" not in resp.headers
            assert resp.headers.get_list("set-cookie") == ["a=1; Path=/", "b=2; Path=/"]

    await mock_http.aclose()


@pytest.mark.asyncio
async def test_xff_spoofing_ignored_without_trusted_proxy() -> None:
    from starlette.requests import Request
    from app.limiter.middleware import extract_client_id

    scope = {
        "type": "http",
        "method": "GET",
        "path": "/proxy/test",
        "headers": [(b"x-forwarded-for", b"203.0.113.99")],
        "client": ("10.0.0.5", 50000),
    }
    req = Request(scope)
    assert extract_client_id(req) == "ip:10.0.0.5"
    assert extract_client_id(req, trusted_proxies=frozenset({"10.0.0.5"})) == "ip:203.0.113.99"


@pytest.mark.asyncio
async def test_lua_script_reload_after_flush(fake_redis_manager: RedisManager) -> None:
    await fake_redis_manager.client.script_flush()
    limiter = RateLimiter(fake_redis_manager)
    rule = RateLimitRule(rule_id="reload-test", path_prefix="/proxy", limit=2, window_seconds=10)

    r1 = await limiter.check("reload-client", rule)
    assert r1.allowed is True
    assert r1.degraded is False


@pytest.mark.asyncio
async def test_lua_invalid_args_return_blocked(fake_redis_manager: RedisManager) -> None:
    tb_res = await fake_redis_manager.eval_script("token_bucket", ["bad:tb"], [0, 0, 1])
    sw_res = await fake_redis_manager.eval_script("sliding_window", ["bad:sw"], [0, 0, "m1"])
    assert tb_res[0] == 0
    assert sw_res[0] == 0


@pytest.mark.asyncio
async def test_middleware_prefix_boundary(fake_redis_manager: RedisManager) -> None:
    settings = Settings(
        upstream_base_url="http://mock-upstream",
        default_limit=1,
        default_window_seconds=60,
        default_burst_capacity=1,
        default_refill_rate=0.01,
    )
    mock_http = httpx.AsyncClient(
        transport=httpx.MockTransport(lambda req: httpx.Response(200, json={"ok": True}))
    )
    app = create_app(
        settings=settings,
        redis_manager=fake_redis_manager,
        http_client=mock_http,
    )

    async with app.router.lifespan_context(app):
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://gateway",
        ) as client:
            resp = await client.get("/proxy-other")
            assert resp.status_code == 404
            assert "X-RateLimit-Limit" not in resp.headers

    await mock_http.aclose()
