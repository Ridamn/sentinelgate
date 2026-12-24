import { useEffect, useRef, useState } from "react";
import { Droplets, ShieldCheck } from "lucide-react";
import type { GatewayStats, RateLimitRule, TelemetryEvent } from "../types/telemetry";

interface LiveGateHeroProps {
  stats: GatewayStats;
  latestEvent: TelemetryEvent | null;
  avgLatencyMs: number;
  hasEvents: boolean;
  rules: RateLimitRule[];
  selectedRuleId: string | null;
  onSelectRule: (ruleId: string) => void;
  subscribe: (listener: (event: TelemetryEvent) => void) => () => void;
}

interface AnimatedPacket {
  id: number;
  allowed: boolean;
  yOffset: number;
  delayMs: number;
}

interface BlockRipple {
  id: number;
}

function statusPillClass(code: number): string {
  if (code >= 200 && code < 300) {
    return "border-[#22C98A]/30 bg-[#22C98A]/15 text-[#22C98A]";
  }
  if (code === 429) {
    return "border-[#F0445A]/30 bg-[#F0445A]/15 text-[#F0445A]";
  }
  if (code >= 400 && code < 600) {
    return "border-[#F5B83D]/30 bg-[#F5B83D]/15 text-[#F5B83D]";
  }
  return "border-white/[0.1] bg-white/[0.06] text-zinc-300";
}

