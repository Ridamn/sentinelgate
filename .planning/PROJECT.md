# SentinelGate — Project Context

## Overview
SentinelGate is a lightweight, high-throughput reverse-proxy API Gateway backed by Redis 7 and atomic Lua scripts (`EVALSHA`). It enforces configurable distributed rate-limiting algorithms across multiple gateway instances, proxies allowed requests to upstream microservices, returns standard HTTP `429` headers when blocked, and streams live traffic telemetry to a React dashboard via Redis Pub/Sub and Server-Sent Events (SSE).

## Core Requirements
- **Distributed Atomicity:** Token Bucket and Sliding Window Counter/Log algorithms executed atomically in Redis via Lua scripts loaded with `SCRIPT LOAD` and invoked with `EVALSHA` (with automatic `NOSCRIPT` reload fallback).
- **Reverse Proxy:** Async `httpx` forwarding with hop-by-hop header stripping, forwarded headers, configurable timeout, and upstream error handling.
- **Dynamic Rule Management:** Admin REST API (`/admin/rules`, `/admin/health`, `/admin/metrics`) backed by Redis Hashes so rule updates apply immediately across gateway instances.
- **Real-Time Telemetry:** Non-blocking Redis Pub/Sub event publishing and FastAPI SSE streaming (`/stream/events`) consumed by a React + TypeScript + Recharts dashboard.
- **Standard Rate-Limit Headers:** `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`, `X-RateLimit-Algorithm`, and `Retry-After` on `429 Too Many Requests`.
- **Fail-Open / Fail-Closed:** Configurable behavior (`FAIL_OPEN`) if Redis becomes temporarily unreachable.

## Tech Stack
- Backend: Python 3.11+, FastAPI, Pydantic v2 / `pydantic-settings`, `httpx`, `redis.asyncio`
- Distributed Store: Redis 7 (Docker Compose) + Lua (`EVALSHA`)
- Telemetry: Redis Pub/Sub + SSE (`EventSource`)
- Frontend: React 19, TypeScript, Vite, Tailwind CSS, `lucide-react`, Recharts
- Testing: `pytest`, `pytest-asyncio`, `fakeredis`, async load-test script (`httpx` + `asyncio`)
