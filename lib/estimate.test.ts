import { describe, expect, it } from "vitest";
import { classifyByRules } from "./classify";
import { estimate, filingSummary } from "./estimate";
import { naira } from "./money";
import type { Details } from "./types";

const details: Details = {
  state: "KW",
  annualRent: 600_000,
  pensionAnnual: 0,
  nhfAnnual: 0,
  nhisAnnual: 0,
  lifeInsuranceAnnual: 0,
  mortgageInterestAnnual: 0,
  businessExpensesAnnual: 0,
  projectToFullYear: true,
};

const line = (narration: string, amount: number, date = "2026-03-01") =>
  classifyByRules({ id: narration, date, narration, amount });

describe("estimate", () => {
  const txns = [line("PAYONEER PAYOUT", 6_000_000), line("TRF FROM MY KUDA TO GTB", 2_000_000), line("UPKEEP FROM MUMMY", 400_000)];

  it("taxes only what counts, and prices the myth on the same reliefs", () => {
    const e = estimate(txns, details, { from: "2026-01-01", to: "2026-12-31", months: 12 });
    expect(e.grossIncome).toBe(6_000_000);
    // 6m − 120k rent relief = 5.88m → 330k + 2.88m×18% = 848,400
    expect(e.result.totalTax).toBe(848_400);
    // Myth: 8.4m − 120k = 8.28m → 330k + 5.28m×18% = 1,280,400
    expect(e.mythTax).toBe(1_280_400);
    expect(e.mythCost).toBe(432_000);
    expect(e.oldLaw.totalTax).toBe(896_000);
    expect(e.lawDiff).toBe(47_600);
    expect(e.countsShare).toBeCloseTo(6 / 8.4);
  });

  it("projects a part-year statement when asked", () => {
    const e = estimate(txns, details, { from: "2026-01-01", to: "2026-06-30", months: 6 });
    expect(e.factor).toBe(2);
    expect(e.grossIncome).toBe(12_000_000);
    const off = estimate(txns, { ...details, projectToFullYear: false }, { from: "2026-01-01", to: "2026-06-30", months: 6 });
    expect(off.grossIncome).toBe(6_000_000);
  });

  it("writes a copyable filing summary", () => {
    const e = estimate(txns, details, null);
    const s = filingSummary(e, details, "Kwara", "KW-IRS", naira);
    expect(s).toContain("Gross income: ₦6,000,000");
    expect(s).toContain("rent relief ₦120,000");
    expect(s).toContain("Tax payable: ₦848,400");
  });
});

describe("savingPlan", () => {
  it("spreads what is left over the months until 31 March, this month included", async () => {
    const { monthsToDeadline, savingPlan } = await import("./dates");
    expect(monthsToDeadline("2026-12-16")).toBe(4);
    expect(monthsToDeadline("2027-03-31")).toBe(1);
    expect(monthsToDeadline("2027-04-01")).toBe(0);
    expect(monthsToDeadline("2026-06-10")).toBe(10);
    expect(savingPlan(1_000_000, "2026-12-16")).toEqual({ months: 4, perMonth: 250_000, from: "Dec", to: "Mar" });
    expect(savingPlan(1_000_001, "2026-12-16").perMonth).toBe(250_001);
    expect(savingPlan(900_000, "2027-04-02")).toMatchObject({ months: 0, perMonth: 900_000 });
  });
});