export function LiveGateHero({
  stats,
  latestEvent,
  avgLatencyMs,
  hasEvents,
  rules,
  selectedRuleId,
  onSelectRule,
  subscribe,
}: LiveGateHeroProps) {
  const [packets, setPackets] = useState<AnimatedPacket[]>([]);
  const [ripples, setRipples] = useState<BlockRipple[]>([]);
  const [gateFlash, setGateFlash] = useState<"idle" | "allow" | "block">("idle");
  const [ledBlink, setLedBlink] = useState(false);

  const nextIdRef = useRef(1);
  const spawnIdxRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  };

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  useEffect(() => {
    return subscribe((event) => {
      const id = nextIdRef.current++;
      const idx = spawnIdxRef.current++;
      const laneJitter = ((idx % 3) - 1) * 14;
      const delayMs = (idx % 5) * 65;

      setPackets((prev) => [
        ...prev.slice(-26),
        { id, allowed: event.allowed, yOffset: laneJitter, delayMs },
      ]);

      // Shield pulse / barrier evaluation near mid-gate
      schedule(() => {
        setGateFlash(event.allowed ? "allow" : "block");
        if (!event.allowed) {
          const rid = nextIdRef.current++;
          setRipples((prev) => [...prev.slice(-8), { id: rid }]);
          schedule(() => {
            setRipples((prev) => prev.filter((r) => r.id !== rid));
          }, 700);
        } else {
          // Quick LED blink on upstream rack upon absorption
          schedule(() => {
            setLedBlink(true);
            schedule(() => setLedBlink(false), 180);
          }, 560);
        }
        schedule(() => setGateFlash("idle"), 260);
      }, delayMs + 640);

      // Remove finished packet cleanly
      schedule(() => {
        setPackets((prev) => prev.filter((p) => p.id !== id));
      }, delayMs + (event.allowed ? 1600 : 1350));
    });
  }, [subscribe]);

  const hasQuota = latestEvent !== null && latestEvent.limit > 0;
  const quotaPct = hasQuota
    ? Math.max(0, Math.min(100, (latestEvent.remaining / latestEvent.limit) * 100))
    : 0;
  const liquidColor =
    quotaPct <= 15 ? "#F0445A" : quotaPct <= 40 ? "#F5B83D" : "#22C98A";

  const latencyNorm = hasEvents ? Math.min(1, avgLatencyMs / 500) : 0;
  const arcRadius = 52;
  const arcLen = Math.PI * arcRadius;
  const dashOffset = arcLen * (1 - latencyNorm);

  const isBlockFlash = gateFlash === "block";
  const isAllowFlash = gateFlash === "allow";

  return (
    <section className="overflow-hidden rounded-[18px] border border-white/[0.07] bg-[#111114]">
      <div className="relative">
        {/* Subtle ambient radial glow */}
        <div
          className="pointer-events-none absolute inset-0 transition-all duration-300"
          style={{
            background: isBlockFlash
              ? "radial-gradient(circle at 50% 48%, rgba(244, 63, 94, 0.16), rgba(8, 8, 10, 0) 58%)"
              : isAllowFlash
                ? "radial-gradient(circle at 50% 48%, rgba(16, 185, 129, 0.16), rgba(8, 8, 10, 0) 58%)"
                : "radial-gradient(circle at 50% 48%, rgba(34, 211, 238, 0.1), rgba(8, 8, 10, 0) 60%)",
          }}
        />

        {/* Subtle geometric diamond grid background */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              "linear-gradient(135deg, #fff 1px, transparent 1px), linear-gradient(225deg, #fff 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />

        <div className="relative min-h-[278px] w-full px-4 py-3.5 sm:px-5">
          <div className="relative z-10 flex min-h-[250px] flex-col justify-between gap-3 lg:flex-row lg:items-center">
            {/* Floating Left Card: Latest Request */}
            <div className="w-full shrink-0 rounded-[16px] border border-white/[0.09] bg-[#111114]/82 p-4 shadow-2xl backdrop-blur-md lg:w-[250px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Latest Request
                </span>
                {latestEvent ? (
                  <span
                    className={`inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums ${statusPillClass(latestEvent.status_code)}`}
                  >
                    {latestEvent.status_code}
                  </span>
                ) : (
                  <span className="rounded-full border border-white/[0.08] bg-[#17171B] px-2 py-0.5 text-[10px] font-medium text-zinc-500">
                    Idle
                  </span>
                )}
              </div>

              {latestEvent ? (
                <div className="mt-3 space-y-2.5">
                  <div>
                    <div className="truncate font-mono text-xs font-semibold text-zinc-100">
                      <span className="mr-1.5 text-zinc-500">{latestEvent.method}</span>
                      {latestEvent.path}
                    </div>
                    <div className="mt-1 truncate font-mono text-[11px] text-zinc-400">
                      {latestEvent.client_id}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1 text-[11px]">
                    <span className="rounded-full border border-white/[0.08] bg-[#17171B] px-2 py-0.5 font-mono text-[10px] font-medium text-[#12D6F0]">
                      {latestEvent.algorithm === "token_bucket" ? "TOKEN_BUCKET" : "SLIDING_WINDOW"}
                    </span>
                    <span className="font-mono font-semibold text-[#F5B83D] tabular-nums">
                      {latestEvent.latency_ms.toFixed(1)} ms
                    </span>
                  </div>
                </div>
              ) : (
                <div className="mt-3 flex flex-col items-start gap-1 text-xs text-zinc-500">
                  <span className="flex items-center gap-1.5 text-zinc-400">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#12D6F0]" />
                    Gate armed &amp; listening
                  </span>
                  <span className="text-[11px] text-zinc-600">
                    Send a burst to animate live requests.
                  </span>
                </div>
              )}
            </div>

            {/* Center Stage: Isometric Frosted-Glass Scanning Gate */}
            <div className="relative flex flex-1 flex-col items-center justify-center py-1">
              <div className="relative flex h-[210px] w-full max-w-[540px] items-center justify-center">
                {/* Left dashed track (CLIENTS -> Gate) */}
                <div className="pointer-events-none absolute left-4 right-1/2 top-1/2 -translate-y-1/2 pr-[68px]">
                  <div className="h-[2px] w-full border-t-2 border-dashed border-cyan-400/35" />
                  <div className="mt-1.5 h-[1px] w-3/4 border-t border-dashed border-cyan-400/15" />
                </div>

                {/* Right dashed track (Gate -> UPSTREAM) */}
                <div className="pointer-events-none absolute left-1/2 right-12 top-1/2 -translate-y-1/2 pl-[68px]">
                  <div className="h-[2px] w-full border-t-2 border-dashed border-emerald-400/35" />
                  <div className="mt-1.5 ml-auto h-[1px] w-3/4 border-t border-dashed border-emerald-400/15" />
                </div>

                {/* CLIENTS label */}
                <div className="pointer-events-none absolute bottom-1 left-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
                  CLIENTS
                </div>

                {/* UPSTREAM Isometric Server Stack + label cleanly below */}
                <div className="pointer-events-none absolute right-0 top-1/2 flex -translate-y-[44%] flex-col items-center">
                  <svg width="76" height="122" viewBox="0 0 76 122" className="overflow-visible">
                    {[0, 1, 2, 3].map((idx) => {
                      const y = 78 - idx * 21;
                      return (
                        <g key={idx}>
                          {/* Top face */}
                          <polygon
                            points={`38,${y - 10} 66,${y} 38,${y + 10} 10,${y}`}
                            fill="#222530"
                            stroke="rgba(255,255,255,0.08)"
                            strokeWidth="0.75"
                          />
                          {/* Left face */}
                          <polygon
                            points={`10,${y} 38,${y + 10} 38,${y + 24} 10,${y + 14}`}
                            fill="#14161e"
                          />
                          {/* Right face */}
                          <polygon
                            points={`66,${y} 38,${y + 10} 38,${y + 24} 66,${y + 14}`}
                            fill="#1a1d27"
                          />
                          {/* Status LED dots */}
                          <circle
                            cx="22"
                            cy={y + 11}
                            r="1.9"
                            fill={ledBlink ? "#34d399" : "#10b981"}
                            opacity={ledBlink ? 1 : 0.72}
                            style={{
                              filter: ledBlink ? "drop-shadow(0 0 5px #10b981)" : "none",
                              transition: "all 120ms ease",
                            }}
                          />
                          <circle
                            cx="28"
                            cy={y + 13.5}
                            r="1.9"
                            fill={ledBlink ? "#67e8f9" : "#22d3ee"}
                            opacity={ledBlink ? 1 : 0.65}
                            style={{
                              filter: ledBlink ? "drop-shadow(0 0 5px #22d3ee)" : "none",
                              transition: "all 120ms ease",
                            }}
                          />
                        </g>
                      );
                    })}
                  </svg>
                  <span className="mt-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
                    UPSTREAM
                  </span>
                </div>

                {/* Idle ambient trickle packets (subtle visual heartbeat) */}
                {packets.length === 0 && (
                  <>
                    <span
                      className="sg-idle-trickle pointer-events-none absolute left-1/2 top-1/2 z-10 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-[3px]"
                      style={{ ["--py" as string]: "0px", animationDelay: "0s" }}
                    />
                    <span
                      className="sg-idle-trickle pointer-events-none absolute left-1/2 top-1/2 z-10 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-[3px]"
                      style={{ ["--py" as string]: "-10px", animationDelay: "2.4s" }}
                    />
                  </>
                )}

                {/* Real SSE Event Data Chunks */}
                {packets.map((p) => (
                  <span
                    key={p.id}
                    className={`pointer-events-none absolute left-1/2 top-1/2 z-20 -ml-[5px] -mt-[5px] h-2.5 w-2.5 rounded-[3px] ${
                      p.allowed ? "sg-packet-allow" : "sg-packet-block"
                    }`}
                    style={{
                      ["--py" as string]: `${p.yOffset}px`,
                      animationDelay: `${p.delayMs}ms`,
                    }}
                  />
                ))}

                {/* Expanding red ripple rings for blocked (429) chunks */}
                {ripples.map((r) => (
                  <span
                    key={r.id}
                    className="sg-ripple-block pointer-events-none absolute left-1/2 top-1/2 z-30 h-9 w-9 rounded-full border-2 border-rose-400"
                  />
                ))}

                {/* Isometric Pillars + Frosted-Glass Scanning Shield Barrier */}
                <div className="relative z-10 flex h-[200px] w-[144px] items-center justify-center">
                  {/* Left Pillar */}
                  <div
                    className={`absolute left-0 top-1 h-[192px] w-3.5 rounded-[4px] border transition-colors duration-200 ${
                      isBlockFlash
                        ? "border-rose-400/70 bg-gradient-to-b from-rose-500/40 via-[#1b1f2a] to-[#11131a] shadow-[0_0_16px_rgba(244,63,94,0.55)]"
                        : "border-cyan-400/45 bg-gradient-to-b from-cyan-400/35 via-[#181c26] to-[#101219] shadow-[0_0_14px_rgba(34,211,238,0.3)]"
                    }`}
                  />

                  {/* Frosted-Glass Barrier */}
                  <div
                    className={`relative h-[192px] w-[116px] overflow-hidden rounded-[6px] border backdrop-blur-[6px] transition-colors duration-200 ${
                      isBlockFlash
                        ? "border-rose-400/60 bg-rose-500/[0.12] shadow-[inset_0_0_24px_rgba(244,63,94,0.28)]"
                        : isAllowFlash
                          ? "border-emerald-400/55 bg-emerald-400/[0.1] shadow-[inset_0_0_24px_rgba(16,185,129,0.24)]"
                          : "border-cyan-300/30 bg-cyan-300/[0.06] shadow-[inset_0_0_22px_rgba(34,211,238,0.14)]"
                    }`}
                  >
                    {/* Fine micro-grid inside glass barrier */}
                    <div
                      className="pointer-events-none absolute inset-0 opacity-20"
                      style={{
                        backgroundImage:
                          "linear-gradient(rgba(34,211,238,0.35) 1px, transparent 1px), linear-gradient(90deg, rgba(34,211,238,0.35) 1px, transparent 1px)",
                        backgroundSize: "12px 12px",
                      }}
                    />

                    {/* Continuous horizontal emerald laser scanline */}
                    <div className="sg-scanline pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_10px_#34d399]" />

                    {/* Center SentinelGate shield emblem */}
                    <div className="relative z-10 flex h-full w-full items-center justify-center">
                      <img
                        src="/sentinelgate-mark.png"
                        alt="SentinelGate Shield"
                        className={`h-[68px] w-[68px] object-contain transition-transform duration-200 ${
                          isBlockFlash
                            ? "scale-105 drop-shadow-[0_0_20px_rgba(244,63,94,0.9)]"
                            : isAllowFlash
                              ? "scale-105 drop-shadow-[0_0_20px_rgba(16,185,129,0.85)]"
                              : "sg-shield-idle"
                        }`}
                      />
                    </div>
                  </div>

                  {/* Right Pillar */}
                  <div
                    className={`absolute right-0 top-1 h-[192px] w-3.5 rounded-[4px] border transition-colors duration-200 ${
                      isBlockFlash
                        ? "border-rose-400/70 bg-gradient-to-b from-rose-500/40 via-[#1b1f2a] to-[#11131a] shadow-[0_0_16px_rgba(244,63,94,0.55)]"
                        : "border-emerald-400/45 bg-gradient-to-b from-emerald-400/35 via-[#181c26] to-[#101219] shadow-[0_0_14px_rgba(16,185,129,0.3)]"
                    }`}
                  />
                </div>
              </div>

              {/* Dynamic passed / blocked pill directly below the gate */}
              <div className="mt-2 inline-flex items-center gap-2.5 rounded-full border border-white/[0.08] bg-[#111114]/90 px-3.5 py-1 font-mono text-[11px] backdrop-blur tabular-nums">
                <span className="flex items-center gap-1.5 text-[#22C98A]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#22C98A]" />
                  {stats.allowed_requests.toLocaleString()} passed
                </span>
                <span className="text-zinc-600">/</span>
                <span className="flex items-center gap-1.5 text-[#F0445A]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#F0445A]" />
                  {stats.blocked_requests.toLocaleString()} blocked
                </span>
              </div>
            </div>

            {/* Floating Right Stack: Token Bucket Liquid Fill + Latency Gauge */}
            <div className="flex w-full shrink-0 flex-col gap-2.5 sm:flex-row lg:w-[250px] lg:flex-col">
              <div className="relative flex-1 overflow-hidden rounded-[14px] border border-white/[0.09] bg-[#111114]/82 px-3.5 py-2.5 shadow-2xl backdrop-blur-md">
                {hasQuota && (
                  <div
                    className="pointer-events-none absolute inset-x-0 bottom-0 transition-all duration-500"
                    style={{
                      height: `${quotaPct}%`,
                      background: `linear-gradient(180deg, ${liquidColor}38 0%, ${liquidColor}16 100%)`,
                    }}
                  >
                    <div
                      className="h-[2px] w-full opacity-80"
                      style={{ backgroundColor: liquidColor }}
                    />
                  </div>
                )}
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                      <Droplets
                        className="h-3 w-3"
                        style={{ color: hasQuota ? liquidColor : "#71717a" }}
                      />
                      Token Bucket
                    </div>
                    <div className="mt-1 font-mono text-xl font-bold text-zinc-50 tabular-nums">
                      {hasQuota ? `${latestEvent.remaining}/${latestEvent.limit}` : "—"}
                    </div>
                  </div>
                  <span className="rounded-full border border-white/[0.08] bg-[#17171B]/90 px-2 py-0.5 font-mono text-[10px] font-semibold text-zinc-300 tabular-nums">
                    {hasQuota ? `${quotaPct.toFixed(0)}%` : "idle"}
                  </span>
                </div>
              </div>

              <div className="flex-1 rounded-[14px] border border-white/[0.09] bg-[#111114]/82 px-3.5 py-2.5 shadow-2xl backdrop-blur-md">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Latency Gauge
                </div>
                <div className="relative mx-auto mt-0.5 flex w-full max-w-[148px] flex-col items-center">
                  <svg viewBox="0 0 132 72" className="w-full overflow-visible">
                    <path
                      d="M 14 66 A 52 52 0 0 1 118 66"
                      fill="none"
                      stroke="rgba(255,255,255,0.08)"
                      strokeWidth="8"
                      strokeLinecap="round"
                    />
                    <path
                      d="M 14 66 A 52 52 0 0 1 118 66"
                      fill="none"
                      stroke="#F5B83D"
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeDasharray={arcLen}
                      strokeDashoffset={dashOffset}
                      className="transition-all duration-300"
                    />
                  </svg>
                  <div className="pointer-events-none absolute bottom-0 flex items-baseline gap-1">
                    <span className="font-mono text-base font-bold text-zinc-50 tabular-nums">
                      {hasEvents ? `${avgLatencyMs.toFixed(1)}` : "—"}
                    </span>
                    {hasEvents && (
                      <span className="font-mono text-[10px] text-zinc-500">ms</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Rule Selector Strip integrated inside the bottom of the Hero */}
      <div className="slim-scroll flex items-center gap-2 overflow-x-auto border-t border-white/[0.06] bg-[#0D0D10]/70 px-4 py-2.5 sm:px-5">
        {rules.map((rule) => {
          const isSelected = rule.rule_id === selectedRuleId;
          const isTB = rule.algorithm === "token_bucket";
          return (
            <button
              key={rule.rule_id}
              type="button"
              onClick={() => onSelectRule(rule.rule_id)}
              className={`flex min-w-[190px] shrink-0 items-center justify-between gap-3 rounded-full border px-3.5 py-1.5 text-left transition ${
                isSelected
                  ? "border-[#12D6F0]/60 bg-[#17171B] shadow-[0_0_16px_-8px_rgba(18,214,240,0.75)]"
                  : "border-white/[0.07] bg-[#111114] hover:border-white/[0.16] hover:bg-[#17171B]/80"
              }`}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className={`shrink-0 rounded-full border px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                    isTB
                      ? "border-[#12D6F0]/25 bg-[#12D6F0]/10 text-[#12D6F0]"
                      : "border-[#22C98A]/25 bg-[#22C98A]/10 text-[#22C98A]"
                  }`}
                >
                  {isTB ? "TB" : "SW"}
                </span>
                <span className="truncate font-mono text-[11px] font-semibold text-zinc-100">
                  {rule.path_prefix}
                </span>
              </div>
              <span className="shrink-0 font-mono text-[11px] font-semibold text-zinc-400 tabular-nums">
                {rule.limit}/{rule.window_seconds}s
              </span>
            </button>
          );
        })}
        {rules.length === 0 && (
          <div className="w-full py-1 text-center text-xs text-zinc-500">
            No rate limit rules loaded yet.
          </div>
        )}
      </div>
    </section>
  );
}
