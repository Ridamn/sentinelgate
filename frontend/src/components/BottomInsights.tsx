import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import type { GatewayStats, TelemetryEvent } from "../types/telemetry";

interface BottomInsightsProps {
  stats: GatewayStats;
  latestEvent: TelemetryEvent | null;
}

export function BottomInsights({ stats, latestEvent }: BottomInsightsProps) {
  const total = stats.total_requests;
  const allowPct = total > 0 ? (stats.allowed_requests / total) * 100 : 0;
  const blockPct = total > 0 ? (stats.blocked_requests / total) * 100 : 0;

  const summaryText =
    total === 0
      ? "No gateway traffic recorded yet. Send a burst to observe live enforcement."
      : blockPct > 0
        ? `${blockPct.toFixed(1)}% of requests were blocked by active rate limits.`
        : `100% of ${total.toLocaleString()} requests were allowed through the gateway.`;

  const donutData =
    total > 0
      ? [
          { name: "Allowed", value: stats.allowed_requests, color: "#22C98A" },
          { name: "Blocked", value: stats.blocked_requests, color: "#F0445A" },
        ]
      : [{ name: "Empty", value: 1, color: "rgba(255,255,255,0.06)" }];

  const hasQuota = latestEvent !== null && latestEvent.limit > 0;
  const quotaPct = hasQuota
    ? Math.max(0, Math.min(100, (latestEvent.remaining / latestEvent.limit) * 100))
    : 0;

  const gaugeSegments = 16;
  const activeGaugeSegments = hasQuota ? Math.round((quotaPct / 100) * gaugeSegments) : 0;

  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
      <div
        className="flex flex-col justify-between rounded-[18px] border border-white/[0.12] p-6 text-[#061316]"
        style={{
          background: "linear-gradient(135deg, #12D6F0 0%, #22C98A 100%)",
          boxShadow: "0 18px 45px -25px rgba(18, 214, 240, 0.55)",
        }}
      >
        <div>
          <span className="inline-flex items-center rounded-full bg-black/15 px-3 py-1 text-[11px] font-semibold text-zinc-950 backdrop-blur-sm">
            Live Summary
          </span>
          <p className="mt-5 text-[22px] font-bold leading-snug tracking-tight text-zinc-950">
            {summaryText}
          </p>
        </div>

        <div className="mt-6 flex items-center gap-1.5">
          {Array.from({ length: 10 }, (_, i) => {
            const filled = total > 0 ? i < Math.round((allowPct / 100) * 10) : false;
            return (
              <div
                key={i}
                className="h-5 flex-1 rounded-[5px] transition-all duration-300"
                style={{
                  backgroundColor: filled ? "rgba(6, 19, 22, 0.85)" : "rgba(6, 19, 22, 0.16)",
                }}
              />
            );
          })}
        </div>
      </div>

      <div className="flex flex-col justify-between rounded-[18px] border border-white/[0.07] bg-[#111114] p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-100">Traffic Distribution</h2>
          <span className="rounded-full border border-white/[0.07] bg-[#17171B] px-2.5 py-0.5 text-[11px] font-medium text-zinc-400">
            All time
          </span>
        </div>

        <div className="mt-3 grid grid-cols-12 items-center gap-4">
          <div className="relative col-span-5 h-36">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={donutData}
                  dataKey="value"
                  innerRadius="68%"
                  outerRadius="92%"
                  strokeWidth={0}
                  startAngle={90}
                  endAngle={-270}
                  isAnimationActive={false}
                >
                  {donutData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-xl font-bold text-zinc-50 tabular-nums">
                {total.toLocaleString()}
              </span>
              <span className="text-[10px] font-medium text-zinc-500">Total</span>
            </div>
          </div>

          <div className="col-span-7 space-y-3 text-xs">
            <div className="flex items-center justify-between rounded-xl border border-white/[0.05] bg-[#17171B] px-3 py-2.5">
              <span className="flex items-center gap-2 text-zinc-300">
                <span className="h-2.5 w-2.5 rounded-full bg-[#22C98A]" />
                Allowed (2xx)
              </span>
              <span className="font-mono font-semibold text-zinc-100 tabular-nums">
                {total > 0 ? `${allowPct.toFixed(1)}%` : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-white/[0.05] bg-[#17171B] px-3 py-2.5">
              <span className="flex items-center gap-2 text-zinc-300">
                <span className="h-2.5 w-2.5 rounded-full bg-[#F0445A]" />
                Blocked (429)
              </span>
              <span className="font-mono font-semibold text-zinc-100 tabular-nums">
                {total > 0 ? `${blockPct.toFixed(1)}%` : "—"}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col justify-between rounded-[18px] border border-white/[0.07] bg-[#111114] p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-100">Remaining Quota</h2>
          <span className="rounded-full border border-white/[0.07] bg-[#17171B] px-2.5 py-0.5 font-mono text-[10px] font-medium text-zinc-400">
            {hasQuota ? latestEvent.rule_id : "No event"}
          </span>
        </div>

        <div className="relative mx-auto mt-2 flex w-full max-w-[270px] flex-col items-center">
          <svg viewBox="0 0 260 142" className="w-full overflow-visible">
            {Array.from({ length: gaugeSegments }, (_, idx) => {
              const angleDeg = 180 - (idx / (gaugeSegments - 1)) * 180;
              const angleRad = (angleDeg * Math.PI) / 180;
              const cx = 130;
              const cy = 128;
              const outerR = 112;
              const innerR = 82;
              const x1 = cx + innerR * Math.cos(angleRad);
              const y1 = cy - innerR * Math.sin(angleRad);
              const x2 = cx + outerR * Math.cos(angleRad);
              const y2 = cy - outerR * Math.sin(angleRad);
              const active = idx < activeGaugeSegments;
              const t = idx / (gaugeSegments - 1);
              const segColor = active
                ? quotaPct <= 15
                  ? "#F0445A"
                  : quotaPct <= 40
                    ? "#F5B83D"
                    : t < 0.5
                      ? "#12D6F0"
                      : "#22C98A"
                : "rgba(255,255,255,0.08)";

              return (
                <line
                  key={idx}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={segColor}
                  strokeWidth={9}
                  strokeLinecap="round"
                />
              );
            })}
          </svg>

          <div className="pointer-events-none absolute bottom-1 flex flex-col items-center">
            <span className="font-mono text-3xl font-bold tracking-tight text-zinc-50 tabular-nums">
              {hasQuota ? `${quotaPct.toFixed(0)}%` : "—"}
            </span>
            <span className="mt-0.5 font-mono text-[11px] text-zinc-500 tabular-nums">
              {hasQuota ? `${latestEvent.remaining}/${latestEvent.limit} left` : "Awaiting event"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
