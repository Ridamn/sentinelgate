local key = KEYS[1]
local limit = tonumber(ARGV[1])
local window_ms = tonumber(ARGV[2])
local member = ARGV[3]

local redis_time = redis.call("TIME")
local now_ms = (tonumber(redis_time[1]) * 1000) + math.floor(tonumber(redis_time[2]) / 1000)

if not limit or not window_ms or not member or limit <= 0 or window_ms <= 0 then
    return {0, 0, math.floor(now_ms / 1000) + 1, 1}
end

local window_start = now_ms - window_ms
redis.call("ZREMRANGEBYSCORE", key, "-inf", window_start)

local count = redis.call("ZCARD", key)
local allowed = 0
local remaining = 0
local retry_after = 0
local reset_epoch = math.ceil((now_ms + window_ms) / 1000.0)

if count < limit then
    redis.call("ZADD", key, now_ms, member)
    redis.call("PEXPIRE", key, window_ms + 1000)
    allowed = 1
    remaining = limit - count - 1
else
    local oldest = redis.call("ZRANGE", key, 0, 0, "WITHSCORES")
    if #oldest >= 2 then
        local oldest_ms = tonumber(oldest[2])
        local wait_ms = math.max(1, (oldest_ms + window_ms) - now_ms)
        retry_after = math.ceil(wait_ms / 1000.0)
        reset_epoch = math.ceil((oldest_ms + window_ms) / 1000.0)
    else
        retry_after = math.max(1, math.ceil(window_ms / 1000.0))
    end
end

return {allowed, remaining, reset_epoch, retry_after}
