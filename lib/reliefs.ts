// Find reliefs in the money that went out: rent, pension, NHF, health and life
// insurance, and costs of earning the income. The user confirms every one.

import { similarKey } from "./classify";
import { rentForOneYear, rentRelief } from "./tax";
import type { Details, StatementPeriod, Txn } from "./types";

export type ReliefField = "annualRent" | "pensionAnnual" | "nhfAnnual" | "nhisAnnual" | "lifeInsuranceAnnual" | "businessExpensesAnnual";

export interface FoundGroup {
  /** Stable id: field + the narration without reference numbers. */
  key: string;
  field: ReliefField;
  label: string;
  lines: Txn[];
  /** Sum in the statement. */
  total: number;
  /** What goes into the yearly field: `total`, or scaled to 12 months for repeat payments in a part-year statement. */
  annual: number;
  projected: boolean;
  /** Paid to a property company without saying "rent": shown as "looks like rent" for the user to confirm. */
  likely?: boolean;
}

interface Pattern {
  field: ReliefField;
  test: RegExp;
  not?: RegExp;
}

// Order matters: the first match wins. Office or shop rent is a work cost, not home rent.
const PATTERNS: Pattern[] = [
  {
    field: "businessExpensesAnnual",
    test: /\b(OFFICE RENT|SHOP RENT|STUDIO RENT|STALL RENT|CO-?WORKING|WORKSPACE|HUB DESK|DESK SPACE)\b/,
  },
  {
    // Traders: stock bought to resell is a cost of the business, not personal spending.
    field: "businessExpensesAnnual",
    test: /\b(SUPPLIERS?|SUPPLIES|STOCK|RESTOCK|RESTOCKING|WHOLESALE|WHOLESALERS?|DISTRIBUTORS?|DEPOT|INVENTORY|RAW MATERIALS?|FABRICS?|PACKAGING)\b/,
  },
  {
    field: "annualRent",
    test: /\b(RENT|RENTS|LANDLORD|TENANCY|HOUSE RENT)\b/,
    // Fees around a tenancy are not rent; neither is renting a car or chairs for a party.
    not: /\b(CAR|BUS|CAMERA|EQUIPMENT|GENERATOR|CHAIRS?|CANOPY|TABLES?|CAUTION|AGENCY|AGENT|AGREEMENT|LEGAL|SERVICE CHARGE|INSPECTION)\b/,
  },
  {
    field: "pensionAnnual",
    test: /\b(PENSIONS?|PENSURE|PFA|RSA CONTRIBUTION|MICRO ?PENSION|VOLUNTARY CONTRIBUTION)\b/,
  },
  {
    field: "nhfAnnual",
    test: /\b(NHF|NATIONAL HOUSING FUND|FMBN)\b/,
  },
  {
    field: "nhisAnnual",
    test: /\b(NHIS|NHIA|NATIONAL HEALTH INSURANCE)\b/,
  },
  {
    field: "lifeInsuranceAnnual",
    test: /\b(LIFE (INSURANCE|ASSURANCE|POLICY|COVER|PLAN)|ANNUITY|AIICO|LEADWAY ASSURANCE)\b/,
  },
  {
    field: "businessExpensesAnnual",
    test: /\b(CANVA|ADOBE|FIGMA|NOTION|GITHUB|VERCEL|AWS|DIGITALOCEAN|NAMECHEAP|GODADDY|HOSTINGER|WHOGOHOST|GOOGLE ?(WORKSPACE|CLOUD)|GSUITE|MICROSOFT ?365|OFFICE ?365|ZOOM|SLACK|CHATGPT|OPENAI|ANTHROPIC|MIDJOURNEY|CAPCUT|FRAMER|WEBFLOW|LINKEDIN PREMIUM|UPWORK CONNECTS|STARLINK|SPECTRANET|IPNX|TIZETI|FIBERONE|SMILE (4G|DATA)|BROADBAND|INTERNET SUB(SCRIPTION)?|MOBILE DATA|DATA BUNDLE|DATA SUB(SCRIPTION)?|MTN DATA|AIRTEL DATA|GLO DATA|9MOBILE DATA|RING ?LIGHT|TRIPOD|MICROPHONE)\b/,
  },
];

const FIELD_ORDER: ReliefField[] = ["annualRent", "pensionAnnual", "nhfAnnual", "nhisAnnual", "lifeInsuranceAnnual", "businessExpensesAnnual"];

export const RELIEF_FIELD_LABEL: Record<ReliefField, string> = {
  annualRent: "Rent",
  pensionAnnual: "Pension",
  nhfAnnual: "NHF",
  nhisAnnual: "Health insurance (NHIS)",
  lifeInsuranceAnnual: "Life insurance",
  businessExpensesAnnual: "Business and work costs",
};

const norm = (narration: string) => ` ${narration.toUpperCase().replace(/[._/|-]+/g, " ")} `;

export function reliefFieldOf(narration: string): ReliefField | null {
  const n = norm(narration);
  for (const p of PATTERNS) if (p.test.test(n) && !(p.not && p.not.test(n))) return p.field;
  return null;
}

// A big payment to a property company, with no word saying what it was for.
const PROPERTY = /\b(PROPERTIES|PROPERTY|ESTATES?|APARTMENTS?|HOMES|REALTY|REALTORS?|HOUSING|LODGE|RESIDENCES?)\b/;
const NOT_RENT = /\b(DUES?|LEVY|SECURITY|POWER|ELECTRICITY|WATER|DIESEL|WASTE|SERVICE|CAUTION|AGENCY|AGENT|LEGAL|INSPECTION|FORM|LAND|PLOT|SURVEY|DEPOSIT)\b/;
export const LIKELY_RENT_MIN = 100_000;

