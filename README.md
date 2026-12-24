# SentinelGate

**Real-Time Distributed Rate Limiter & API Gateway** built with FastAPI, Redis 7 Lua scripts (`EVALSHA`), Server-Sent Events (SSE), and a React + TypeScript + Recharts live dashboard.

## Features
- **Atomic Distributed Rate Limiting:** Token Bucket & ZSET Sliding Window implemented as Redis Lua scripts loaded via `SCRIPT LOAD` and executed via `EVALSHA` (with automatic `NOSCRIPT` reload).
- **Dynamic Rule Management:** Hot-reloadable rules stored in Redis Hashes (`/admin/rules`) with longest-prefix matching.
- **Async Reverse Proxy:** High-throughput `httpx` forwarding (`/proxy/*`) with standard `X-RateLimit-*` and `429 Retry-After` headers.
- **Live Telemetry Dashboard:** Redis Pub/Sub → FastAPI SSE (`/stream/events`) → React dashboard displaying real-time RPS, Allowed vs. Blocked charts, rule editor, and request feed.
- **Fail-Open / Fail-Closed Resilience:** Configurable degradation mode if Redis becomes unreachable.

## Quick Start
1. Start Redis, Gateway, and Mock Upstream:
   ```bash
   docker compose up --build -d
   ```
2. Start the live dashboard:
   ```bash
   cd frontend && npm install && npm run dev
   ```
3. Open `http://localhost:5173` and click **Send Burst (15 req)** to see live rate limiting.

## Testing & Benchmarking
```bash
cd backend
pytest -v
python tests/load_test.py --requests 200 --concurrency 25
```

See [Explain.md](./Explain.md) for the complete architecture, folder reference, API contract, and request flow.
