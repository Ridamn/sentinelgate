# SentinelGate — Requirements

## Functional Requirements
- [ ] `RL-01`: Atomic Token Bucket Lua script (`backend/app/lua/token_bucket.lua`) returning allowed flag, remaining tokens, reset epoch, and retry-after seconds.
- [ ] `RL-02`: Atomic Sliding Window Lua script (`backend/app/lua/sliding_window.lua`) using Redis sorted sets (`ZSET`) for exact sliding window enforcement.
- [ ] `RL-03`: Rate limiter engine (`algorithms.py`) supporting `EVALSHA` with automatic `NOSCRIPT` reload.
- [ ] `RL-04`: Dynamic rule store (`rules.py`) persisted in Redis Hashes with route-prefix matching and default fallback.
- [ ] `RL-05`: Rate limit middleware (`middleware.py`) extracting client identity (`X-API-Key`, `X-Forwarded-For`, or remote IP) and setting standard headers.
- [ ] `PX-01`: Async reverse proxy (`proxy.py`) forwarding `/proxy/{path}` to configured upstream.
- [ ] `AD-01`: Admin API (`admin.py`) for CRUD operations on rules, gateway health, and live aggregate counters.
- [ ] `TM-01`: Telemetry publisher (`telemetry.py`) publishing traffic events to Redis Pub/Sub and tracking aggregate counters.
- [ ] `TM-02`: SSE endpoint (`stream.py`) streaming live events with keep-alive heartbeats.
- [ ] `UI-01`: React + TypeScript dashboard displaying real-time RPS, Allowed vs. Blocked charts, rule manager, live request feed, and test traffic burst trigger.

## Non-Functional Requirements
- [ ] `NF-01`: Zero race conditions under concurrent load (Redis single-threaded Lua execution).
- [ ] `NF-02`: Configurable fail-open / fail-closed resilience.
- [ ] `NF-03`: Clean, modular, typed codebase with `Explain.md` kept up to date after every phase.
