// Find reliefs in the money that went out: rent, pension, NHF, health and life
// insurance, and costs of earning the income. The user confirms every one.

import { similarKey } from "./classify";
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
    test: /\b(OFFICE RENT|SHOP RENT|STUDIO RENT|CO-?WORKING|WORKSPACE|HUB DESK|DESK SPACE)\b/,
  },
  {
    field: "annualRent",
    test: /\b(RENT|LANDLORD|TENANCY|HOUSE RENT)\b/,
    not: /\b(CAR|BUS|CAMERA|EQUIPMENT|GENERATOR|CHAIRS?|CANOPY|TABLES?)\b/,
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
    test: /\b(CANVA|ADOBE|FIGMA|NOTION|GITHUB|VERCEL|AWS|DIGITALOCEAN|NAMECHEAP|GODADDY|HOSTINGER|WHOGOHOST|GOOGLE ?(WORKSPACE|CLOUD)|GSUITE|MICROSOFT ?365|OFFICE ?365|ZOOM|SLACK|CHATGPT|OPENAI|ANTHROPIC|MIDJOURNEY|CAPCUT|FRAMER|WEBFLOW|LINKEDIN PREMIUM|UPWORK CONNECTS|STARLINK|SPECTRANET|IPNX|TIZETI|FIBERONE|SMILE (4G|DATA)|BROADBAND|INTERNET SUB(SCRIPTION)?|MOBILE DATA|DATA BUNDLE|DATA SUB(SCRIPTION)?|MTN DATA|AIRTEL DATA|GLO DATA|9MOBILE DATA|RING ?LIGHT|TRIPOD|MICROPHONE|LAPTOP)\b/,
  },
];

const FIELD_ORDER: ReliefField[] = ["annualRent", "pensionAnnual", "nhfAnnual", "nhisAnnual", "lifeInsuranceAnnual", "businessExpensesAnnual"];

export const RELIEF_FIELD_LABEL: Record<ReliefField, string> = {
  annualRent: "Rent",
  pensionAnnual: "Pension",
  nhfAnnual: "NHF",
  nhisAnnual: "Health insurance (NHIS)",
  lifeInsuranceAnnual: "Life insurance",
  businessExpensesAnnual: "Work costs",
};

export function reliefFieldOf(narration: string): ReliefField | null {
  const n = ` ${narration.toUpperCase().replace(/[._/|-]+/g, " ")} `;
  for (const p of PATTERNS) if (p.test.test(n) && !(p.not && p.not.test(n))) return p.field;
  return null;
}

/** Group the outflows that look like reliefs. Repeat payments in a part-year statement are scaled to 12 months. */
export function detectReliefs(outflows: Txn[], period: StatementPeriod | null): FoundGroup[] {
  const groups = new Map<string, FoundGroup>();
  for (const t of outflows) {
    const field = reliefFieldOf(t.narration);
    if (!field) continue;
    const key = `${field}:${similarKey(t.narration)}`;
    const g = groups.get(key) ?? { key, field, label: t.narration.replace(/\s+/g, " ").trim(), lines: [], total: 0, annual: 0, projected: false };
    g.lines.push(t);
    g.total += t.amount;
    groups.set(key, g);
  }
  const months = period?.months ?? 12;
  return [...groups.values()]
    .map((g) => {
      const repeats = new Set(g.lines.map((l) => l.date.slice(0, 7))).size > 1;
      const projected = repeats && months < 12;
      return { ...g, total: Math.round(g.total), annual: Math.round(projected ? (g.total * 12) / months : g.total), projected };
    })
    .sort((a, b) => FIELD_ORDER.indexOf(a.field) - FIELD_ORDER.indexOf(b.field) || b.annual - a.annual);
}

/** Set each relief field to the sum of the groups that are switched on. Fields with no group are left alone. */
export function applyFound(details: Details, groups: FoundGroup[], on: (key: string) => boolean): Details {
  const next = { ...details };
  const touched = new Set(groups.map((g) => g.field));
  for (const field of touched) next[field] = groups.filter((g) => g.field === field && on(g.key)).reduce((s, g) => s + g.annual, 0);
  return next;
}
