import { totalsOf, type Totals } from "./classify";
import { salaryLines } from "./paye";
import { computeOldTax, computeTax, rentForOneYear, rentYearsOf, type OldLawTaxResult } from "./tax";
import type { ClassifiedTxn, Details, StatementPeriod, TaxResult } from "./types";

export interface Estimate {
  totals: Totals;
  /** Income + lines the user did not confirm (counted to be safe). */
  counted: number;
  months: number;
  /** 12 / months when projecting a part-year statement, else 1. */
  factor: number;
  grossIncome: number;
  result: TaxResult;
  /** Same income under pre-2026 PITA (Finance Act 2020 CRA + 7%–24% bands). */
  oldLaw: OldLawTaxResult;
  /** oldLaw.totalTax − result.totalTax: positive means NTA 2025 saves money; negative means it costs more. */
  lawDiff: number;
  /** What the "every transfer is taxed" myth would charge on the same reliefs. */
  mythTax: number;
  /** mythTax − result.totalTax: what sorting saved. */
  mythCost: number;
  countsShare: number;
  /** PAYE the employer already took: added back to income, then credited. */
  paye: number;
  /** Tax still to pay after PAYE. */
  toPay: number;
  /** PAYE above the year's tax: may be refundable. */
  overpaid: number;
  /** Withholding tax on credit notes: added back and credited like PAYE. */
  wht: number;
  /** Cost of crypto sold, taken off the crypto sales counted as income. */
  cryptoCost: number;
  /** Salary-only income at or under the national minimum wage: exempt (still file). */
  minWageExempt: boolean;
}

/** ₦70,000 a month: employment income at or below it is exempt (Nigeria Tax Act 2025). */
export const MIN_WAGE_ANNUAL = 840_000;

const pos = (n: number | undefined) => (n !== undefined && Number.isFinite(n) && n > 0 ? Math.round(n) : 0);

/** PAYE counts only when the user said yes (or typed an amount without answering). */
export function payeOf(details: Details): number {
  if (details.payeAnswer === "no" || details.payeAnswer === "unsure") return 0;
  return pos(details.payeAnnual);
}

export function estimate(txns: ClassifiedTxn[], details: Details, period: StatementPeriod | null): Estimate {
  const totals = totalsOf(txns);
  const months = period?.months ?? 12;
  const factor = details.projectToFullYear && months < 12 ? 12 / months : 1;
  const counted = totals.income + totals.unsure;
  const paye = payeOf(details);
  const wht = pos(details.whtAnnual);
  // Only the gain on crypto sold is income: take off what it cost, up to the sales counted.
  const cryptoSales = txns.filter((t) => t.reason === "crypto_sale" && t.category !== "not_income").reduce((s, t) => s + t.amount, 0);
  const cryptoCost = Math.min(pos(details.cryptoCostAnnual), Math.round(cryptoSales * factor));
  // Salary and fees land after PAYE and WHT were taken, so that tax is added back to reach the income the law taxes.
  const grossIncome = Math.max(0, Math.round(counted * factor) + paye + wht - cryptoCost);
  let result = computeTax({ ...details, grossIncome });
  const salaryOnly = counted > 0 && salaryLines(txns).reduce((s, t) => s + t.amount, 0) >= counted;
  const minWageExempt = salaryOnly && grossIncome <= MIN_WAGE_ANNUAL && result.totalTax > 0;
  let oldLaw = computeOldTax({ ...details, grossIncome });
  if (minWageExempt) {
    result = { ...result, bands: result.bands.map((b) => ({ ...b, tax: 0 })), totalTax: 0, effectiveRate: 0, monthlySetAside: 0 };
    oldLaw = { ...oldLaw, totalTax: 0, effectiveRate: 0 };
  }
  const mythTax = computeTax({ ...details, grossIncome: Math.round(totals.inflow * factor) + paye + wht }).totalTax;
  const credits = paye + wht;
  return {
    totals,
    counted,
    months,
    factor,
    grossIncome,
    result,
    oldLaw,
    lawDiff: oldLaw.totalTax - result.totalTax,
    mythTax,
    mythCost: Math.max(0, mythTax - result.totalTax),
    countsShare: totals.inflow ? counted / totals.inflow : 0,
    paye,
    toPay: Math.max(0, result.totalTax - credits),
    overpaid: Math.max(0, credits - result.totalTax),
    wht,
    cryptoCost,
    minWageExempt,
  };
}

/** Plain-text figures the user can copy into a State IRS self-assessment form. */
export function filingSummary(e: Estimate, details: Details, stateName: string, irs: string, naira: (n: number) => string, portalUrl?: string): string {
  const r = e.result.reliefs;
  const reliefs = [
    r.rentRelief && `rent relief ${naira(r.rentRelief)}`,
    r.pension && `pension ${naira(r.pension)}`,
    r.nhf && `NHF ${naira(r.nhf)}`,
    r.nhis && `NHIS ${naira(r.nhis)}`,
    r.lifeInsurance && `life insurance ${naira(r.lifeInsurance)}`,
    r.mortgageInterest && `home loan interest ${naira(r.mortgageInterest)}`,
    r.businessExpenses && `work costs ${naira(r.businessExpenses)}`,
  ].filter(Boolean);
  return [
    "WetinIOwe estimate — year of assessment 2026 (Nigeria Tax Act 2025)",
    `State of residence: ${stateName} (${irs})`,
    ...(portalUrl ? [`Official filing portal: ${portalUrl}`] : []),
    `Gross income: ${naira(e.grossIncome)}${e.factor !== 1 ? ` (projected from ${e.months} months)` : ""}${e.paye ? ` (incl. ${naira(e.paye)} PAYE taken from salary)` : ""}`,
    `Reliefs: ${reliefs.length ? reliefs.join("; ") : "none"} (total ${naira(r.total)})`,
    `Taxable income: ${naira(e.result.taxableIncome)}`,
    `Tax payable: ${naira(e.result.totalTax)}`,
    ...(e.paye ? [`PAYE already deducted by employer: ${naira(e.paye)}`] : []),
    ...(e.wht ? [`Withholding tax credit: ${naira(e.wht)}`] : []),
    ...(e.paye || e.wht ? [`Balance to pay: ${naira(e.toPay)}`] : []),
    ...(e.cryptoCost ? [`Cost of crypto sold (only the gain is income): ${naira(e.cryptoCost)}`] : []),
    rentYearsOf(details.rentYears) > 1
      ? `Rent paid: ${naira(details.annualRent)} for ${rentYearsOf(details.rentYears)} years (one year: ${naira(rentForOneYear(details.annualRent, details.rentYears))})`
      : `Annual rent declared: ${naira(details.annualRent)}`,
    "File by 31 March 2027 even if you owe nothing (Nigeria Tax Administration Act 2025, s. 13). Late filing: ₦100,000, then ₦50,000 for each month after (s. 101).",
    "Estimate only, not tax advice. Check the figures before you file.",
  ].join("\n");
}
