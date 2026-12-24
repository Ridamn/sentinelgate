local key = KEYS[1]
local capacity = tonumber(ARGV[1])
local refill_rate = tonumber(ARGV[2])
local requested = tonumber(ARGV[3]) or 1

local redis_time = redis.call("TIME")
local now_ms = (tonumber(redis_time[1]) * 1000) + math.floor(tonumber(redis_time[2]) / 1000)

if not capacity or not refill_rate or capacity <= 0 or refill_rate <= 0 or requested <= 0 then
    return {0, 0, math.floor(now_ms / 1000) + 1, 1}
end

local data = redis.call("HMGET", key, "tokens", "last_refill")
local tokens = tonumber(data[1])
local last_refill = tonumber(data[2])

if tokens == nil or last_refill == nil then
    tokens = capacity
    last_refill = now_ms
else
    local elapsed_sec = math.max(0, (now_ms - last_refill) / 1000.0)
    tokens = math.min(capacity, tokens + (elapsed_sec * refill_rate))
    last_refill = now_ms
end

local allowed = 0
local retry_after = 0

if tokens >= requested then
    tokens = tokens - requested
    allowed = 1
else
    local deficit = requested - tokens
    retry_after = math.max(1, math.ceil(deficit / refill_rate))
end

local time_to_full = math.ceil((capacity - tokens) / refill_rate)
local reset_epoch = math.floor(now_ms / 1000) + math.max(1, time_to_full)
local ttl_sec = math.max(60, math.ceil((capacity / refill_rate) * 2))

redis.call("HSET", key, "tokens", tokens, "last_refill", last_refill)
redis.call("EXPIRE", key, ttl_sec)

return {allowed, math.floor(tokens), reset_epoch, retry_after}
