import httpx
from fastapi import APIRouter, Request, Response
from fastapi.responses import JSONResponse
from app.config import Settings

router = APIRouter(tags=["proxy"])

HOP_BY_HOP_HEADERS = frozenset(
    {
        "connection",
        "keep-alive",
        "proxy-authenticate",
        "proxy-authorization",
        "te",
        "trailers",
        "transfer-encoding",
        "upgrade",
        "host",
        "content-length",
    }
)

RESPONSE_STRIP_HEADERS = HOP_BY_HOP_HEADERS | frozenset({"content-encoding"})


def _connection_tokens(headers: httpx.Headers | object) -> set[str]:
    raw = headers.get("connection", "") if hasattr(headers, "get") else ""
    return {token.strip().lower() for token in raw.split(",") if token.strip()}


def _filter_request_headers(headers: dict[str, str]) -> dict[str, str]:
    lowered = {key.lower(): value for key, value in headers.items()}
    blocked = HOP_BY_HOP_HEADERS | _connection_tokens(lowered)
    return {
        key: value
        for key, value in headers.items()
        if key.lower() not in blocked
    }


def _copy_response_headers(
    upstream_headers: httpx.Headers,
    response: Response,
) -> None:
    blocked = RESPONSE_STRIP_HEADERS | _connection_tokens(upstream_headers)
    for key, value in upstream_headers.multi_items():
        if key.lower() not in blocked:
            response.headers.append(key, value)
    response.headers["X-Proxied-By"] = "SentinelGate"


@router.api_route(
    "/proxy",
    methods=["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"],
)
@router.api_route(
    "/proxy/{path:path}",
    methods=["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"],
)
async def reverse_proxy(request: Request, path: str = "") -> Response:
    settings: Settings = request.app.state.settings
    http_client: httpx.AsyncClient = request.app.state.http_client

    base = settings.upstream_base_url.rstrip("/")
    target_url = f"{base}/{path.lstrip('/')}" if path else base

    forward_headers = _filter_request_headers(dict(request.headers))
    if request.client and request.client.host:
        existing_xff = next(
            (v for k, v in forward_headers.items() if k.lower() == "x-forwarded-for"),
            None,
        )
        forward_headers = {
            k: v for k, v in forward_headers.items() if k.lower() != "x-forwarded-for"
        }
        forward_headers["x-forwarded-for"] = (
            f"{existing_xff}, {request.client.host}" if existing_xff else request.client.host
        )
    forward_headers["x-forwarded-proto"] = request.url.scheme

    body = await request.body()

    try:
        upstream_response = await http_client.request(
            method=request.method,
            url=target_url,
            params=request.query_params,
            headers=forward_headers,
            content=body if body else None,
        )
    except httpx.TimeoutException:
        return JSONResponse(
            status_code=504,
            content={
                "error": "Gateway Timeout",
                "detail": f"Upstream service did not respond within {settings.proxy_timeout_seconds}s",
                "upstream": target_url,
            },
        )
    except httpx.RequestError as exc:
        return JSONResponse(
            status_code=502,
            content={
                "error": "Bad Gateway",
                "detail": f"Failed to reach upstream service: {exc}",
                "upstream": target_url,
            },
        )

    response = Response(
        content=upstream_response.content,
        status_code=upstream_response.status_code,
        media_type=upstream_response.headers.get("content-type"),
    )
    _copy_response_headers(upstream_response.headers, response)
    return response
