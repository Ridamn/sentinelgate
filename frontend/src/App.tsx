import { useCallback, useEffect, useMemo, useState } from "react";
import { RotateCcw, Zap } from "lucide-react";
import { BottomInsights } from "./components/BottomInsights";
import { EventFeed } from "./components/EventFeed";
import { LiveGateHero } from "./components/LiveGateHero";
import { MetricsCards } from "./components/MetricsCards";
import { RulesPanel, type RuleSavePayload } from "./components/RulesPanel";
import { TrafficChart } from "./components/TrafficChart";
import { useTelemetryStream } from "./hooks/useTelemetryStream";
import type { RateLimitRule } from "./types/telemetry";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";

type NavTab = "overview" | "traffic" | "rules";

export function App() {
  const { connected, stats, events, buckets, currentRps, clearLocalFeed, subscribe } =
    useTelemetryStream(`${API_BASE}/stream/events`);

  const [rules, setRules] = useState<RateLimitRule[]>([]);
  const [selectedRuleId, setSelectedRuleId] = useState<string | null>(null);
  const [bursting, setBursting] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>("overview");

  const avgLatencyMs = useMemo(() => {
    if (events.length === 0) return 0;
    const sum = events.reduce((acc, ev) => acc + ev.latency_ms, 0);
    return sum / events.length;
  }, [events]);

  const latestEvent = events.length > 0 ? events[0] : null;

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

  const handleSaveRule = async (payload: RuleSavePayload) => {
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

  const handleNavClick = (tab: NavTab) => {
    setActiveTab(tab);
    const el = document.getElementById(tab);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className="min-h-screen bg-[#08080A] px-3 py-4 text-zinc-100 sm:px-5">
      <div className="mx-auto max-w-[1440px] space-y-3">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-white/[0.07] bg-[#111114] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <img
              src="/sentinelgate-mark.png"
              alt="SentinelGate"
              className="h-9 w-9 shrink-0 object-contain"
            />
            <span className="text-base font-bold tracking-tight text-zinc-50">
              SentinelGate
            </span>
          </div>

          <nav className="order-3 flex w-full items-center justify-center gap-1 rounded-full border border-white/[0.07] bg-[#17171B] p-1 sm:order-2 sm:w-auto">
            {(
              [
                { id: "overview", label: "Overview" },
                { id: "traffic", label: "Traffic" },
                { id: "rules", label: "Rules" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleNavClick(tab.id)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  activeTab === tab.id
                    ? "bg-white text-zinc-950 shadow-sm"
                    : "text-zinc-400 hover:text-zinc-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          <div className="order-2 flex items-center gap-2 sm:order-3">
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-semibold ${
                connected
                  ? "border-[#22C98A]/25 bg-[#22C98A]/10 text-[#22C98A]"
                  : "border-[#F5B83D]/25 bg-[#F5B83D]/10 text-[#F5B83D]"
              }`}
            >
              <span className="relative flex h-2 w-2">
                {connected && (
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#22C98A] opacity-75" />
                )}
                <span
                  className={`relative inline-flex h-2 w-2 rounded-full ${
                    connected ? "bg-[#22C98A]" : "bg-[#F5B83D]"
                  }`}
                />
              </span>
              {connected ? "Live" : "Reconnecting"}
            </span>

            <button
              type="button"
              onClick={handleSendBurst}
              disabled={bursting}
              className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold text-zinc-950 transition hover:brightness-110 disabled:opacity-50"
              style={{
                background: "linear-gradient(135deg, #12D6F0 0%, #22C98A 100%)",
                boxShadow: "0 6px 24px -6px rgba(18, 214, 240, 0.55)",
              }}
            >
              <Zap className="h-3.5 w-3.5" />
              {bursting ? "Sending..." : "Send Burst (15 req)"}
            </button>

            <button
              type="button"
              onClick={handleResetMetrics}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#17171B] px-3.5 py-1.5 text-xs font-semibold text-zinc-300 transition hover:border-white/[0.16] hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Metrics
            </button>
          </div>
        </header>

        <LiveGateHero
          stats={stats}
          latestEvent={latestEvent}
          avgLatencyMs={avgLatencyMs}
          hasEvents={events.length > 0}
          rules={rules}
          selectedRuleId={selectedRuleId ?? rules[0]?.rule_id ?? null}
          onSelectRule={(id) => {
            setSelectedRuleId(id);
            setActiveTab("rules");
          }}
          subscribe={subscribe}
        />

        <section id="overview" className="px-1 pt-1">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">
            Gateway Overview
          </h1>
        </section>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-9">
            <MetricsCards
              stats={stats}
              currentRps={currentRps}
              avgLatencyMs={avgLatencyMs}
              hasEvents={events.length > 0}
            />
            <TrafficChart data={buckets} stats={stats} currentRps={currentRps} />
          </div>

          <div className="lg:col-span-3">
            <RulesPanel
              rules={rules}
              selectedRuleId={selectedRuleId ?? rules[0]?.rule_id ?? null}
              onSaveRule={handleSaveRule}
              onDeleteRule={handleDeleteRule}
            />
          </div>
        </div>

        <BottomInsights stats={stats} events={events} />

        <EventFeed events={events} />
      </div>
    </div>
  );
}

export default App;
