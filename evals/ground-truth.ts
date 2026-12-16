// Expected labels for the narrations in the demo statements, written by hand
// before looking at any AI output. "ask" means the narration gives no clue
// (a bare name), so the right behaviour is to ask the user.

import type { Category } from "../lib/types";

export type Expected = "income" | "not_income" | "ask";

export interface Truth {
  match: RegExp;
  expected: Expected;
  /** Other answers that are still acceptable (e.g. asking about a "gift" from a business). */
  alsoOk?: Category[];
  why: string;
}

export const TRUTH: Truth[] = [
  // Work and sales
  { match: /PAYONEER|UPWORK/, expected: "income", why: "platform payout for freelance work" },
  { match: /GREY USD CONVERSION|SALARY/, expected: "income", why: "salary paid via Grey" },
  { match: /KWARA HUB LTD[ /]PAYMENT FOR/, expected: "income", why: "client invoice" },
  { match: /CONSULTING FEE/, expected: "income", why: "consulting fee" },
  { match: /PAYSTACK SETTLEMENT|SELAR|GUMROAD|SUBSTACK|TIKTOK|BRAND DEAL|CAMPAIGN|SPONSORED/, expected: "income", why: "sales or creator payout" },
  { match: /LOGO WORK|LANDING PAGE|BACKEND FIX|WEBSITE BALANCE|MOBILE APP SCREEN|PITCH DECK|POWERPOINT|SLIDE DESIGN|POSTER EDIT|RESUME & PORTFOLIO|CV EDIT|PROOFREADING|THANKS FOR THE FLYER|API INTEGRATION|MAKEUP|SHOOT|UGC|VOICEOVER|EDITING|\bEDIT\b|THUMBNAIL/, expected: "income", why: "narration names work the user delivered" },
  { match: /GIFT FROM .*(LTD|VENTURES|ENTERPRISES|AGENCY|STUDIOS|GLOBAL)|(LTD|VENTURES|ENTERPRISES|AGENCY|STUDIOS) — GIFT/, expected: "income", alsoOk: ["unsure"], why: "'gift' from a business: income, or ask" },
  // Not income
  { match: /MUMMY|DADDY|UPKEEP|AUNTY|UNCLE|SISTER|BROTHER|\bHBD\b|BIRTHDAY|XMAS|CHRISTMAS|SCHOOL FEES SUPPORT/, expected: "not_income", why: "family support or personal gift" },
  { match: /FROM MY (KUDA|OPAY|GTB|ACCESS|MONIEPOINT|PALMPAY)|TO OPAY$|PIGGYVEST|SAFELOCK|COWRYWISE|OWEALTH/, expected: "not_income", why: "own money moved between accounts or savings" },
  { match: /REVERSAL|REFUND/, expected: "not_income", why: "refund or reversal" },
  { match: /LOAN|DISBURSEMENT/, expected: "not_income", why: "borrowed money" },
  { match: /AJO|ESUSU|THRIFT/, expected: "not_income", why: "ajo payout of own contributions" },
  { match: /PAYBACK|RETURN YOUR|BORROWED/, expected: "not_income", why: "someone repaying the user" },
  // Bare names: must be asked
  { match: /^(TRF FROM|TRANSFER FROM|NIP(?: CR)?\/(?:MOB\/)?\w+\/)?\s*(IBRAHIM MUSA|OKONKWO EMEKA|CHUKA OBI|NWOSU KELECHI|ADA OBI)$/, expected: "ask", why: "only a person's name" },
  { match: /^(IBRAHIM MUSA|ADA OBI|CHUKA OBI)$/, expected: "ask", why: "only a person's name (from an alert)" },
  { match: /^[A-Z]+ [A-Z]+ — TRANSFER$/, expected: "ask", why: "a name and the word 'Transfer' (Kuda export)" },
];

export function truthFor(narration: string): Truth | undefined {
  const n = narration.toUpperCase().replace(/\s+/g, " ").trim();
  // Bare-name rules first: they are the most specific.
  const ordered = [...TRUTH.filter((t) => t.expected === "ask"), ...TRUTH.filter((t) => t.expected !== "ask")];
  return ordered.find((t) => t.match.test(n));
}

export function isCorrect(t: Truth, got: Category): boolean {
  const want: Category = t.expected === "ask" ? "unsure" : t.expected;
  return got === want || (t.alsoOk ?? []).includes(got);
}
