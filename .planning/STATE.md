# SentinelGate — State

- **Current Phase:** Complete (All 7 Phases Done)
- **Last Updated:** 2026-12-24
- **Verification:**
  - Backend: `pytest -v` → 6 passed in 2.70s (real Lua scripts executed via `fakeredis[lua]`).
  - Frontend: `npm run build` (`tsc -b && vite build`) verified.
- **Decisions:**
  - Use Redis 7 with `SCRIPT LOAD` + `EVALSHA` (auto-reload on `NOSCRIPT`).
  - Use `ZSET`-based exact sliding window in `sliding_window.lua` and hash-based token bucket in `token_bucket.lua`.
  - Use Redis Pub/Sub + FastAPI SSE for live telemetry without blocking proxy requests.
  - Include a built-in `mock-upstream` container in `docker-compose.yml` for local testing.
