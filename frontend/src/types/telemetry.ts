export type AlgorithmType = "token_bucket" | "sliding_window";

export interface TelemetryEvent {
  timestamp: number;
  client_id: string;
  path: string;
  method: string;
  allowed: boolean;
  status_code: number;
  algorithm: AlgorithmType;
  remaining: number;
  limit: number;
  latency_ms: number;
  rule_id: string;
}

export interface GatewayStats {
  total_requests: number;
  allowed_requests: number;
  blocked_requests: number;
}

export interface GatewayMetrics extends GatewayStats {
  active_rules: number;
  total_rules: number;
  redis_connected: boolean;
  fail_open: boolean;
  upstream_base_url: string;
}

export interface RateLimitRule {
  rule_id: string;
  path_prefix: string;
  algorithm: AlgorithmType;
  limit: number;
  window_seconds: number;
  burst_capacity: number;
  refill_rate: number;
  enabled: boolean;
  description: string;
}

export interface TrafficBucket {
  time: string;
  timestamp: number;
  allowed: number;
  blocked: number;
  rps: number;
}
