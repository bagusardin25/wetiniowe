import { describe, expect, it } from "vitest";
import { computeOldTax, computeTax, rentForOneYear, rentRelief, rentYearsOf } from "./tax";

const base = {
  grossIncome: 0,
  annualRent: 0,
  pensionAnnual: 0,
  nhfAnnual: 0,
  nhisAnnual: 0,
  lifeInsuranceAnnual: 0,
  mortgageInterestAnnual: 0,
  businessExpensesAnnual: 0,
};

describe("computeTax — Nigeria Tax Act 2025 bands", () => {
  it("matches PwC's published worked example (₦25m income, ₦2m rent, 8% pension)", () => {
    // https://taxsummaries.pwc.com/nigeria/individual/sample-personal-income-tax-calculation
    const r = computeTax({ ...base, grossIncome: 25_000_000, annualRent: 2_000_000, pensionAnnual: 2_000_000 });
    expect(r.reliefs.rentRelief).toBe(400_000);
    expect(r.reliefs.total).toBe(2_400_000);
    expect(r.taxableIncome).toBe(22_600_000);
    expect(r.bands.map((b) => b.tax)).toEqual([0, 330_000, 1_620_000, 2_226_000, 0, 0]);
    expect(r.totalTax).toBe(4_176_000);
  });

  it("charges nothing on the first ₦800,000", () => {
    expect(computeTax({ ...base, grossIncome: 800_000 }).totalTax).toBe(0);
  });

  it("charges 15% on income just above ₦800,000", () => {
    expect(computeTax({ ...base, grossIncome: 1_000_000 }).totalTax).toBe(30_000);
  });

  it("applies the 25% band above ₦50m", () => {
    const r = computeTax({ ...base, grossIncome: 60_000_000 });
    expect(r.totalTax).toBe(0 + 330_000 + 1_620_000 + 2_730_000 + 5_750_000 + 2_500_000);
  });

  it("never taxes below zero when reliefs exceed income", () => {
    const r = computeTax({ ...base, grossIncome: 500_000, annualRent: 3_000_000, businessExpensesAnnual: 400_000 });
    expect(r.taxableIncome).toBe(0);
    expect(r.totalTax).toBe(0);
    expect(r.effectiveRate).toBe(0);
  });

  it("monthly set-aside covers the annual tax", () => {
    const r = computeTax({ ...base, grossIncome: 7_300_000 });
    expect(r.monthlySetAside * 12).toBeGreaterThanOrEqual(r.totalTax);
  });
});

describe("rentRelief", () => {
  it("is 20% of rent", () => expect(rentRelief(1_000_000)).toBe(200_000));
  it("is capped at ₦500,000", () => expect(rentRelief(5_000_000)).toBe(500_000));
  it("ignores negative input", () => expect(rentRelief(-10)).toBe(0));
});

describe("computeOldTax — pre-2026 PITA (Finance Act 2020 CRA + 7%–24% bands)", () => {
  it("applies Finance Act 2020 §33(2) CRA after pension and matches progressive bands", () => {
    // ₦25m gross − ₦2m pension = ₦23m adjusted gross; CRA = max(200k, 230k) + 4.6m = 4.83m
    // Taxable = 18.17m → first 3.2m = 560,000 + 14.97m × 24% (3,592,800) = 4,152,800
    const old = computeOldTax({ ...base, grossIncome: 25_000_000, annualRent: 2_000_000, pensionAnnual: 2_000_000 });
    expect(old.cra).toBe(4_830_000);
    expect(old.taxableIncome).toBe(18_170_000);
    expect(old.totalTax).toBe(4_152_800);
  });

  it("shows savings under NTA 2025 for lower and middle earners", () => {
    const lowOld = computeOldTax({ ...base, grossIncome: 800_000 });
    const lowNew = computeTax({ ...base, grossIncome: 800_000 });
    expect(lowOld.totalTax).toBe(36_400);
    expect(lowNew.totalTax).toBe(0);

    const midOld = computeOldTax({ ...base, grossIncome: 6_000_000, annualRent: 600_000 });
    const midNew = computeTax({ ...base, grossIncome: 6_000_000, annualRent: 600_000 });
    expect(midOld.totalTax).toBe(896_000);
    expect(midNew.totalTax).toBe(848_400);
    expect(midOld.totalTax - midNew.totalTax).toBe(47_600);
  });

  it("returns zero tax on zero income", () => {
    expect(computeOldTax(base)).toMatchObject({ cra: 0, taxableIncome: 0, totalTax: 0, effectiveRate: 0 });
  });
});

describe("rent paid for several years at once", () => {
  const base = { grossIncome: 10_000_000, annualRent: 0, pensionAnnual: 0, nhfAnnual: 0, nhisAnnual: 0, lifeInsuranceAnnual: 0, mortgageInterestAnnual: 0, businessExpensesAnnual: 0 };

  it("gives relief on one year's share", () => {
    expect(rentForOneYear(1_800_000, 2)).toBe(900_000);
    expect(computeTax({ ...base, annualRent: 1_800_000, rentYears: 2 }).reliefs.rentRelief).toBe(180_000);
    expect(computeTax({ ...base, annualRent: 1_800_000 }).reliefs.rentRelief).toBe(360_000);
  });

  it("still caps at ₦500,000 and treats odd inputs as one year", () => {
    expect(computeTax({ ...base, annualRent: 9_000_000, rentYears: 3 }).reliefs.rentRelief).toBe(500_000);
    expect(rentYearsOf(undefined)).toBe(1);
    expect(rentYearsOf(0)).toBe(1);
    expect(rentYearsOf(Number.NaN)).toBe(1);
    expect(rentYearsOf(9)).toBe(5);
    expect(rentRelief(rentForOneYear(600_000, 1))).toBe(120_000);
  });
});
