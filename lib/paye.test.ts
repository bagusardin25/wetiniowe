import { describe, expect, it } from "vitest";
import { classifyAll } from "./classify";
import { DEFAULT_DETAILS } from "./defaults";
import { estimate } from "./estimate";
import { estimatePaye, salaryLines } from "./paye";
import { computeTax } from "./tax";

const year = { from: "2026-01-01", to: "2026-12-31", months: 12 };

describe("salaryLines", () => {
  it("finds salary by rule or by the word, and skips lines marked not income", () => {
    const txns = classifyAll([
      { id: "1", date: "2026-01-28", narration: "ACME NIGERIA LTD JAN SALARY", amount: 400_000 },
      { id: "2", date: "2026-01-30", narration: "NIP/ZENITH/PAYROLL/DEC", amount: 400_000 },
      { id: "3", date: "2026-02-01", narration: "PAYONEER PAYOUT", amount: 900_000 },
      { id: "4", date: "2026-02-03", narration: "TRF FROM MY KUDA TO GTB SAL BALANCE", amount: 50_000 },
    ]);
    expect(salaryLines(txns).map((t) => t.id)).toEqual(["1", "2"]);
  });
});

describe("estimatePaye", () => {
  it("grosses up the net salary so gross − tax(gross) ≈ net", () => {
    const net = 4_800_000;
    const paye = estimatePaye(net);
    const tax = computeTax({ ...DEFAULT_DETAILS, grossIncome: net + paye }).totalTax;
    expect(Math.abs(tax - paye)).toBeLessThan(200);
    expect(estimatePaye(600_000)).toBe(0); // under ₦800k nothing is taken
    expect(estimatePaye(0)).toBe(0);
  });
});

describe("estimate with PAYE", () => {
  const txns = classifyAll([{ id: "1", date: "2026-06-28", narration: "ACME NIGERIA LTD SALARY", amount: 4_800_000 }]);

  it("adds PAYE back to income and credits it, leaving the rest to pay", () => {
    const none = estimate(txns, DEFAULT_DETAILS, year);
    const paid = estimate(txns, { ...DEFAULT_DETAILS, payeAnswer: "yes", payeAnnual: 500_000 }, year);
    expect(none.paye).toBe(0);
    expect(none.toPay).toBe(none.result.totalTax);
    expect(paid.grossIncome).toBe(5_300_000);
    expect(paid.result.totalTax).toBe(computeTax({ ...DEFAULT_DETAILS, grossIncome: 5_300_000 }).totalTax);
    expect(paid.toPay).toBe(paid.result.totalTax - 500_000);
    expect(paid.overpaid).toBe(0);
  });

  it("reports PAYE above the year's tax as overpaid, and ignores PAYE when the answer is no", () => {
    const over = estimate(txns, { ...DEFAULT_DETAILS, payeAnswer: "yes", payeAnnual: 2_000_000 }, year);
    expect(over.toPay).toBe(0);
    expect(over.overpaid).toBe(2_000_000 - over.result.totalTax);
    const no = estimate(txns, { ...DEFAULT_DETAILS, payeAnswer: "no", payeAnnual: 500_000 }, year);
    expect(no.paye).toBe(0);
  });
});
