import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { AlgorithmType, RateLimitRule } from "../types/telemetry";

interface RulesPanelProps {
  rules: RateLimitRule[];
  onSaveRule: (rule: Omit<RateLimitRule, "burst_capacity" | "refill_rate">) => Promise<void>;
  onDeleteRule: (ruleId: string) => Promise<void>;
}

export function RulesPanel({ rules, onSaveRule, onDeleteRule }: RulesPanelProps) {
  const [ruleId, setRuleId] = useState("strict-api");
  const [pathPrefix, setPathPrefix] = useState("/proxy");
  const [algorithm, setAlgorithm] = useState<AlgorithmType>("token_bucket");
  const [limit, setLimit] = useState(10);
  const [windowSeconds, setWindowSeconds] = useState(10);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleId.trim() || !pathPrefix.trim()) return;
    setSaving(true);
    try {
      await onSaveRule({
        rule_id: ruleId.trim(),
        path_prefix: pathPrefix.trim(),
        algorithm,
        limit: Math.max(1, Number(limit)),
        window_seconds: Math.max(1, Number(windowSeconds)),
        enabled: true,
        description: `${algorithm} rule (${limit}/${windowSeconds}s)`,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
      <div className="mb-4">
        <h2 className="text-sm font-semibold text-slate-100">Rate Limit Rules</h2>
        <p className="text-xs text-slate-400">
          Persisted in Redis Hashes — updates apply across all gateway nodes
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mb-5 space-y-3 rounded-lg border border-slate-800 bg-slate-950/60 p-3">
        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            value={ruleId}
            onChange={(e) => setRuleId(e.target.value)}
            placeholder="rule_id"
            className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
          />
          <input
            type="text"
            value={pathPrefix}
            onChange={(e) => setPathPrefix(e.target.value)}
            placeholder="/proxy/orders"
            className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
          />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <select
            value={algorithm}
            onChange={(e) => setAlgorithm(e.target.value as AlgorithmType)}
            className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
          >
            <option value="token_bucket">Token Bucket</option>
            <option value="sliding_window">Sliding Window</option>
          </select>
          <input
            type="number"
            min={1}
            value={limit}
            onChange={(e) => setLimit(Number(e.target.value))}
            title="Limit"
            className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
          />
          <input
            type="number"
            min={1}
            value={windowSeconds}
            onChange={(e) => setWindowSeconds(Number(e.target.value))}
            title="Window (seconds)"
            className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="flex w-full items-center justify-center gap-1.5 rounded-md bg-cyan-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-cyan-500 disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" />
          {saving ? "Saving..." : "Upsert Rule"}
        </button>
      </form>

      <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
        {rules.map((rule) => (
          <div
            key={rule.rule_id}
            className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-2"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-xs font-semibold text-slate-100">
                  {rule.rule_id}
                </span>
                <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300">
                  {rule.path_prefix}
                </span>
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400">
                {rule.algorithm === "token_bucket" ? "Token Bucket" : "Sliding Window"} ·{" "}
                {rule.limit} req / {rule.window_seconds}s
              </div>
            </div>
            {rule.rule_id !== "default" && (
              <button
                onClick={() => onDeleteRule(rule.rule_id)}
                className="rounded p-1.5 text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-400"
                title="Delete rule"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ))}
        {rules.length === 0 && (
          <p className="py-4 text-center text-xs text-slate-500">No rules loaded.</p>
        )}
      </div>
    </div>
  );
}
