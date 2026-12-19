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

/**
 * Previous personal income tax bands under PITA 2011 (Sixth Schedule, as amended by
 * Finance Act 2020), in force up to 31 December 2025. Used only for the Old vs New comparison.
 */
export const PITA_BANDS: { size: number; rate: number; label: string }[] = [
  { size: 300_000, rate: 0.07, label: "First ₦300k" },
  { size: 300_000, rate: 0.11, label: "Next ₦300k" },
  { size: 500_000, rate: 0.15, label: "Next ₦500k" },
  { size: 500_000, rate: 0.19, label: "Next ₦500k" },
  { size: 1_600_000, rate: 0.21, label: "Next ₦1.6m" },
  { size: Infinity, rate: 0.24, label: "Above ₦3.2m" },
];

export const RENT_RELIEF_RATE = 0.2;
export const RENT_RELIEF_CAP = 500_000;
export const TAX_YEAR = 2026;
export const FILING_DEADLINE = "2027-03-31";

const nonNeg = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

export function rentRelief(annualRent: number): number {
  return Math.min(RENT_RELIEF_CAP, Math.round(nonNeg(annualRent) * RENT_RELIEF_RATE));
}

/** Whole years a rent payment covers, 1 to 5 (anything else counts as 1). */
export function rentYearsOf(years: number | undefined): number {
  return Number.isFinite(years) && (years as number) >= 1 ? Math.min(5, Math.round(years as number)) : 1;
}

/** One year's share of rent paid upfront for several years: the relief is 20% of a year's rent. */
export function rentForOneYear(rentPaid: number, years?: number): number {
  return Math.round(nonNeg(rentPaid) / rentYearsOf(years));
}

export function computeTax(input: TaxInput): TaxResult {
  const gross = Math.round(nonNeg(input.grossIncome));

  const reliefs = {
    rentRelief: rentRelief(rentForOneYear(input.annualRent, input.rentYears)),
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

/** National minimum wage under the old law (₦70,000 a month since 2024), below which PITA's minimum tax did not apply. */
const OLD_LAW_MIN_WAGE_ANNUAL = 840_000;

export interface OldLawTaxResult {
  grossIncome: number;
  cra: number;
  exemptDeductions: number;
  taxableIncome: number;
  totalTax: number;
  effectiveRate: number;
  /** True when PITA's minimum tax (1% of gross income) was higher than the band tax. */
  minimumTaxApplied: boolean;
}

/**
 * Compute tax on the same income under the pre-2026 Personal Income Tax Act (PITA 2011,
 * as amended by Finance Act 2020 §20 / §33(2)): tax-exempt deductions and work costs are
 * taken off first, then Consolidated Relief Allowance = max(₦200k, 1% of adjusted gross)
 * + 20% of adjusted gross (no separate rent relief), then the 7%–24% Sixth Schedule bands.
 */
export function computeOldTax(input: TaxInput): OldLawTaxResult {
  const gross = Math.round(nonNeg(input.grossIncome));
  const exemptDeductions =
    Math.round(nonNeg(input.pensionAnnual)) +
    Math.round(nonNeg(input.nhfAnnual)) +
    Math.round(nonNeg(input.nhisAnnual)) +
    Math.round(nonNeg(input.lifeInsuranceAnnual)) +
    Math.round(nonNeg(input.mortgageInterestAnnual)) +
    Math.round(nonNeg(input.businessExpensesAnnual));
  const adjustedGross = Math.max(0, gross - exemptDeductions);
  const cra = adjustedGross > 0 ? Math.round(Math.max(200_000, adjustedGross * 0.01) + adjustedGross * 0.2) : 0;
  const taxableIncome = Math.max(0, adjustedGross - cra);

  let remaining = taxableIncome;
  let bandTax = 0;
  for (const b of PITA_BANDS) {
    const slice = Math.max(0, Math.min(remaining, b.size));
    remaining -= slice;
    bandTax += Math.round(slice * b.rate);
  }
  // PITA's minimum tax: when the bands give less than 1% of gross income, 1% of gross is due
  // (people on the national minimum wage or less were exempt: ₦70,000 a month, ₦840,000 a year).
  const minimumTax = gross > OLD_LAW_MIN_WAGE_ANNUAL ? Math.round(gross * 0.01) : 0;
  const totalTax = Math.max(bandTax, minimumTax);

  return {
    grossIncome: gross,
    cra,
    exemptDeductions,
    taxableIncome,
    totalTax,
    minimumTaxApplied: totalTax > bandTax,
    effectiveRate: gross > 0 ? totalTax / gross : 0,
  };
}

/** Whole days from `fromISO` to `toISO` (both yyyy-mm-dd), never negative. */
export function daysBetween(fromISO: string, toISO: string): number {
  const a = Date.UTC(+fromISO.slice(0, 4), +fromISO.slice(5, 7) - 1, +fromISO.slice(8, 10));
  const b = Date.UTC(+toISO.slice(0, 4), +toISO.slice(5, 7) - 1, +toISO.slice(8, 10));
  return Math.max(0, Math.round((b - a) / 86_400_000));
}
