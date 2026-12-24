from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from app.config import Settings
from app.core.redis_client import RedisManager
from app.core.telemetry import TelemetryPublisher
from app.limiter.rules import RateLimitRule, RuleStore

router = APIRouter(prefix="/admin", tags=["admin"])


def verify_admin_key(
    request: Request,
    x_admin_key: str | None = Header(default=None),
) -> None:
    settings: Settings = request.app.state.settings
    if settings.admin_api_key and x_admin_key != settings.admin_api_key:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing X-Admin-Key header",
        )


@router.get("/health")
async def admin_health(request: Request) -> dict[str, object]:
    redis_manager: RedisManager = request.app.state.redis_manager
    settings: Settings = request.app.state.settings
    redis_ok = await redis_manager.ping()
    return {
        "status": "ok" if redis_ok else "degraded",
        "redis": "connected" if redis_ok else "unreachable",
        "fail_open": settings.fail_open,
        "upstream_base_url": settings.upstream_base_url,
    }


@router.get("/rules", response_model=list[RateLimitRule], dependencies=[Depends(verify_admin_key)])
async def list_rules(request: Request) -> list[RateLimitRule]:
    rule_store: RuleStore = request.app.state.rule_store
    return await rule_store.list_rules()


@router.get("/rules/{rule_id}", response_model=RateLimitRule, dependencies=[Depends(verify_admin_key)])
async def get_rule(rule_id: str, request: Request) -> RateLimitRule:
    rule_store: RuleStore = request.app.state.rule_store
    rule = await rule_store.get_rule(rule_id)
    if rule is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Rule not found")
    return rule


@router.post(
    "/rules",
    response_model=RateLimitRule,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(verify_admin_key)],
)
async def create_or_update_rule(rule: RateLimitRule, request: Request) -> RateLimitRule:
    rule_store: RuleStore = request.app.state.rule_store
    return await rule_store.upsert_rule(rule)


@router.put("/rules/{rule_id}", response_model=RateLimitRule, dependencies=[Depends(verify_admin_key)])
async def update_rule(rule_id: str, rule: RateLimitRule, request: Request) -> RateLimitRule:
    rule_store: RuleStore = request.app.state.rule_store
    if rule.rule_id != rule_id:
        rule = rule.model_copy(update={"rule_id": rule_id})
    return await rule_store.upsert_rule(rule)


@router.delete("/rules/{rule_id}", dependencies=[Depends(verify_admin_key)])
async def delete_rule(rule_id: str, request: Request) -> dict[str, object]:
    if rule_id == "default":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete the default rule; update it instead",
        )
    rule_store: RuleStore = request.app.state.rule_store
    deleted = await rule_store.delete_rule(rule_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Rule not found")
    return {"deleted": True, "rule_id": rule_id}


@router.get("/metrics", dependencies=[Depends(verify_admin_key)])
async def get_metrics(request: Request) -> dict[str, object]:
    telemetry: TelemetryPublisher = request.app.state.telemetry
    rule_store: RuleStore = request.app.state.rule_store
    settings: Settings = request.app.state.settings
    redis_manager: RedisManager = request.app.state.redis_manager

    stats = await telemetry.get_stats()
    rules = await rule_store.list_rules()
    redis_ok = await redis_manager.ping()
    return {
        **stats,
        "active_rules": sum(1 for r in rules if r.enabled),
        "total_rules": len(rules),
        "redis_connected": redis_ok,
        "fail_open": settings.fail_open,
        "upstream_base_url": settings.upstream_base_url,
    }


@router.post("/metrics/reset", dependencies=[Depends(verify_admin_key)])
async def reset_metrics(request: Request) -> dict[str, bool]:
    telemetry: TelemetryPublisher = request.app.state.telemetry
    await telemetry.reset_stats()
    return {"reset": True}
