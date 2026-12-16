import { FILING_DEADLINE } from "./tax";

/** Whole days from today (local) until the 2026 filing deadline. */
export function daysUntilDeadline(now = new Date()): number {
  const [y, m, d] = FILING_DEADLINE.split("-").map(Number);
  const deadline = new Date(y, m - 1, d);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.round((deadline.getTime() - today.getTime()) / 86_400_000));
}

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-03-14" → "14 Mar" (or "14 Mar 2026" with year) */
export function shortDate(iso: string, withYear = false): string {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  return `${Number(d)} ${MON[Number(m) - 1]}${withYear ? ` ${y}` : ""}`;
}
