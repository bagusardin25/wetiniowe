import type { BandLine, TaxInput, TaxResult } from "./types";

/**
 * Personal income tax bands under the Nigeria Tax Act 2025 (Fourth Schedule),
 * effective 1 January 2026. Source: PwC Worldwide Tax Summaries, Nigeria,
 * "Taxes on personal income", last reviewed 29 May 2026.
 */
export const PIT_BANDS: { size: number; rate: number; label: string }[] = [
  { size: 800_000, rate: 0, label: "First ₦800k" },
  { size: 2_200_000, rate: 0.15, label: "Next ₦2.2m" },
  { size: 9_000_000, rate: 0.18, label: "Next ₦9m" },
  { size: 13_000_000, rate: 0.21, label: "Next ₦13m" },
  { size: 25_000_000, rate: 0.23, label: "Next ₦25m" },
  { size: Infinity, rate: 0.25, label: "Above ₦50m" },
];

export const RENT_RELIEF_RATE = 0.2;
export const RENT_RELIEF_CAP = 500_000;
export const TAX_YEAR = 2026;
export const FILING_DEADLINE = "2027-03-31";

const nonNeg = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

export function rentRelief(annualRent: number): number {
  return Math.min(RENT_RELIEF_CAP, Math.round(nonNeg(annualRent) * RENT_RELIEF_RATE));
}

export function computeTax(input: TaxInput): TaxResult {
  const gross = Math.round(nonNeg(input.grossIncome));

  const reliefs = {
    rentRelief: rentRelief(input.annualRent),
    pension: Math.round(nonNeg(input.pensionAnnual)),
    nhf: Math.round(nonNeg(input.nhfAnnual)),
    nhis: Math.round(nonNeg(input.nhisAnnual)),
    lifeInsurance: Math.round(nonNeg(input.lifeInsuranceAnnual)),
    mortgageInterest: Math.round(nonNeg(input.mortgageInterestAnnual)),
    businessExpenses: Math.round(nonNeg(input.businessExpensesAnnual)),
    total: 0,
  };
  reliefs.total =
    reliefs.rentRelief +
    reliefs.pension +
    reliefs.nhf +
    reliefs.nhis +
    reliefs.lifeInsurance +
    reliefs.mortgageInterest +
    reliefs.businessExpenses;

  const taxableIncome = Math.max(0, gross - reliefs.total);

  let remaining = taxableIncome;
  const bands: BandLine[] = PIT_BANDS.map((b) => {
    const amountInBand = Math.max(0, Math.min(remaining, b.size));
    remaining -= amountInBand;
    return {
      label: b.label,
      rate: b.rate,
      amountInBand,
      tax: Math.round(amountInBand * b.rate),
    };
  });

  const totalTax = bands.reduce((s, b) => s + b.tax, 0);

  return {
    grossIncome: gross,
    reliefs,
    taxableIncome,
    bands,
    totalTax,
    effectiveRate: gross > 0 ? totalTax / gross : 0,
    monthlySetAside: Math.ceil(totalTax / 12),
  };
}

/** Whole days from `fromISO` to `toISO` (both yyyy-mm-dd), never negative. */
export function daysBetween(fromISO: string, toISO: string): number {
  const a = Date.UTC(+fromISO.slice(0, 4), +fromISO.slice(5, 7) - 1, +fromISO.slice(8, 10));
  const b = Date.UTC(+toISO.slice(0, 4), +toISO.slice(5, 7) - 1, +toISO.slice(8, 10));
  return Math.max(0, Math.round((b - a) / 86_400_000));
}