/** True for "TRANSFER TO JABI LAKE APARTMENTS" of ₦100k or more: maybe rent, so the user decides. */
export function looksLikeRent(narration: string, amount: number): boolean {
  const n = norm(narration);
  return amount >= LIKELY_RENT_MIN && PROPERTY.test(n) && !NOT_RENT.test(n);
}

const MONTH_WORDS = /\b(JAN(UARY)?|FEB(RUARY)?|MAR(CH)?|APR(IL)?|MAY|JUNE?|JULY?|AUG(UST)?|SEPT?(EMBER)?|OCT(OBER)?|NOV(EMBER)?|DEC(EMBER)?)\b/g;

/** Group key: monthly rent "FOR MARCH", "FOR APRIL" is one payee, not twelve. */
const groupKey = (narration: string) => similarKey(narration).replace(MONTH_WORDS, "").replace(/\s+/g, " ").trim();

/**
 * Group the outflows that look like reliefs. Repeat payments in a part-year statement
 * are scaled to 12 months only when `projectToFullYear` is on, matching the income estimate.
 */
export function detectReliefs(outflows: Txn[], period: StatementPeriod | null, projectToFullYear = true): FoundGroup[] {
  const groups = new Map<string, FoundGroup>();
  for (const t of outflows) {
    const sure = reliefFieldOf(t.narration);
    const likely = !sure && looksLikeRent(t.narration, t.amount);
    const field = sure ?? (likely ? "annualRent" : null);
    if (!field) continue;
    const key = `${field}:${likely ? "likely:" : ""}${groupKey(t.narration)}`;
    const g = groups.get(key) ?? { key, field, label: t.narration.replace(/\s+/g, " ").trim(), lines: [], total: 0, annual: 0, projected: false, ...(likely ? { likely } : {}) };
    g.lines.push(t);
    g.total += t.amount;
    groups.set(key, g);
  }
  const months = period?.months ?? 12;
  return [...groups.values()]
    .map((g) => {
      const repeats = new Set(g.lines.map((l) => l.date.slice(0, 7))).size > 1;
      const projected = projectToFullYear && repeats && months < 12;
      return { ...g, total: Math.round(g.total), annual: Math.round(projected ? (g.total * 12) / months : g.total), projected };
    })
    .sort((a, b) => FIELD_ORDER.indexOf(a.field) - FIELD_ORDER.indexOf(b.field) || b.annual - a.annual);
}

/**
 * Groups that start unticked: "looks like rent" when the statement already shows a
 * payment that says rent. With no such payment, the likely one is the best guess and starts ticked.
 */
export function defaultOff(groups: FoundGroup[]): string[] {
  const sureRent = groups.some((g) => g.field === "annualRent" && !g.likely);
  return groups
    .filter((g) => (sureRent && g.likely) || (g.field === "businessExpensesAnnual" && (MIXED_USE.test(g.label.toUpperCase()) || EQUIPMENT.test(g.label.toUpperCase()))))
    .map((g) => g.key);
}

// Phone data is mostly personal too: the user ticks it if it was for work.
const MIXED_USE = /\b(MOBILE DATA|DATA BUNDLE|DATA SUB|MTN|AIRTEL|GLO|9MOBILE|AIRTIME)\b/;
// Gear bought once and kept for years (a ring light, a camera) is an asset, not a yearly cost: it starts unticked.
const EQUIPMENT = /\b(RING ?LIGHT|TRIPOD|MICROPHONE|MIC|CAMERA|GIMBAL|LENS|MONITOR|LAPTOP|PHONE)\b/;

/**
 * What the ticked groups take off taxable income: rent counts at 20% (up to ₦500k);
 * the rest count in full. `paid` is the money that went out.
 */
export function foundValue(groups: FoundGroup[], on: (key: string) => boolean, rentYears?: number): { paid: number; relief: number } {
  const used = groups.filter((g) => on(g.key));
  const paid = used.reduce((s, g) => s + g.annual, 0);
  const rent = used.filter((g) => g.field === "annualRent").reduce((s, g) => s + g.annual, 0);
  return { paid, relief: paid - rent + rentRelief(rentForOneYear(rent, rentYears)) };
}

/** Set each relief field to the sum of the groups that are switched on. Fields with no group are left alone. */
export function applyFound(details: Details, groups: FoundGroup[], on: (key: string) => boolean): Details {
  const next = { ...details };
  const touched = new Set(groups.map((g) => g.field));
  for (const field of touched) next[field] = groups.filter((g) => g.field === field && on(g.key)).reduce((s, g) => s + g.annual, 0);
  return next;
}

/**
 * When "Project to a full year" switches on or off, update each auto-filled relief field
 * to match the new projection without overwriting fields the user edited by hand.
 */
export function syncFoundOnProjection(details: Details, prevFound: FoundGroup[], nextFound: FoundGroup[], off: string[]): Details {
  const on = (k: string) => !off.includes(k);
  const prevAuto = applyFound(details, prevFound, on);
  const nextAuto = applyFound(details, nextFound, on);
  const next = { ...details };
  const touched = new Set([...prevFound, ...nextFound].map((g) => g.field));
  for (const field of touched) {
    if (details[field] === prevAuto[field]) next[field] = nextAuto[field];
  }
  return next;
}
