import asyncio
import json
from collections.abc import AsyncGenerator
from fastapi import APIRouter, Request
from fastapi.responses import StreamingResponse
from app.config import Settings
from app.core.redis_client import RedisManager
from app.core.telemetry import TelemetryPublisher

router = APIRouter(prefix="/stream", tags=["telemetry"])


@router.get("/events")
async def stream_events(request: Request) -> StreamingResponse:
    settings: Settings = request.app.state.settings
    redis_manager: RedisManager = request.app.state.redis_manager
    telemetry: TelemetryPublisher = request.app.state.telemetry

    async def event_generator() -> AsyncGenerator[str, None]:
        initial_stats = await telemetry.get_stats()
        yield f"event: stats\ndata: {json.dumps(initial_stats)}\n\n"

        pubsub_client = redis_manager.create_pubsub_client()
        pubsub = pubsub_client.pubsub()
        try:
            await pubsub.subscribe(settings.telemetry_channel)
            while True:
                if await request.is_disconnected():
                    break
                message = await pubsub.get_message(
                    ignore_subscribe_messages=True,
                    timeout=1.0,
                )
                if message and message.get("type") == "message":
                    raw_data = message.get("data")
                    if isinstance(raw_data, str):
                        yield f"event: traffic\ndata: {raw_data}\n\n"
                else:
                    yield ": keepalive\n\n"
                    await asyncio.sleep(0.05)
        except asyncio.CancelledError:
            pass
        except Exception as exc:
            error_payload = json.dumps({"error": str(exc)})
            yield f"event: error\ndata: {error_payload}\n\n"
        finally:
            try:
                await pubsub.unsubscribe(settings.telemetry_channel)
                await pubsub.aclose()
            except Exception:
                pass
            try:
                await pubsub_client.aclose()
            except Exception:
                pass

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
