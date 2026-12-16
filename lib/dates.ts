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

/** Today's date in the browser's own time zone, as yyyy-mm-dd. */
export function localISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * Months you can still save in before the filing deadline, counting this one:
 * 16 Dec 2026 → 4 (Dec, Jan, Feb, Mar). 0 once the deadline has passed.
 */
export function monthsToDeadline(todayISO: string): number {
  if (todayISO > FILING_DEADLINE) return 0;
  const [y, m] = todayISO.split("-").map(Number);
  const [dy, dm] = FILING_DEADLINE.split("-").map(Number);
  return dy * 12 + dm - (y * 12 + m) + 1;
}

export interface SavingPlan {
  /** Months left to save in, this one included. 0 after the deadline. */
  months: number;
  /** Amount to put aside each month (the whole amount when no month is left). */
  perMonth: number;
  /** First and last month, e.g. "Dec" and "Mar". */
  from: string;
  to: string;
}

/** Spread what is left to pay over the months until 31 March, not over 12. */
export function savingPlan(amount: number, todayISO: string): SavingPlan {
  const months = monthsToDeadline(todayISO);
  const due = Math.max(0, Math.round(amount));
  return {
    months,
    perMonth: months ? Math.ceil(due / months) : due,
    from: MON[Number(todayISO.slice(5, 7)) - 1],
    to: MON[Number(FILING_DEADLINE.slice(5, 7)) - 1],
  };
}
