import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { GatewayStats, TrafficBucket } from "../types/telemetry";

interface TrafficChartProps {
  data: TrafficBucket[];
  stats: GatewayStats;
  currentRps: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    value?: number;
    dataKey?: string;
  }>;
  label?: string;
}

function DarkTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  const allowed = payload.find((p) => p.dataKey === "allowed")?.value ?? 0;
  const blocked = payload.find((p) => p.dataKey === "blocked")?.value ?? 0;

  return (
    <div className="rounded-xl border border-white/[0.1] bg-[#17171B]/95 px-3 py-2.5 shadow-2xl backdrop-blur">
      <div className="mb-1.5 flex items-center justify-between gap-5 border-b border-white/[0.07] pb-1">
        <span className="font-mono text-[11px] text-zinc-400 tabular-nums">{label}</span>
        <span className="font-mono text-[11px] font-semibold text-zinc-100 tabular-nums">
          {allowed + blocked} rps
        </span>
      </div>
      <div className="space-y-1 text-xs">
        <div className="flex items-center justify-between gap-6">
          <span className="flex items-center gap-1.5 text-zinc-300">
            <span className="h-2 w-2 rounded-full bg-[#22C98A]" />
            Allowed
          </span>
          <span className="font-mono font-semibold text-[#22C98A] tabular-nums">{allowed}</span>
        </div>
        <div className="flex items-center justify-between gap-6">
          <span className="flex items-center gap-1.5 text-zinc-300">
            <span className="h-2 w-2 rounded-full bg-[#F0445A]" />
            Blocked
          </span>
          <span className="font-mono font-semibold text-[#F0445A] tabular-nums">{blocked}</span>
        </div>
      </div>
    </div>
  );
}

const SEGMENTS = 10;

function SegmentedBar({
  pct,
  activeColor,
}: {
  pct: number;
  activeColor: string;
}) {
  const filled = Math.round((pct / 100) * SEGMENTS);
  return (
    <div className="flex flex-col-reverse gap-1.5">
      {Array.from({ length: SEGMENTS }, (_, i) => (
        <div
          key={i}
          className="h-2.5 w-full rounded-[4px] transition-colors duration-300"
          style={{
            backgroundColor: i < filled ? activeColor : "rgba(255,255,255,0.06)",
            boxShadow: i < filled ? `0 0 10px -3px ${activeColor}` : "none",
          }}
        />
      ))}
    </div>
  );
}

export function TrafficChart({ data, stats, currentRps }: TrafficChartProps) {
  const hasTraffic = data.some((b) => b.allowed > 0 || b.blocked > 0);
  const total = stats.total_requests;
  const allowPct = total > 0 ? (stats.allowed_requests / total) * 100 : 0;
  const blockPct = total > 0 ? (stats.blocked_requests / total) * 100 : 0;

  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
      <div className="rounded-[18px] border border-white/[0.07] bg-[#111114] p-5 lg:col-span-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">Throughput (30s Window)</h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              Live requests per second streamed via SSE
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px]">
            <span className="flex items-center gap-1.5 text-zinc-400">
              <span className="h-2 w-2 rounded-full bg-[#22C98A]" />
              Allowed
            </span>
            <span className="flex items-center gap-1.5 text-zinc-400">
              <span className="h-2 w-2 rounded-full bg-[#F0445A]" />
              Blocked
            </span>
            <span className="rounded-full border border-white/[0.07] bg-[#17171B] px-2.5 py-0.5 font-mono text-zinc-200 tabular-nums">
              {currentRps} rps
            </span>
          </div>
        </div>

        <div className="relative h-[270px] w-full">
          {!hasTraffic && (
            <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center rounded-xl bg-[#111114]/65">
              <span className="rounded-full border border-white/[0.08] bg-[#17171B] px-3.5 py-1 text-xs font-medium text-zinc-400">
                No traffic in the last 30 seconds
              </span>
              <span className="mt-1.5 text-[11px] text-zinc-600">
                Click Send Burst or hit <code className="font-mono text-zinc-500">/proxy/*</code>
              </span>
            </div>
          )}
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 20, right: 10, left: -16, bottom: 2 }}>
              <defs>
                <linearGradient id="sgAllowedFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#22C98A" stopOpacity={0.32} />
                  <stop offset="100%" stopColor="#22C98A" stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="sgBlockedFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F0445A" stopOpacity={0.34} />
                  <stop offset="100%" stopColor="#F0445A" stopOpacity={0.0} />
                </linearGradient>
                <filter id="glowGreen" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="2.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <filter id="glowRed" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="2.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              <CartesianGrid
                strokeDasharray="3 4"
                stroke="rgba(255,255,255,0.06)"
                vertical={false}
              />
              <XAxis
                dataKey="time"
                stroke="#52525b"
                fontSize={10}
                tickLine={false}
                axisLine={false}
                interval="preserveStartEnd"
                className="font-mono"
              />
              <YAxis
                stroke="#52525b"
                fontSize={10}
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
                domain={[0, (dataMax: number) => Math.max(4, Math.ceil(dataMax * 1.25))]}
                className="font-mono"
              />
              <Tooltip
                content={<DarkTooltip />}
                cursor={{ stroke: "rgba(255,255,255,0.14)", strokeDasharray: "3 3" }}
              />
              <Area
                type="monotone"
                dataKey="allowed"
                name="Allowed"
                stroke="#22C98A"
                strokeWidth={2}
                fill="url(#sgAllowedFill)"
                filter="url(#glowGreen)"
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="blocked"
                name="Blocked"
                stroke="#F0445A"
                strokeWidth={2}
                fill="url(#sgBlockedFill)"
                filter="url(#glowRed)"
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="flex flex-col justify-between rounded-[18px] border border-white/[0.07] bg-[#111114] p-5 lg:col-span-4">
        <div>
          <h2 className="text-sm font-semibold text-zinc-100">Rate Comparison</h2>
          <p className="mt-0.5 text-xs text-zinc-500">Allow vs. block split</p>
        </div>

        {total > 0 ? (
          <div className="mt-4 grid grid-cols-2 gap-4">
            <div className="space-y-2.5">
              <div>
                <div className="font-mono text-2xl font-semibold text-zinc-50 tabular-nums">
                  {allowPct.toFixed(1)}%
                </div>
                <div className="text-[11px] font-medium text-zinc-500">Allow rate</div>
              </div>
              <SegmentedBar pct={allowPct} activeColor="#22C98A" />
            </div>

            <div className="space-y-2.5">
              <div>
                <div className="font-mono text-2xl font-semibold text-zinc-50 tabular-nums">
                  {blockPct.toFixed(1)}%
                </div>
                <div className="text-[11px] font-medium text-zinc-500">Block rate</div>
              </div>
              <SegmentedBar pct={blockPct} activeColor="#F0445A" />
            </div>
          </div>
        ) : (
          <div className="my-auto flex flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.08] bg-[#17171B]/60 py-12 text-center">
            <span className="text-xs font-medium text-zinc-400">Waiting for requests</span>
            <span className="mt-1 text-[11px] text-zinc-600">
              Bars appear after traffic arrives
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
