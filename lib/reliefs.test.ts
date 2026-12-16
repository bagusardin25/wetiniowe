import { describe, expect, it } from "vitest";
import { DEFAULT_DETAILS } from "./defaults";
import { applyFound, detectReliefs, reliefFieldOf } from "./reliefs";
import { PERSONAS } from "./samples";
import type { Txn } from "./types";

const out = (date: string, narration: string, amount: number, id = narration + date): Txn => ({ id, date, narration, amount });

describe("reliefFieldOf", () => {
  it.each([
    ["TRANSFER TO ADEWALE PROPERTIES - RENT 2026", "annualRent"],
    ["Transfer to LEKKI GARDENS ESTATE RENT", "annualRent"],
    ["TRF TO MR BELLO LANDLORD", "annualRent"],
    ["ARM PENSION MANAGERS — Micro pension contribution", "pensionAnnual"],
    ["NHF CONTRIBUTION FMBN", "nhfAnnual"],
    ["NHIA ENROLMENT", "nhisAnnual"],
    ["AIICO LIFE INSURANCE PREMIUM", "lifeInsuranceAnnual"],
    ["WEB PURCHASE - FIGMA.COM USD SUBSCRIPTION", "businessExpensesAnnual"],
    ["Mobile Data", "businessExpensesAnnual"],
    ["MTN DATA BUNDLE 080****4421", "businessExpensesAnnual"],
    ["POS/WEB PURCHASE JUMIA NG RING LIGHT", "businessExpensesAnnual"],
    ["SHOP RENT - BALOGUN MARKET", "businessExpensesAnnual"],
    ["COWORKING DESK - CCHUB", "businessExpensesAnnual"],
  ])("%s → %s", (narration, field) => expect(reliefFieldOf(narration)).toBe(field));

  it.each([
    "AIRTIME/MTN/VTU",
    "POS PURCHASE @ SHOPRITE ILORIN",
    "CAR RENT FOR WEDDING",
    "Card Payment - NETFLIX.COM",
    "RENMONEY LOAN REPAYMENT",
    "TRANSFER TO PARENTS UPKEEP",
    "CURRENT ACCOUNT MAINTENANCE FEE",
    "Electricity - IKEDC Prepaid",
  ])("ignores %s", (narration) => expect(reliefFieldOf(narration)).toBeNull());
});

describe("detectReliefs", () => {
  it("groups repeat payments and keeps one-off rent as paid", () => {
    const found = detectReliefs(
      [
        out("2026-02-02", "TRANSFER TO ADEWALE PROPERTIES - RENT 2026", 650_000),
        out("2026-01-10", "WEB PURCHASE - FIGMA.COM USD SUBSCRIPTION 001", 15_000),
        out("2026-02-10", "WEB PURCHASE - FIGMA.COM USD SUBSCRIPTION 002", 15_000),
        out("2026-02-18", "POS PURCHASE @ SHOPRITE ILORIN", 18_250),
      ],
      { from: "2026-01-01", to: "2026-12-12", months: 12 },
    );
    expect(found.map((g) => [g.field, g.total, g.annual, g.lines.length])).toEqual([
      ["annualRent", 650_000, 650_000, 1],
      ["businessExpensesAnnual", 30_000, 30_000, 2],
    ]);
  });

  it("scales repeat payments to 12 months in a part-year statement, but not a one-off rent", () => {
    const found = detectReliefs(
      [
        out("2026-01-05", "ARM PENSION CONTRIBUTION", 20_000, "p1"),
        out("2026-02-05", "ARM PENSION CONTRIBUTION", 20_000, "p2"),
        out("2026-03-05", "ARM PENSION CONTRIBUTION", 20_000, "p3"),
        out("2026-02-01", "HOUSE RENT TO LANDLORD", 900_000),
      ],
      { from: "2026-01-01", to: "2026-03-31", months: 3 },
    );
    const pension = found.find((g) => g.field === "pensionAnnual")!;
    expect(pension).toMatchObject({ total: 60_000, annual: 240_000, projected: true });
    expect(found.find((g) => g.field === "annualRent")).toMatchObject({ annual: 900_000, projected: false });
  });

  it("applyFound sums the groups that are on, per field, and leaves other fields alone", () => {
    const found = detectReliefs(
      [
        out("2026-01-08", "SPECTRANET 4G", 15_000),
        out("2026-01-10", "CANVA PRO", 6_500),
        out("2026-02-02", "RENT TO LANDLORD", 650_000),
      ],
      null,
    );
    const canva = found.find((g) => g.label.includes("CANVA"))!;
    const d = applyFound({ ...DEFAULT_DETAILS, nhfAnnual: 5_000 }, found, (k) => k !== canva.key);
    expect(d).toMatchObject({ annualRent: 650_000, businessExpensesAnnual: 15_000, nhfAnnual: 5_000 });
  });
});

describe("sample people", () => {
  // The reliefs used to be typed into each persona; now they come from its money out.
  it.each([
    ["tolu", { annualRent: 650_000, businessExpensesAnnual: 360_000 }],
    ["chidi", { annualRent: 3_500_000, businessExpensesAnnual: 0 }],
    ["amaka", { annualRent: 2_400_000, businessExpensesAnnual: 600_000 }],
  ])("%s's money out gives the same reliefs as before", (id, expected) => {
    const p = PERSONAS.find((x) => x.id === id)!;
    const found = detectReliefs(p.outflows, { from: "2026-01-01", to: "2026-12-12", months: 12 });
    const d = applyFound({ ...DEFAULT_DETAILS, businessExpensesAnnual: 0 }, found, () => true);
    expect(d).toMatchObject(expected);
  });
});
