// When during the year did your income use up the tax-free ₦800k (plus your reliefs),
// and when did it reach each higher band? Built from the dated lines that count.

import { PIT_BANDS } from "./tax";
import type { ClassifiedTxn } from "./types";

export interface TimelinePoint {
  date: string;
  /** Income counted so far, including this line. */
  total: number;
}

export interface BandCrossing {
  /** The rate that starts applying, e.g. 0.15. */
  rate: number;
  /** Counted income at which it starts (band limit + reliefs). */
  threshold: number;
  /** First date the running total went past the threshold. */
  date: string;
}

export interface Timeline {
  points: TimelinePoint[];
  /** Running-total levels where each new rate starts: reliefs + ₦800k, reliefs + ₦3m, ... */
  thresholds: { rate: number; at: number }[];
  crossings: BandCrossing[];
  total: number;
  /** An even pace over the year (a projection), drawn as a straight line. */
  pace?: boolean;
}

/**
 * For a part-year statement projected to 12 months: the same income spread evenly
 * over the year (the receipt's figure), so the dates match the projected tax.
 */
export function paceTimeline(yearTotal: number, reliefsTotal: number, year: number): Timeline {
  const points: TimelinePoint[] = [];
  for (let m = 1; m <= 12; m++) {
    const last = new Date(Date.UTC(year, m, 0)).getUTCDate();
    points.push({ date: `${year}-${String(m).padStart(2, "0")}-${String(last).padStart(2, "0")}`, total: Math.round((yearTotal * m) / 12) });
  }
  const base = buildTimeline([], reliefsTotal);
  const crossings: BandCrossing[] = [];
  for (const th of base.thresholds) {
    if (yearTotal <= th.at) break;
    // Day of the year when the even pace passes this level.
    const day = Math.ceil((th.at / yearTotal) * 365);
    const d = new Date(Date.UTC(year, 0, 1) + (day - 1) * 86_400_000).toISOString().slice(0, 10);
    crossings.push({ rate: th.rate, threshold: th.at, date: d });
  }
  return { points: [{ date: `${year}-01-01`, total: 0 }, ...points], thresholds: base.thresholds, crossings, total: yearTotal, pace: true };
}

/** Lines that count (income, plus unconfirmed lines counted to be safe), in date order. */
export function buildTimeline(txns: ClassifiedTxn[], reliefsTotal: number): Timeline {
  const counted = txns.filter((t) => t.date && t.category !== "not_income").sort((a, b) => a.date.localeCompare(b.date));
  const points: TimelinePoint[] = [];
  let total = 0;
  for (const t of counted) {
    total += t.amount;
    const last = points[points.length - 1];
    if (last && last.date === t.date) last.total = total;
    else points.push({ date: t.date, total });
  }

  const thresholds: { rate: number; at: number }[] = [];
  let edge = Math.max(0, reliefsTotal);
  for (let i = 0; i < PIT_BANDS.length - 1; i++) {
    edge += PIT_BANDS[i].size;
    thresholds.push({ rate: PIT_BANDS[i + 1].rate, at: edge });
  }

  const crossings: BandCrossing[] = [];
  for (const th of thresholds) {
    const p = points.find((x) => x.total > th.at);
    if (!p) break;
    crossings.push({ rate: th.rate, threshold: th.at, date: p.date });
  }
  return { points, thresholds, crossings, total };
}
