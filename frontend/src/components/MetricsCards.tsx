import { Activity, CheckCircle2, Gauge, ShieldAlert } from "lucide-react";
import type { GatewayStats } from "../types/telemetry";

interface MetricsCardsProps {
  stats: GatewayStats;
  currentRps: number;
  activeRules: number;
}

export function MetricsCards({ stats, currentRps, activeRules }: MetricsCardsProps) {
  const blockRate =
    stats.total_requests > 0
      ? ((stats.blocked_requests / stats.total_requests) * 100).toFixed(1)
      : "0.0";

  const cards = [
    {
      label: "Live Throughput",
      value: `${currentRps} req/s`,
      sub: `${activeRules} active rule${activeRules === 1 ? "" : "s"}`,
      icon: Gauge,
      accent: "text-cyan-400 bg-cyan-500/10 border-cyan-500/20",
    },
    {
      label: "Total Requests",
      value: stats.total_requests.toLocaleString(),
      sub: "Processed by gateway",
      icon: Activity,
      accent: "text-indigo-400 bg-indigo-500/10 border-indigo-500/20",
    },
    {
      label: "Allowed",
      value: stats.allowed_requests.toLocaleString(),
      sub: "Forwarded to upstream",
      icon: CheckCircle2,
      accent: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
    },
    {
      label: "Blocked (429)",
      value: stats.blocked_requests.toLocaleString(),
      sub: `${blockRate}% block rate`,
      icon: ShieldAlert,
      accent: "text-rose-400 bg-rose-500/10 border-rose-500/20",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 backdrop-blur"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                {card.label}
              </span>
              <div className={`rounded-lg border p-2 ${card.accent}`}>
                <Icon className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 text-2xl font-semibold tracking-tight text-slate-50">
              {card.value}
            </div>
            <div className="mt-1 text-xs text-slate-400">{card.sub}</div>
          </div>
        );
      })}
    </div>
  );
}
