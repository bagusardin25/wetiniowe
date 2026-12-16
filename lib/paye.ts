// Salary that reaches your account has usually had PAYE taken out by the employer
// already. The return still counts that tax: add it back to income, then subtract it
// from what is left to pay.

import { computeTax } from "./tax";
import type { ClassifiedTxn } from "./types";

const SALARY = /\b(SALARY|SAL|PAYROLL|WAGES?|NET PAY)\b/;

/** Counted lines that look like a salary: the salary rule, or the word in the narration. */
export function salaryLines(txns: ClassifiedTxn[]): ClassifiedTxn[] {
  return txns.filter((t) => t.category !== "not_income" && (t.reason === "salary" || SALARY.test(` ${t.narration.toUpperCase().replace(/[^A-Z]+/g, " ")} `)));
}

/**
 * PAYE an employer would have taken from a salary that landed as `netAnnual`.
 * Finds the gross G where G − tax(G) = net, with no reliefs: a starting figure the
 * user replaces with the one on their payslips.
 */
export function estimatePaye(netAnnual: number): number {
  const net = Math.max(0, Math.round(netAnnual));
  if (!net) return 0;
  const tax = (g: number) => computeTax({ grossIncome: g, annualRent: 0, pensionAnnual: 0, nhfAnnual: 0, nhisAnnual: 0, lifeInsuranceAnnual: 0, mortgageInterestAnnual: 0, businessExpensesAnnual: 0 }).totalTax;
  let lo = net;
  let hi = net * 2;
  for (let i = 0; i < 60 && hi - lo > 1; i++) {
    const mid = (lo + hi) / 2;
    if (mid - tax(mid) < net) lo = mid;
    else hi = mid;
  }
  return Math.round(tax(hi) / 100) * 100;
}
