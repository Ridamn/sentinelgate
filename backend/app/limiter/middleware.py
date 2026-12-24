import time
from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.responses import Response
from app.core.telemetry import TelemetryPublisher
from app.limiter.algorithms import RateLimiter
from app.limiter.rules import RuleStore

EXEMPT_PREFIXES = ("/admin", "/stream", "/health", "/docs", "/redoc", "/openapi.json")


def extract_client_id(
    request: Request,
    trusted_proxies: frozenset[str] = frozenset(),
) -> str:
    api_key = request.headers.get("x-api-key")
    if api_key and api_key.strip():
        return f"key:{api_key.strip()}"

    peer_host = request.client.host if request.client and request.client.host else ""
    if peer_host and peer_host in trusted_proxies:
        forwarded_for = request.headers.get("x-forwarded-for")
        if forwarded_for:
            first_ip = forwarded_for.split(",")[0].strip()
            if first_ip:
                return f"ip:{first_ip}"

    if peer_host:
        return f"ip:{peer_host}"

    return "ip:unknown"


class RateLimitMiddleware(BaseHTTPMiddleware):
    def __init__(self, app, protected_prefix: str = "/proxy") -> None:
        super().__init__(app)
        self._protected_prefix = protected_prefix.rstrip("/") or "/"

    def _is_protected(self, path: str) -> bool:
        return path == self._protected_prefix or path.startswith(f"{self._protected_prefix}/")

    async def dispatch(
        self,
        request: Request,
        call_next: RequestResponseEndpoint,
    ) -> Response:
        path = request.url.path
        if (
            request.method == "OPTIONS"
            or path.startswith(EXEMPT_PREFIXES)
            or not self._is_protected(path)
        ):
            return await call_next(request)

        limiter: RateLimiter = request.app.state.limiter
        rule_store: RuleStore = request.app.state.rule_store
        telemetry: TelemetryPublisher = request.app.state.telemetry
        settings = request.app.state.settings

        start = time.perf_counter()
        client_id = extract_client_id(request, settings.trusted_proxy_set)
        rule = await rule_store.match_rule(path)
        result = await limiter.check(client_id, rule)

        headers = {
            "X-RateLimit-Limit": str(result.limit),
            "X-RateLimit-Remaining": str(result.remaining),
            "X-RateLimit-Reset": str(result.reset_epoch),
            "X-RateLimit-Algorithm": result.algorithm,
            "X-RateLimit-Rule": result.rule_id,
        }
        if result.degraded:
            headers["X-RateLimit-Degraded"] = "true"

        if not result.allowed:
            headers["Retry-After"] = str(max(1, result.retry_after))
            latency_ms = (time.perf_counter() - start) * 1000
            await telemetry.publish_event(
                client_id=client_id,
                path=path,
                method=request.method,
                allowed=False,
                status_code=429,
                algorithm=result.algorithm,
                remaining=0,
                limit=result.limit,
                latency_ms=latency_ms,
                rule_id=result.rule_id,
            )
            return JSONResponse(
                status_code=429,
                content={
                    "error": "Too Many Requests",
                    "detail": f"Rate limit exceeded for rule '{result.rule_id}'",
                    "algorithm": result.algorithm,
                    "retry_after": max(1, result.retry_after),
                },
                headers=headers,
            )

        response = await call_next(request)
        for header_name, header_value in headers.items():
            response.headers[header_name] = header_value

        latency_ms = (time.perf_counter() - start) * 1000
        await telemetry.publish_event(
            client_id=client_id,
            path=path,
            method=request.method,
            allowed=True,
            status_code=response.status_code,
            algorithm=result.algorithm,
            remaining=result.remaining,
            limit=result.limit,
            latency_ms=latency_ms,
            rule_id=result.rule_id,
        )
        return response
