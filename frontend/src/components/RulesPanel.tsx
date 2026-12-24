import { useState } from "react";
import { Check, Plus, Save, Trash2 } from "lucide-react";
import type { AlgorithmType, RateLimitRule } from "../types/telemetry";

export interface RuleSavePayload {
  rule_id: string;
  path_prefix: string;
  algorithm: AlgorithmType;
  limit: number;
  window_seconds: number;
  burst_capacity?: number;
  refill_rate?: number;
  enabled: boolean;
  description: string;
}

interface RulesPanelProps {
  rules: RateLimitRule[];
  selectedRuleId?: string | null;
  onSaveRule: (rule: RuleSavePayload) => Promise<void>;
  onDeleteRule: (ruleId: string) => Promise<void>;
}

function RuleCard({
  rule,
  isSelected,
  onSaveRule,
  onDeleteRule,
}: {
  rule: RateLimitRule;
  isSelected: boolean;
  onSaveRule: (rule: RuleSavePayload) => Promise<void>;
  onDeleteRule: (ruleId: string) => Promise<void>;
}) {
  const [algorithm, setAlgorithm] = useState<AlgorithmType>(rule.algorithm);
  const [limit, setLimit] = useState<number>(rule.limit);
  const [windowSeconds, setWindowSeconds] = useState<number>(rule.window_seconds);
  const [refillRate, setRefillRate] = useState<number>(rule.refill_rate);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    try {
      const safeLimit = Math.max(1, Number(limit) || 1);
      const safeWindow = Math.max(1, Number(windowSeconds) || 1);
      const safeRefill = Math.max(0.01, Number(refillRate) || safeLimit / safeWindow);
      await onSaveRule({
        rule_id: rule.rule_id,
        path_prefix: rule.path_prefix,
        algorithm,
        limit: safeLimit,
        window_seconds: safeWindow,
        burst_capacity: safeLimit,
        refill_rate: safeRefill,
        enabled: rule.enabled,
        description: rule.description,
      });
      setSaved(true);
      window.setTimeout(() => setSaved(false), 1800);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className={`rounded-[14px] border bg-[#17171B] p-3.5 transition-colors ${
        isSelected
          ? "border-[#12D6F0]/60 shadow-[0_0_20px_-10px_rgba(18,214,240,0.55)]"
          : "border-white/[0.07] hover:border-white/[0.12]"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-xs font-semibold text-zinc-100">{rule.rule_id}</span>
          <span className="rounded-full border border-white/[0.08] bg-[#111114] px-2 py-0.5 font-mono text-[10px] text-[#12D6F0]">
            {rule.path_prefix}
          </span>
        </div>
        {rule.rule_id !== "default" && (
          <button
            type="button"
            onClick={() => onDeleteRule(rule.rule_id)}
            className="rounded-full p-1 text-zinc-500 transition hover:bg-[#F0445A]/10 hover:text-[#F0445A]"
            title="Delete rule"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-1 rounded-full border border-white/[0.07] bg-[#111114] p-1">
        <button
          type="button"
          onClick={() => setAlgorithm("token_bucket")}
          className={`rounded-full px-2 py-1 text-[10px] font-semibold transition ${
            algorithm === "token_bucket"
              ? "bg-white text-zinc-950"
              : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          Token Bucket
        </button>
        <button
          type="button"
          onClick={() => setAlgorithm("sliding_window")}
          className={`rounded-full px-2 py-1 text-[10px] font-semibold transition ${
            algorithm === "sliding_window"
              ? "bg-white text-zinc-950"
              : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          Sliding Window
        </button>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-1.5">
        <label className="space-y-1">
          <span className="block text-[9px] font-medium uppercase tracking-wider text-zinc-500">
            Limit
          </span>
          <input
            type="number"
            min={1}
            value={limit}
            onChange={(e) => setLimit(Number(e.target.value))}
            className="w-full rounded-lg border border-white/[0.08] bg-[#111114] px-2 py-1.5 font-mono text-[11px] text-zinc-100 tabular-nums focus:border-[#12D6F0]/60 focus:outline-none"
          />
        </label>
        <label className="space-y-1">
          <span className="block text-[9px] font-medium uppercase tracking-wider text-zinc-500">
            Window
          </span>
          <input
            type="number"
            min={1}
            value={windowSeconds}
            onChange={(e) => setWindowSeconds(Number(e.target.value))}
            className="w-full rounded-lg border border-white/[0.08] bg-[#111114] px-2 py-1.5 font-mono text-[11px] text-zinc-100 tabular-nums focus:border-[#12D6F0]/60 focus:outline-none"
          />
        </label>
        <label className="space-y-1">
          <span className="block text-[9px] font-medium uppercase tracking-wider text-zinc-500">
            Refill/s
          </span>
          <input
            type="number"
            min={0.01}
            step="0.1"
            value={refillRate}
            disabled={algorithm !== "token_bucket"}
            onChange={(e) => setRefillRate(Number(e.target.value))}
            className="w-full rounded-lg border border-white/[0.08] bg-[#111114] px-2 py-1.5 font-mono text-[11px] text-zinc-100 tabular-nums focus:border-[#12D6F0]/60 focus:outline-none disabled:cursor-not-allowed disabled:opacity-40"
          />
        </label>
      </div>

      <button
        type="button"
        onClick={handleSave}
        disabled={saving}
        className={`mt-3 flex w-full items-center justify-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
          saved
            ? "border-[#22C98A]/30 bg-[#22C98A]/15 text-[#22C98A]"
            : "border-white/[0.1] bg-[#111114] text-zinc-200 hover:border-[#12D6F0]/40 hover:text-white"
        } disabled:opacity-50`}
      >
        {saved ? (
          <>
            <Check className="h-3.5 w-3.5" />
            Saved
          </>
        ) : (
          <>
            <Save className="h-3.5 w-3.5" />
            {saving ? "Saving..." : "Save Rule"}
          </>
        )}
      </button>
    </div>
  );
}

export function RulesPanel({
  rules,
  selectedRuleId,
  onSaveRule,
  onDeleteRule,
}: RulesPanelProps) {
  const [ruleId, setRuleId] = useState("");
  const [pathPrefix, setPathPrefix] = useState("/proxy");
  const [algorithm, setAlgorithm] = useState<AlgorithmType>("token_bucket");
  const [limit, setLimit] = useState(10);
  const [windowSeconds, setWindowSeconds] = useState(10);
  const [refillRate, setRefillRate] = useState(1.0);
  const [creating, setCreating] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2200);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleId.trim() || !pathPrefix.trim()) return;
    setCreating(true);
    try {
      const safeLimit = Math.max(1, Number(limit) || 1);
      const safeWindow = Math.max(1, Number(windowSeconds) || 1);
      const safeRefill = Math.max(0.01, Number(refillRate) || safeLimit / safeWindow);
      await onSaveRule({
        rule_id: ruleId.trim(),
        path_prefix: pathPrefix.trim(),
        algorithm,
        limit: safeLimit,
        window_seconds: safeWindow,
        burst_capacity: safeLimit,
        refill_rate: safeRefill,
        enabled: true,
        description: `${algorithm} rule (${safeLimit}/${safeWindow}s)`,
      });
      showToast(`Created "${ruleId.trim()}"`);
      setRuleId("");
    } finally {
      setCreating(false);
    }
  };

  const handleSaveExisting = async (payload: RuleSavePayload) => {
    await onSaveRule(payload);
    showToast(`Updated "${payload.rule_id}"`);
  };

  const handleDeleteExisting = async (id: string) => {
    await onDeleteRule(id);
    showToast(`Deleted "${id}"`);
  };

  return (
    <div
      id="rules"
      className="flex h-full flex-col rounded-[18px] border border-white/[0.07] bg-[#111114] p-4"
    >
      <div className="mb-3 flex items-center justify-between px-1">
        <div>
          <h2 className="text-sm font-semibold text-zinc-100">Rate Limit Rules</h2>
          <p className="text-[11px] text-zinc-500">Synced via Redis Hashes</p>
        </div>
        <span className="rounded-full border border-white/[0.08] bg-[#17171B] px-2.5 py-0.5 font-mono text-[11px] text-zinc-300 tabular-nums">
          {rules.length}
        </span>
      </div>

      {toast && (
        <div className="mb-3 flex items-center gap-2 rounded-full border border-[#22C98A]/25 bg-[#22C98A]/10 px-3 py-1.5 text-[11px] font-medium text-[#22C98A]">
          <Check className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{toast}</span>
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="space-y-2.5 rounded-[14px] border border-white/[0.07] bg-[#17171B] p-3.5"
      >
        <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
          Create Rule
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <input
            type="text"
            value={ruleId}
            onChange={(e) => setRuleId(e.target.value)}
            placeholder="rule-id"
            className="rounded-lg border border-white/[0.08] bg-[#111114] px-2.5 py-1.5 font-mono text-[11px] text-zinc-100 placeholder:text-zinc-600 focus:border-[#12D6F0]/60 focus:outline-none"
          />
          <input
            type="text"
            value={pathPrefix}
            onChange={(e) => setPathPrefix(e.target.value)}
            placeholder="/proxy"
            className="rounded-lg border border-white/[0.08] bg-[#111114] px-2.5 py-1.5 font-mono text-[11px] text-zinc-100 placeholder:text-zinc-600 focus:border-[#12D6F0]/60 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-full border border-white/[0.07] bg-[#111114] p-1">
          <button
            type="button"
            onClick={() => setAlgorithm("token_bucket")}
            className={`rounded-full px-2 py-1 text-[10px] font-semibold transition ${
              algorithm === "token_bucket"
                ? "bg-white text-zinc-950"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Token Bucket
          </button>
          <button
            type="button"
            onClick={() => setAlgorithm("sliding_window")}
            className={`rounded-full px-2 py-1 text-[10px] font-semibold transition ${
              algorithm === "sliding_window"
                ? "bg-white text-zinc-950"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Sliding Window
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          <label className="space-y-1">
            <span className="block text-[9px] font-medium uppercase tracking-wider text-zinc-500">
              Limit
            </span>
            <input
              type="number"
              min={1}
              value={limit}
              onChange={(e) => setLimit(Number(e.target.value))}
              className="w-full rounded-lg border border-white/[0.08] bg-[#111114] px-2 py-1.5 font-mono text-[11px] text-zinc-100 tabular-nums focus:border-[#12D6F0]/60 focus:outline-none"
            />
          </label>
          <label className="space-y-1">
            <span className="block text-[9px] font-medium uppercase tracking-wider text-zinc-500">
              Window
            </span>
            <input
              type="number"
              min={1}
              value={windowSeconds}
              onChange={(e) => setWindowSeconds(Number(e.target.value))}
              className="w-full rounded-lg border border-white/[0.08] bg-[#111114] px-2 py-1.5 font-mono text-[11px] text-zinc-100 tabular-nums focus:border-[#12D6F0]/60 focus:outline-none"
            />
          </label>
          <label className="space-y-1">
            <span className="block text-[9px] font-medium uppercase tracking-wider text-zinc-500">
              Refill/s
            </span>
            <input
              type="number"
              min={0.01}
              step="0.1"
              value={refillRate}
              disabled={algorithm !== "token_bucket"}
              onChange={(e) => setRefillRate(Number(e.target.value))}
              className="w-full rounded-lg border border-white/[0.08] bg-[#111114] px-2 py-1.5 font-mono text-[11px] text-zinc-100 tabular-nums focus:border-[#12D6F0]/60 focus:outline-none disabled:cursor-not-allowed disabled:opacity-40"
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={creating || !ruleId.trim()}
          className="flex w-full items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold text-zinc-950 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
          style={{
            background: "linear-gradient(135deg, #12D6F0 0%, #22C98A 100%)",
            boxShadow: "0 6px 20px -6px rgba(18, 214, 240, 0.5)",
          }}
        >
          <Plus className="h-3.5 w-3.5" />
          {creating ? "Creating..." : "Create Rule"}
        </button>
      </form>

      <div className="slim-scroll mt-3 max-h-[250px] space-y-2.5 overflow-y-auto pr-0.5">
        {rules.map((rule) => (
          <RuleCard
            key={`${rule.rule_id}-${rule.algorithm}-${rule.limit}-${rule.window_seconds}-${rule.refill_rate}`}
            rule={rule}
            isSelected={rule.rule_id === selectedRuleId}
            onSaveRule={handleSaveExisting}
            onDeleteRule={handleDeleteExisting}
          />
        ))}
        {rules.length === 0 && (
          <div className="rounded-[14px] border border-dashed border-white/[0.08] py-8 text-center text-xs text-zinc-500">
            No rules loaded.
          </div>
        )}
      </div>
    </div>
  );
}
