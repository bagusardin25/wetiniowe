import type { Category, ClassifiedTxn, Reason, Txn } from "./types";

interface Rule {
  reason: Reason;
  category: Category;
  test: RegExp;
  explanation: string;
}

const BUSINESS = /\b(LTD|LIMITED|ENTERPRISES?|VENTURES|TECHNOLOGIES|TECH|AGENCY|GLOBAL|INC|PLC|STUDIOS?|MEDIA|CONCEPTS|SERVICES|NIG\b|NIGERIA LTD)\b/;

// Order matters: the first match wins.
const RULES: Rule[] = [
  {
    reason: "refund_reversal",
    category: "not_income",
    test: /\b(REVERSAL|RVSL|REVERSED|REFUND|RETURNED|CHARGE ?BACK|FAILED (TRF|TRANSFER|TXN))\b/,
    explanation: "A refund or reversal gives back your own money. It isn't new income.",
  },
  {
    reason: "loan",
    category: "not_income",
    test: /\b(LOAN|DISBURSE(MENT|D)?|CARBON|FAIRMONEY|PALMCREDIT|RENMONEY|BRANCH INTL|QUICKCHECK|EASYBUY)\b/,
    explanation: "Borrowed money has to be paid back, so it isn't income.",
  },
  {
    reason: "ajo_payout",
    category: "not_income",
    test: /\b(AJO|ESUSU|ADASHE|THRIFT|COOPERATIVE|COOP|CONTRIBUTION PAYOUT)\b/,
    explanation: "An ajo payout returns what you contributed. It isn't income.",
  },
  {
    reason: "self_transfer",
    category: "not_income",
    test: /\b(OWN ACC(OUN)?T|SELF( ?TRANSFER)?|SAVINGS? (WITHDRAWAL|TRF|TRANSFER)|PIGGYVEST|SAFELOCK|FLEX (NAIRA|DOLLAR)|COWRYWISE|OWEALTH|SAFEBOX|KUDA SAVE|TARGET SAVINGS|SPEND ?(?:AND|&) ?SAVE|FIXED DEPOSIT|WALLET TO BANK|INTERNAL (TRF|TRANSFER)|MOVE(D)? FROM MY|FROM MY (OPAY|KUDA|GTB|ACCESS|ZENITH|MONIEPOINT|PALMPAY|UBA|FIRST ?BANK))\b/,
    explanation: "Money moved between your own accounts or savings apps is counted once, when it was first earned.",
  },
  {
    reason: "platform_payout",
    category: "income",
    test: /\b(PAYONEER|UPWORK|FIVERR|DEEL|REMOTE\.?COM|GREY|GEEGPAY|RAENEST|CLEVA|ELEVATE ?PAY|NATIVE ?TEAMS|GUSTO|RIPPLING|CHIPPER|WISE|STRIPE|PAYPAL|TOPTAL|CONTRA|OYSTER|RIVERMATE|LEMFI)\b/,
    explanation: "A payout from a work platform is money you earned.",
  },
  {
    reason: "salary",
    category: "income",
    test: /\b(SALARY|SAL\b|PAYROLL|WAGES?|STIPEND|ALLOWANCE)\b/,
    explanation: "Salary or allowance from work is employment income.",
  },
  {
    reason: "creator_payout",
    category: "income",
    test: /\b(BRAND DEAL|CAMPAIGN|SPONSORED|SPONSORSHIP|INFLUENC|TIKTOK|YOUTUBE|ADSENSE|SELAR|GUMROAD|SUBSTACK|PATREON|LEMON ?SQUEEZY|(?:CHOWDECK|BOLT|UBER|GLOVO|INDRIVE)\s*(?:BV|NIGERIA|OPERATIONS|DRIVER|RIDER|PAYOUT|EARNINGS|WEEKLY)|PAYSTACK|FLUTTERWAVE|SETTLEMENT|MONIEPOINT POS)\b/,
    explanation: "Payouts from creator platforms, gigs or card settlements are earnings.",
  },
  {
    reason: "client_payment",
    category: "income",
    test: /\b(INVOICE|INV\b|INV-|PAYMENT FOR|PYMT|PMT FOR|BEING PAYMENT|FEES? FOR|MILESTONE|RETAINER|PROJECT|DESIGN|DEV(ELOPMENT)?|CONSULT(ING|ANCY)?|COMMISSION|DEPOSIT FOR)\b/,
    explanation: "Narration says this paid for work, so it counts as income.",
  },
  {
    reason: "family_support",
    category: "not_income",
    test: /\b(UPKEEP|POCKET MONEY|FEEDING|MUM|MUMMY|MOMMY|MAMA|DADDY|DAD|PAPA|BROTHER|SISTER|BRO|SIS|AUNTY|UNCLE|BIRTHDAY|HBD|WEDDING|SCHOOL FEES|HOSPITAL|FAMILY|FOR FOOD|TRANSPORT FARE|T-?FARE|GIFT|SUPPORT)\b/,
    explanation: "Family support or a personal gift is generally not income: tax is on what you earn, not on money moving.",
  },
];

