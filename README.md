<div align="center">

<img src="./frontend/public/sentinelgate-mark.png" alt="SentinelGate Logo" width="84" />

# SentinelGate

**Real-Time Distributed API Gateway & Rate Limiter backed by Redis 7 Atomic Lua Scripts**

[![Python](https://img.shields.io/badge/Python-3.11+-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Redis 7](https://img.shields.io/badge/Redis-7-DC382D?style=for-the-badge&logo=redis&logoColor=white)](https://redis.io/)
[![Lua](https://img.shields.io/badge/Lua-EVALSHA-2C2D72?style=for-the-badge&logo=lua&logoColor=white)](https://www.lua.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)

</div>

---

## Live Dashboard Preview

![SentinelGate Dashboard](./docs/dashboard.png)

> **Demo Clip:** Drop a short walkthrough GIF/video at `./docs/demo.gif` and embed it below:
> ```markdown
> ![SentinelGate Demo](./docs/demo.gif)
> ```

---

## Why SentinelGate?

- **Atomic Distributed Rate Limiting:** Implements both **Token Bucket** (`token_bucket.lua`) and **Sliding Window Log** (`sliding_window.lua`) inside Redis Lua scripts, loaded once via `SCRIPT LOAD` and invoked via `EVALSHA` with `NOSCRIPT` auto-reload guarded by an `asyncio.Lock` to prevent thundering herds.
- **Zero Multi-Instance Clock Skew:** Both Lua scripts use Redis's authoritative server clock (`redis.call("TIME")`) rather than gateway host clocks, keeping enforcement consistent across horizontally scaled nodes.
- **Hardened Reverse Proxy:** Enforces `TRUSTED_PROXIES` to block `X-Forwarded-For` spoofing, strips `content-encoding` after `httpx` decompression, dynamically filters RFC 9110 `Connection` hop-by-hop header tokens, and preserves multi-value headers such as multiple `Set-Cookie` lines.
- **Dynamic Rules & Resilience:** Hot-reloadable per-route policies persisted in Redis Hashes with longest-prefix matching, configurable **fail-open / fail-closed** degradation with lazy reconnect backoff, and standard `X-RateLimit-*` + `429 Retry-After` response headers.
- **Real-Time Telemetry:** Non-blocking **Redis Pub/Sub → FastAPI SSE** stream feeding a live React + TypeScript observability console with a GPU-accelerated frosted-glass scanning gate, throughput chart, rule editor, and traffic feed.

---

## Architecture

```mermaid
flowchart LR
    C["Clients"] -->|"HTTP / X-API-Key"| G["SentinelGate Gateway\n(FastAPI + RateLimitMiddleware)"]
    G -->|"EVALSHA (Atomic Lua)\n+ Rule Lookup"| R[("Redis 7\nLua Scripts · Hashes · Pub/Sub")]
    G -->|"Allowed (2xx)"| U["Upstream Microservice"]
    G -.->|"Blocked (429 + Retry-After)"| C
    R -->|"Pub/Sub Events"| S["FastAPI SSE\n(/stream/events)"]
    S -->|"EventSource Stream"| D["React + TypeScript\nObservability Dashboard"]
```

---

## Measured Concurrency Benchmark

Verified with `backend/tests/load_test.py` against a live gateway + Redis 7 instance proxying to external `httpbin.org`:

| Metric | Result |
|--------|--------|
| **Total Requests** | `200` |
| **Concurrent Workers** | `25` |
| **Total Duration** | `3.092 s` |
| **Throughput** | `64.7 req/s` |
| **Allowed (`2xx`)** | `67` |
| **Blocked (`429`)** | `133` |
| **Errors** | **`0`** |
| **Latency p50** | `357.88 ms` *(includes external `httpbin.org` RTT)* |
| **Latency p95** | `777.39 ms` |
| **Latency p99** | `798.22 ms` |

---

## Quick Start

### 1. Start Redis 7, Gateway, and Mock Upstream

**Bash / macOS / Linux:**
```bash
cp .env.example .env
docker compose up --build -d
```

**PowerShell (Windows):**
```powershell
Copy-Item .env.example .env
docker compose up --build -d
```

### 2. Start the React Dashboard
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` and click **Send Burst (15 req)** to watch live scanning, allow/block enforcement, and SSE telemetry.

### 3. Run Unit & Integration Tests
```bash
cd backend
pytest -v
```

### 4. Run the Async Load Benchmark
```bash
cd backend
python tests/load_test.py --requests 200 --concurrency 25
```

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/health` | Gateway liveness and Redis connectivity check |
| `ANY` | `/proxy/{path}` | Rate-limited async reverse proxy (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `HEAD`) |
| `GET` | `/admin/rules` | List all rate-limit rules sorted by longest prefix |
| `POST` | `/admin/rules` | Create or upsert a rule in Redis |
| `PUT` | `/admin/rules/{rule_id}` | Update an existing rule |
| `DELETE` | `/admin/rules/{rule_id}` | Delete a non-default rule |
| `GET` | `/admin/metrics` | Aggregate traffic counters, rule counts, and Redis status |
| `POST` | `/admin/metrics/reset` | Reset gateway traffic counters |
| `GET` | `/stream/events` | Server-Sent Events (SSE) live telemetry stream |

---

## Project Documentation

See **[Explain.md](./Explain.md)** for the complete folder tree, file-by-file breakdown, Lua script mechanics, security hardening notes, and response header contract.
