import { useCallback, useEffect, useState } from "react";
import { Radio, RotateCcw, ShieldCheck, Zap } from "lucide-react";
import { EventFeed } from "./components/EventFeed";
import { MetricsCards } from "./components/MetricsCards";
import { RulesPanel } from "./components/RulesPanel";
import { TrafficChart } from "./components/TrafficChart";
import { useTelemetryStream } from "./hooks/useTelemetryStream";
import type { RateLimitRule } from "./types/telemetry";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";

export function App() {
  const { connected, stats, events, buckets, currentRps, clearLocalFeed } =
    useTelemetryStream(`${API_BASE}/stream/events`);

  const [rules, setRules] = useState<RateLimitRule[]>([]);
  const [bursting, setBursting] = useState(false);

  const fetchRules = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/admin/rules`);
      if (res.ok) {
        const data = (await res.json()) as RateLimitRule[];
        setRules(data);
      }
    } catch {
      // Gateway may not be running yet
    }
  }, []);

  useEffect(() => {
    void fetchRules();
  }, [fetchRules]);

  const handleSaveRule = async (
    payload: Omit<RateLimitRule, "burst_capacity" | "refill_rate">,
  ) => {
    const res = await fetch(`${API_BASE}/admin/rules`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      await fetchRules();
    }
  };

  const handleDeleteRule = async (ruleId: string) => {
    const res = await fetch(`${API_BASE}/admin/rules/${encodeURIComponent(ruleId)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await fetchRules();
    }
  };

  const handleResetMetrics = async () => {
    await fetch(`${API_BASE}/admin/metrics/reset`, { method: "POST" });
    clearLocalFeed();
  };

  const handleSendBurst = async () => {
    setBursting(true);
    try {
      await Promise.allSettled(
        Array.from({ length: 15 }, () =>
          fetch(`${API_BASE}/proxy/health-check`, {
            headers: { "X-API-Key": "dashboard-demo-client" },
          }),
        ),
      );
    } finally {
      setBursting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-10 border-b border-slate-800 bg-slate-950/85 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-slate-50">
                SentinelGate
              </h1>
              <p className="text-xs text-slate-400">
                Distributed Rate Limiter &amp; API Gateway Telemetry
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                connected
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                  : "border-amber-500/30 bg-amber-500/10 text-amber-400"
              }`}
            >
              <Radio className="h-3.5 w-3.5" />
              {connected ? "SSE Live" : "Reconnecting"}
            </span>

            <button
              onClick={handleSendBurst}
              disabled={bursting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-cyan-500 disabled:opacity-50"
            >
              <Zap className="h-3.5 w-3.5" />
              {bursting ? "Sending..." : "Send Burst (15 req)"}
            </button>

            <button
              onClick={handleResetMetrics}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
        <MetricsCards
          stats={stats}
          currentRps={currentRps}
          activeRules={rules.filter((r) => r.enabled).length}
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <TrafficChart data={buckets} />
          </div>
          <div>
            <RulesPanel
              rules={rules}
              onSaveRule={handleSaveRule}
              onDeleteRule={handleDeleteRule}
            />
          </div>
        </div>

        <EventFeed events={events} />
      </main>
    </div>
  );
}

export default App;