/** Label one inflow with the rules. Unmatched lines become "unsure". */
export function classifyByRules(t: Txn): ClassifiedTxn {
  const n = ` ${t.narration.toUpperCase()} `;

  // "Gift" is also a common Nigerian first name: "TRF FROM GIFT OKORO", "NIP/GTB/GIFT ADAMS".
  if (/(?:FROM |\/)GIFT [A-Z]{3,}(?:\s*$|\s*\/)/.test(n.trim()) && !/GIFT FROM/.test(n)) {
    return {
      ...t,
      category: "unsure",
      reason: "unknown",
      confidence: 0.3,
      source: "rule",
      explanation: "\"Gift\" here looks like the sender's name, not a present. Was this for work, or personal?",
    };
  }

  // "Gift" written on a payment from a business is still a business payment.
  if (/\bGIFT\b/.test(n) && BUSINESS.test(n)) {
    return {
      ...t,
      category: "unsure",
      reason: "gift_label_on_business",
      confidence: 0.5,
      source: "rule",
      explanation: "Says \"gift\" but comes from a business. Writing \"gift\" doesn't change what a payment is for. Did they pay you for work?",
    };
  }

  for (const r of RULES) {
    if (r.test.test(n)) {
      return { ...t, category: r.category, reason: r.reason, confidence: 0.9, source: "rule", explanation: r.explanation };
    }
  }

  if (BUSINESS.test(n)) {
    return {
      ...t,
      category: "income",
      reason: "client_payment",
      confidence: 0.7,
      source: "rule",
      explanation: "Money from a registered business is usually payment for work or goods.",
    };
  }

  return {
    ...t,
    category: "unsure",
    reason: "unknown",
    confidence: 0.3,
    source: "rule",
    explanation: "We can't tell from the narration alone. Was this for work, or personal?",
  };
}

export function classifyAll(txns: Txn[]): ClassifiedTxn[] {
  return txns.map(classifyByRules);
}

/** Lines that repeat every month ("PAYONEER PAYOUT 0123…", "INV-102") share one key. */
export function similarKey(narration: string): string {
  return narration
    .toUpperCase()
    .replace(/\d+/g, "#")
    .replace(/[^A-Z#]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Human label for a group: the key without reference numbers. */
export function groupLabel(narration: string): string {
  return similarKey(narration).replace(/\s*#\s*/g, " ").replace(/\s+/g, " ").trim() || narration;
}

export interface SenderGroup {
  key: string;
  label: string;
  lines: ClassifiedTxn[];
  total: number;
  category: Category | "mixed";
}

export function groupBySender(txns: ClassifiedTxn[]): SenderGroup[] {
  const map = new Map<string, ClassifiedTxn[]>();
  for (const t of txns) {
    const k = similarKey(t.narration);
    map.set(k, [...(map.get(k) ?? []), t]);
  }
  return [...map.entries()]
    .map(([key, lines]) => {
      const cats = new Set(lines.map((l) => l.category));
      return {
        key,
        label: groupLabel(lines[0].narration),
        lines,
        total: lines.reduce((s, l) => s + l.amount, 0),
        category: cats.size === 1 ? lines[0].category : ("mixed" as const),
      };
    })
    .sort((a, b) => Number(b.category === "unsure") - Number(a.category === "unsure") || b.total - a.total);
}

export interface Totals {
  inflow: number;
  income: number;
  notIncome: number;
  unsure: number;
  counts: Record<Category, number>;
}

export function totalsOf(txns: ClassifiedTxn[]): Totals {
  const t: Totals = { inflow: 0, income: 0, notIncome: 0, unsure: 0, counts: { income: 0, not_income: 0, unsure: 0 } };
  for (const x of txns) {
    t.inflow += x.amount;
    t.counts[x.category]++;
    if (x.category === "income") t.income += x.amount;
    else if (x.category === "not_income") t.notIncome += x.amount;
    else t.unsure += x.amount;
  }
  return t;
}

export const REASON_LABEL: Record<Reason, string> = {
  platform_payout: "Work platform payout",
  salary: "Salary",
  client_payment: "Client payment",
  creator_payout: "Creator or gig payout",
  family_support: "Family support / gift",
  self_transfer: "Your own money moved",
  refund_reversal: "Refund or reversal",
  loan: "Loan",
  ajo_payout: "Ajo / thrift payout",
  gift_label_on_business: "\"Gift\" from a business",
  unknown: "Not sure yet",
};
