import { describe, expect, it } from "vitest";
import { classifyAll } from "./classify";
import { buildTimeline } from "./timeline";
import type { ClassifiedTxn } from "./types";

const line = (date: string, amount: number, category: ClassifiedTxn["category"] = "income"): ClassifiedTxn => ({
  id: date,
  date,
  narration: "X",
  amount,
  category,
  reason: "client_payment",
  confidence: 1,
  source: "rule",
  explanation: "",
});

describe("buildTimeline", () => {
  it("finds when counted income passes ₦800k plus reliefs, then ₦3m plus reliefs", () => {
    const tl = buildTimeline(
      [
        line("2026-01-04", 500_000),
        line("2026-01-20", 900_000, "not_income"),
        line("2026-02-04", 500_000),
        line("2026-03-04", 500_000),
        line("2026-09-04", 2_500_000),
      ],
      200_000,
    );
    expect(tl.total).toBe(4_000_000);
    expect(tl.thresholds.slice(0, 2)).toEqual([
      { rate: 0.15, at: 1_000_000 },
      { rate: 0.18, at: 3_200_000 },
    ]);
    expect(tl.crossings).toEqual([
      { rate: 0.15, threshold: 1_000_000, date: "2026-03-04" },
      { rate: 0.18, threshold: 3_200_000, date: "2026-09-04" },
    ]);
  });

  it("merges lines on the same day and has no crossing under the tax-free amount", () => {
    const tl = buildTimeline([line("2026-05-01", 100_000), line("2026-05-01", 50_000, "unsure")], 0);
    expect(tl.points).toEqual([{ date: "2026-05-01", total: 150_000 }]);
    expect(tl.crossings).toEqual([]);
  });

  it("works on rule-labelled statements", () => {
    const tl = buildTimeline(classifyAll([{ id: "1", date: "2026-02-01", narration: "PAYONEER PAYOUT", amount: 900_000 }]), 0);
    expect(tl.crossings[0]?.date).toBe("2026-02-01");
  });

  it("adjusts for PAYE, WHT and crypto cost basis so the chart total matches Gross income", () => {
    const txns = classifyAll([
      { id: "s1", date: "2026-01-25", narration: "ACME SALARY JAN", amount: 1_000_000 },
      { id: "s2", date: "2026-02-25", narration: "ACME SALARY FEB", amount: 1_000_000 },
      { id: "c1", date: "2026-03-10", narration: "BINANCE P2P USDT SALE", amount: 2_000_000 },
    ]).map((x) => (x.reason === "crypto_sale" ? { ...x, category: "income" as const } : x));
    const tl = buildTimeline(txns, 0, { paye: 400_000, cryptoCost: 1_500_000 });
    expect(tl.total).toBe(2_900_000);
    expect(tl.points[0].total).toBe(1_200_000);
    expect(tl.points[2].total).toBe(2_900_000);
  });
});
