import type { TelemetryEvent } from "../types/telemetry";

interface EventFeedProps {
  events: TelemetryEvent[];
}

export function EventFeed({ events }: EventFeedProps) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">Live Request Stream</h2>
          <p className="text-xs text-slate-400">
            Showing latest {events.length} gateway decisions
          </p>
        </div>
      </div>

      <div className="max-h-80 overflow-x-auto overflow-y-auto">
        <table className="w-full text-left text-xs">
          <thead className="sticky top-0 bg-slate-900 text-[11px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="py-2 pr-3 font-medium">Time</th>
              <th className="py-2 pr-3 font-medium">Decision</th>
              <th className="py-2 pr-3 font-medium">Method / Path</th>
              <th className="py-2 pr-3 font-medium">Client</th>
              <th className="py-2 pr-3 font-medium">Algorithm</th>
              <th className="py-2 pr-3 font-medium">Quota</th>
              <th className="py-2 font-medium text-right">Latency</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80 font-mono">
            {events.map((event, index) => (
              <tr
                key={`${event.timestamp}-${event.client_id}-${index}`}
                className="transition hover:bg-slate-800/40"
              >
                <td className="py-2 pr-3 text-slate-400">
                  {new Date(event.timestamp * 1000).toLocaleTimeString([], {
                    hour12: false,
                  })}
                </td>
                <td className="py-2 pr-3">
                  <span
                    className={`inline-flex rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      event.allowed
                        ? "bg-emerald-500/15 text-emerald-400"
                        : "bg-rose-500/15 text-rose-400"
                    }`}
                  >
                    {event.status_code} {event.allowed ? "ALLOW" : "BLOCK"}
                  </span>
                </td>
                <td className="py-2 pr-3 text-slate-200">
                  <span className="mr-1.5 text-slate-400">{event.method}</span>
                  {event.path}
                </td>
                <td className="py-2 pr-3 text-slate-300">{event.client_id}</td>
                <td className="py-2 pr-3 text-cyan-300">{event.algorithm}</td>
                <td className="py-2 pr-3 text-slate-300">
                  {event.remaining}/{event.limit}
                </td>
                <td className="py-2 text-right text-slate-400">
                  {event.latency_ms.toFixed(1)}ms
                </td>
              </tr>
            ))}
            {events.length === 0 && (
              <tr>
                <td colSpan={7} className="py-10 text-center font-sans text-slate-500">
                  Waiting for traffic events. Click "Send Burst (15 req)" or hit{" "}
                  <code className="rounded bg-slate-800 px-1.5 py-0.5 text-cyan-300">
                    /proxy/hello
                  </code>
                  .
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
