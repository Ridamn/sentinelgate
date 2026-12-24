import { Radio } from "lucide-react";
import type { TelemetryEvent } from "../types/telemetry";

interface EventFeedProps {
  events: TelemetryEvent[];
}

function statusBadgeClasses(code: number): string {
  if (code >= 200 && code < 300) {
    return "border-[#22C98A]/30 bg-[#22C98A]/10 text-[#22C98A]";
  }
  if (code === 429) {
    return "border-[#F0445A]/30 bg-[#F0445A]/10 text-[#F0445A]";
  }
  if (code >= 400 && code < 600) {
    return "border-[#F5B83D]/30 bg-[#F5B83D]/10 text-[#F5B83D]";
  }
  return "border-white/[0.1] bg-[#17171B] text-zinc-300";
}

export function EventFeed({ events }: EventFeedProps) {
  return (
    <div id="traffic" className="rounded-[18px] border border-white/[0.07] bg-[#111114]">
      <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold text-zinc-100">Live Traffic Feed</h2>
          <p className="mt-0.5 text-xs text-zinc-500">
            Recent gateway decisions streamed in real time
          </p>
        </div>
        <span className="rounded-full border border-white/[0.08] bg-[#17171B] px-3 py-1 font-mono text-[11px] text-zinc-300 tabular-nums">
          {events.length} events
        </span>
      </div>

      <div className="slim-scroll max-h-[360px] overflow-x-auto overflow-y-auto">
        <table className="w-full text-left text-xs">
          <thead className="sticky top-0 z-10 border-b border-white/[0.07] bg-[#111114] text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            <tr>
              <th className="py-3 pl-5 pr-3">Time</th>
              <th className="py-3 pr-3">Status</th>
              <th className="py-3 pr-3">Algorithm</th>
              <th className="py-3 pr-3">Route</th>
              <th className="py-3 pr-3">Client Key</th>
              <th className="py-3 pr-3 text-right">Quota</th>
              <th className="py-3 pl-3 pr-5 text-right">Latency</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.05] font-mono tabular-nums">
            {events.map((event, index) => {
              const isTokenBucket = event.algorithm === "token_bucket";
              return (
                <tr
                  key={`${event.timestamp}-${event.client_id}-${index}`}
                  className="transition-colors hover:bg-[#17171B]/80"
                >
                  <td className="whitespace-nowrap py-2.5 pl-5 pr-3 text-[11px] text-zinc-500">
                    {new Date(event.timestamp * 1000).toLocaleTimeString([], {
                      hour12: false,
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                    })}
                  </td>
                  <td className="whitespace-nowrap py-2.5 pr-3">
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusBadgeClasses(event.status_code)}`}
                    >
                      {event.status_code}
                    </span>
                  </td>
                  <td className="whitespace-nowrap py-2.5 pr-3">
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide ${
                        isTokenBucket
                          ? "border-[#12D6F0]/25 bg-[#12D6F0]/10 text-[#12D6F0]"
                          : "border-[#22C98A]/25 bg-[#22C98A]/10 text-[#22C98A]"
                      }`}
                    >
                      {isTokenBucket ? "TOKEN_BUCKET" : "SLIDING_WINDOW"}
                    </span>
                  </td>
                  <td className="max-w-[260px] truncate py-2.5 pr-3 text-[11px] text-zinc-200">
                    <span className="mr-1.5 text-zinc-500">{event.method}</span>
                    {event.path}
                  </td>
                  <td className="max-w-[200px] truncate py-2.5 pr-3 text-[11px] text-zinc-400">
                    {event.client_id}
                  </td>
                  <td className="whitespace-nowrap py-2.5 pr-3 text-right text-[11px] text-zinc-300">
                    {event.remaining}
                    <span className="text-zinc-600">/{event.limit}</span>
                  </td>
                  <td className="whitespace-nowrap py-2.5 pl-3 pr-5 text-right text-[11px] text-[#F5B83D]">
                    {event.latency_ms.toFixed(1)}ms
                  </td>
                </tr>
              );
            })}
            {events.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-14 text-center font-sans">
                  <div className="mx-auto flex max-w-xs flex-col items-center">
                    <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.08] bg-[#17171B] text-zinc-500">
                      <Radio className="h-4 w-4" />
                    </div>
                    <p className="text-xs font-semibold text-zinc-300">
                      No requests captured yet
                    </p>
                    <p className="mt-1 text-[11px] text-zinc-500">
                      Click Send Burst or send traffic to{" "}
                      <code className="rounded bg-[#17171B] px-1.5 py-0.5 font-mono text-[#12D6F0]">
                        /proxy/hello
                      </code>
                    </p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
