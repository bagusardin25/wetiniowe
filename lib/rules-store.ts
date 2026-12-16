import { groupLabel, similarKey } from "./classify";
import type { ClassifiedTxn } from "./types";

const STORAGE_KEY = "wetiniowe:sender-rules:v1";
const MAX_RULES = 200;

export interface SenderRule {
  category: "income" | "not_income";
  label: string;
  updatedAt: string;
}

export type SenderRuleMap = Record<string, SenderRule>;

function storage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadSenderRules(): SenderRuleMap {
  const s = storage();
  if (!s) return {};
  try {
    const raw = s.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return {};
    const out: SenderRuleMap = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (!v || typeof v !== "object") continue;
      const r = v as Partial<SenderRule>;
      if ((r.category === "income" || r.category === "not_income") && typeof r.label === "string") {
        out[k] = { category: r.category, label: r.label, updatedAt: typeof r.updatedAt === "string" ? r.updatedAt : "" };
      }
    }
    return out;
  } catch {
    return {};
  }
}

function writeSenderRules(rules: SenderRuleMap): void {
  const s = storage();
  if (!s) return;
  try {
    const entries = Object.entries(rules);
    if (!entries.length) {
      s.removeItem(STORAGE_KEY);
      return;
    }
    const trimmed =
      entries.length > MAX_RULES
        ? Object.fromEntries(entries.sort(([, a], [, b]) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, MAX_RULES))
        : rules;
    s.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Private browsing or quota full: skip silently.
  }
}

/** Remember a user's manual income / not_income choice for future uploads on this device. */
export function saveSenderRules(entries: { narration: string; category: "income" | "not_income" }[]): SenderRuleMap {
  const rules = loadSenderRules();
  const now = new Date().toISOString();
  for (const e of entries) {
    const key = similarKey(e.narration);
    if (!key) continue;
    rules[key] = { category: e.category, label: groupLabel(e.narration), updatedAt: now };
  }
  writeSenderRules(rules);
  return rules;
}

export function clearSenderRules(): void {
  const s = storage();
  if (!s) return;
  try {
    s.removeItem(STORAGE_KEY);
  } catch {
    // Ignore.
  }
}

export const REMEMBERED_EXPLANATION = "Remembered from your earlier sorting on this device.";

const isMatchedOwnTransfer = (t: ClassifiedTxn) => t.reason === "self_transfer" && t.explanation.startsWith("Matches the ");

/**
 * Apply remembered sender choices to newly loaded transactions before AI runs.
 * Own-account matched transfers keep their matched explanation and are never overridden.
 */
export function applySenderRules(txns: ClassifiedTxn[], rules: SenderRuleMap): { txns: ClassifiedTxn[]; applied: number } {
  if (!Object.keys(rules).length) return { txns, applied: 0 };
  let applied = 0;
  const next = txns.map((t) => {
    if (t.source === "user" || isMatchedOwnTransfer(t)) return t;
    const rule = rules[similarKey(t.narration)];
    if (!rule) return t;
    applied++;
    return {
      ...t,
      category: rule.category,
      source: "user" as const,
      confidence: 1,
      explanation: REMEMBERED_EXPLANATION,
    };
  });
  return { txns: next, applied };
}
