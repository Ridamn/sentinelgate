import { Activity, CheckCircle2, ShieldAlert, Timer } from "lucide-react";
import type { GatewayStats } from "../types/telemetry";

interface MetricsCardsProps {
  stats: GatewayStats;
  currentRps: number;
  avgLatencyMs: number;
  hasEvents: boolean;
}

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}k`;
  return n.toLocaleString();
}

export function MetricsCards({
  stats,
  currentRps,
  avgLatencyMs,
  hasEvents,
}: MetricsCardsProps) {
  const allowRate =
    stats.total_requests > 0
      ? ((stats.allowed_requests / stats.total_requests) * 100).toFixed(1)
      : null;
  const blockRate =
    stats.total_requests > 0
      ? ((stats.blocked_requests / stats.total_requests) * 100).toFixed(1)
      : null;

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <div className="rounded-[18px] border border-white/[0.07] bg-[#111114] p-5 transition-colors hover:border-white/[0.12]">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-medium text-zinc-400">
            <Activity className="h-3.5 w-3.5 text-zinc-500" />
            Total Requests
          </span>
        </div>
        <div className="mt-5 flex items-baseline justify-between gap-2">
          <span className="text-[44px] font-semibold leading-none tracking-tight text-zinc-50 tabular-nums">
            {formatCompact(stats.total_requests)}
          </span>
          <span className="inline-flex shrink-0 items-center rounded-full border border-[#12D6F0]/25 bg-[#12D6F0]/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#12D6F0] tabular-nums">
            {currentRps} rps
          </span>
        </div>
      </div>

      <div className="rounded-[18px] border border-white/[0.07] bg-[#111114] p-5 transition-colors hover:border-white/[0.12]">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-medium text-zinc-400">
            <CheckCircle2 className="h-3.5 w-3.5 text-zinc-500" />
            Allowed
          </span>
        </div>
        <div className="mt-5 flex items-baseline justify-between gap-2">
          <span className="text-[44px] font-semibold leading-none tracking-tight text-zinc-50 tabular-nums">
            {formatCompact(stats.allowed_requests)}
          </span>
          <span className="inline-flex shrink-0 items-center rounded-full border border-[#22C98A]/25 bg-[#22C98A]/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#22C98A] tabular-nums">
            {allowRate !== null ? `${allowRate}%` : "2xx"}
          </span>
        </div>
      </div>

      <div className="rounded-[18px] border border-white/[0.07] bg-[#111114] p-5 transition-colors hover:border-white/[0.12]">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-medium text-zinc-400">
            <ShieldAlert className="h-3.5 w-3.5 text-zinc-500" />
            Blocked
          </span>
        </div>
        <div className="mt-5 flex items-baseline justify-between gap-2">
          <span className="text-[44px] font-semibold leading-none tracking-tight text-zinc-50 tabular-nums">
            {formatCompact(stats.blocked_requests)}
          </span>
          <span className="inline-flex shrink-0 items-center rounded-full border border-[#F0445A]/25 bg-[#F0445A]/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#F0445A] tabular-nums">
            {blockRate !== null ? `${blockRate}%` : "429"}
          </span>
        </div>
      </div>

      <div className="rounded-[18px] border border-white/[0.07] bg-[#111114] p-5 transition-colors hover:border-white/[0.12]">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-medium text-zinc-400">
            <Timer className="h-3.5 w-3.5 text-zinc-500" />
            Avg Latency
          </span>
        </div>
        <div className="mt-5 flex items-baseline justify-between gap-2">
          <span className="text-[44px] font-semibold leading-none tracking-tight text-zinc-50 tabular-nums">
            {hasEvents ? avgLatencyMs.toFixed(0) : "—"}
          </span>
          <span className="inline-flex shrink-0 items-center rounded-full border border-[#F5B83D]/25 bg-[#F5B83D]/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#F5B83D] tabular-nums">
            {hasEvents ? `${avgLatencyMs.toFixed(1)} ms` : "Lua"}
          </span>
        </div>
      </div>
    </div>
  );
}
