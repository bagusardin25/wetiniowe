// Shared contract between the UI, the rules, the tax engine and /api/classify.

export type Category = "income" | "not_income" | "unsure";

export type Reason =
  | "platform_payout" // Payoneer, Upwork, Grey, Deel, Raenest...
  | "salary"
  | "client_payment"
  | "creator_payout" // brand deals, TikTok, Selar, YouTube
  | "family_support"
  | "self_transfer" // between your own accounts or savings apps
  | "refund_reversal"
  | "loan"
  | "ajo_payout"
  | "gift_label_on_business" // "gift" written on a payment from a business
  | "sales" // POS takings, card settlements, goods sold: turnover, taxed on profit
  | "crypto_sale" // selling crypto (Binance P2P etc.): only the gain is income
  | "unknown";

export type LabelSource = "rule" | "ai" | "user";

/** One money-in (or, in `ParseResult.outflows`, money-out) line from a statement. Amounts are in naira. */
export interface Txn {
  id: string;
  date: string; // ISO yyyy-mm-dd
  narration: string;
  amount: number; // positive naira
  /** Which statement the line came from, when more than one account is loaded. */
  account?: string;
  /** Foreign currency code (e.g. "USD") before the user converts the line to naira. */
  currency?: string;
}

export interface ClassifiedTxn extends Txn {
  category: Category;
  reason: Reason;
  confidence: number; // 0..1
  source: LabelSource;
  explanation: string;
}

/** POST /api/classify request (narrations already redacted in the browser). */
export interface ClassifyRequest {
  items: { id: string; narration: string; amount: number }[];
  /** Language for the explanations: English (default) or Nigerian Pidgin. */
  lang?: "en" | "pcm";
}

/** POST /api/classify response. */
export interface ClassifyResponse {
  results: {
    id: string;
    category: Category;
    reason: Reason;
    confidence: number;
    explanation: string;
  }[];
}

export interface StatementPeriod {
  from: string; // ISO
  to: string; // ISO
  months: number; // rounded, at least 1
}

export interface ParseResult {
  txns: Txn[];
  /** Money that went out (positive amounts). Used to find reliefs and transfers between your own accounts. */
  outflows: Txn[];
  period: StatementPeriod | null;
  skippedDebits: number;
  warnings: string[];
  /** Set when the statement is not in naira (e.g. "USD"): amounts must be converted before use. */
  currency?: string;
  /** Distinct foreign currency codes found (e.g. ["USD", "GBP"] in mixed pasted alerts). */
  currencies?: string[];
  /** True when lines mix currencies (e.g. naira + USD, or USD + GBP), so only tagged lines convert. */
  mixedCurrency?: boolean;
  /** The account holder's name, when the statement prints it above the table. Credits from that name are your own money moving. */
  owner?: string;
}

/** Two-letter code of a state or the FCT (see lib/states.ts). */
export type StateCode = string;

/** What the user tells us on the details screen. All annual naira amounts. */
export interface Details {
  state: StateCode;
  annualRent: number;
  pensionAnnual: number;
  nhfAnnual: number;
  nhisAnnual: number;
  lifeInsuranceAnnual: number;
  mortgageInterestAnnual: number;
  businessExpensesAnnual: number;
  projectToFullYear: boolean;
  /** Did the employer already take tax (PAYE) from the salary? null = not asked or not answered. */
  payeAnswer?: "yes" | "no" | "unsure" | null;
  /** PAYE taken in the year, from payslips (or our estimate). Credited against the tax. */
  payeAnnual?: number;
  /** true while payeAnnual is our estimate, false once the user typed their own figure. */
  payeEstimated?: boolean;
  /** Withholding tax clients deducted (on credit notes). Added back to income and credited, like PAYE. */
  whtAnnual?: number;
  /** What the user paid for the crypto they sold: only the gain is income. */
  cryptoCostAnnual?: number;
  /** Years the rent payment covers (landlords often take 1–2 years upfront). Relief is on one year's rent. Default 1. */
  rentYears?: number;
  /** True once the state came from the user or a sample's preset; false means Lagos is only our guess. */
  stateConfirmed?: boolean;
}

export interface TaxInput {
  grossIncome: number;
  annualRent: number;
  pensionAnnual: number;
  nhfAnnual: number;
  nhisAnnual: number;
  lifeInsuranceAnnual: number;
  mortgageInterestAnnual: number;
  businessExpensesAnnual: number;
  /** Years the rent paid covers; relief is on one year's share. Default 1. */
  rentYears?: number;
}

export interface BandLine {
  label: string; // e.g. "Next ₦2.2m"
  rate: number; // 0.15
  amountInBand: number;
  tax: number;
}

export interface TaxResult {
  grossIncome: number;
  reliefs: {
    rentRelief: number;
    pension: number;
    nhf: number;
    nhis: number;
    lifeInsurance: number;
    mortgageInterest: number;
    businessExpenses: number;
    total: number;
  };
  taxableIncome: number;
  bands: BandLine[];
  totalTax: number;
  effectiveRate: number; // totalTax / grossIncome (0 when no income)
  monthlySetAside: number;
}
