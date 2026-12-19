import type { Category, ClassifiedTxn, Reason, Txn } from "./types";

interface Rule {
  reason: Reason;
  category: Category;
  test: RegExp;
  not?: RegExp;
  explanation: string;
}

const BUSINESS = /\b(LTD|LIMITED|ENTERPRISES?|VENTURES|TECHNOLOGIES|TECH|AGENCY|GLOBAL|INC|PLC|STUDIOS?|MEDIA|CONCEPTS|SERVICES|PRODUCTIONS?|SOLUTIONS|HOLDINGS|INTL|INTERNATIONAL|NIG\b|NIGERIA LTD)\b/;
// Explicit personal/family cues that should not be hijacked by "POS TRANSFER FROM MUMMY" or "PAYMENT FOR SCHOOL FEES".
const PERSONAL_FAMILY = /\b(UPKEEP|POCKET MONEY|FEEDING|SCHOOL FEES|FOR FOOD|TRANSPORT FARE|T-?FARE|MUM|MUMMY|MOMMY|MAMA|DADDY|DAD|PAPA|BROTHER|SISTER|AUNTY|UNCLE|FAMILY|BOYFRIEND|GIRLFRIEND|BAE|HUBBY|HUSBAND|WIFEY?|FIANC[EÉ]E?)\b/;
// Any family or relationship word, short forms included ("BRO", "SIS"), for rules that must give way to it.
const FAMILY_ANY = /\b(UPKEEP|POCKET MONEY|FEEDING|SCHOOL FEES|MUM|MUMMY|MOMMY|MAMA|DADDY|DAD|PAPA|BROTHER|SISTER|BRO|SIS|AUNTY|AUNT|UNCLE|COUSIN|FAMILY|BOYFRIEND|GIRLFRIEND|BAE|HUBBY|HUSBAND|WIFEY?|FIANC[EÉ]E?|GRANDMA|GRANDPA)\b/;
// Banks and wallets someone can move their own money from ("FROM MY GTBANK", "FROM MY OWN PALMPAY").
const OWN_BANKS =
  "OPAY|KUDA|GT ?BANK|GTB|GTCO|GUARANTY|ACCESS|ZENITH|MONIEPOINT|PALMPAY|UBA|FIRST ?BANK|FBN|WEMA|ALAT|FCMB|STERLING|FIDELITY|STANBIC|UNION|ECOBANK|POLARIS|KEYSTONE|JAIZ|PROVIDUS|CARBON|VFD|PAGA|FAIRMONEY|RENMONEY|GREY|PAYONEER|CHIPPER|LEMFI|WISE|DOM(?:ICILIARY)?|SAVINGS|WALLET|ACCOUNT|ACCT";
// Words that say the money paid for work or goods. With a family word beside them
// ("UPKEEP FROM MY CLIENT", "TRF FROM MUMMY FOR LOGO DESIGN JOB") the line goes to the user:
// family can pay you for a job, and calling a client's payment "upkeep" doesn't change it.
const WORK_CUE =
  /\b(CLIENTS?|CUSTOMERS?|INVOICE|INV|JOB|GIG|WORK DONE|SERVICES? RENDERED|LOGO|DESIGNS?|FLYERS?|WEB ?SITE|BRANDING|THUMBNAILS?|PHOTO ?SHOOT|SHOOT|VIDEO|EDIT(?:ING)?|CONSULT\w*|COMMISSION|MILESTONE|RETAINER|PROJECT|ORDERS?|SALES?|SOLD|GOODS|MAKEUP|CATERING|DELIVERY)\b/;
const WORK_SUPPORT = /\b(IT|TECH(?:NICAL)?|CUSTOMER|CLIENT|WEB(?:SITE)?|APP|SERVER|CLOUD|SYSTEM|ADMIN|OPS|MARKETING|CREATIVE|DEV(?:ELOPMENT)?|SOFTWARE|PRODUCT|HELPDESK)\s+SUPPORT\b/;

// Order matters: the first match wins.
const RULES: Rule[] = [
  {
    reason: "refund_reversal",
    category: "not_income",
    test: /\b(REVERSAL|RVSL|REVERSED|REFUND|RETURNED|CHARGE ?BACK|CONTRA ENTRY|FAILED (TRF|TRANSFER|TXN))\b/,
    explanation: "A refund or reversal gives back your own money. It isn't new income.",
  },
  {
    reason: "loan",
    category: "not_income",
    test: /\b(LOAN|DISBURSE(MENT|D)?|PALMCREDIT|BRANCH INTL|QUICKCHECK|EASYBUY)\b/,
    explanation: "Borrowed money has to be paid back, so it isn't income.",
  },
  {
    // Carbon, FairMoney and Renmoney are lenders and banks: a transfer through them is not a loan.
    reason: "loan",
    category: "not_income",
    test: /\b(CARBON|FAIRMONEY|RENMONEY)\b/,
    not: /\b(TRANSFER|TRF|TRSF|NIP|FROM|PAYMENT|INVOICE)\b/,
    explanation: "Borrowed money has to be paid back, so it isn't income.",
  },
  {
    reason: "ajo_payout",
    category: "not_income",
    test: /\b(AJO|ESUSU|ADASHE|THRIFT|COOPERATIVE|COOP|CONTRIBUTION PAYOUT)\b/,
    // "COOP SALARY": a cooperative paying its staff is salary, not an ajo payout.
    not: /\b(SALARY|PAYROLL|WAGES?)\b/,
    explanation: "An ajo payout returns what you contributed. It isn't income.",
  },
  {
    // Selling crypto pays out the whole sale, but only the gain over what you paid is income.
    reason: "crypto_sale",
    category: "unsure",
    test: /\b(BINANCE|USDT|USDC|BUSD|BTC|BITCOIN|ETHEREUM|BYBIT|KUCOIN|OKX|BITGET|ROQQU|QUIDAX|LUNO|BUSHA|YELLOW ?CARD|BREET|REMITANO|NOONES|PAXFUL|CRYPTO)\b/,
    explanation: "Looks like a crypto sale. Tax is on your gain, not the whole sale: mark it income, then add what you paid for the crypto on the next screen.",
  },
  {
    reason: "self_transfer",
    category: "not_income",
    test: new RegExp(String.raw`\b(OWN ACC(OUN)?T|SELF( ?TRANSFER)?|SAVINGS? (WITHDRAWAL|TRF|TRANSFER)|PIGGYVEST|SAFELOCK|FLEX (NAIRA|DOLLAR)|COWRYWISE|OWEALTH|SAFEBOX|KUDA SAVE|TARGET SAVINGS|SPEND ?(?:AND|&) ?SAVE|FIXED DEPOSIT|WALLET TO BANK|INTERNAL (TRF|TRANSFER)|MOVE(D)? FROM MY|FROM MY OWN|FROM MY (?:OTHER )?(?:${OWN_BANKS}))\b`),
    explanation: "Money moved between your own accounts or savings apps is counted once, when it was first earned.",
  },
  {
    reason: "platform_payout",
    category: "income",
    // "GREY" after a first name ("NIP FROM JOHN GREY") is a surname, not the Grey app.
    test: /\b(PAYONEER|UPWORK|FIVERR|DEEL|REMOTE\.?COM|(?<!FROM [A-Z]+ )GREY|GEEGPAY|RAENEST|CLEVA|ELEVATE ?PAY|NATIVE ?TEAMS|GUSTO|RIPPLING|STRIPE|PAYPAL|TOPTAL|CONTRA|OYSTER|RIVERMATE)\b/,
    // "LEMFI TRANSFER FROM AUNTY": a family word means the app only carried a personal transfer.
    not: FAMILY_ANY,
    explanation: "A payout from a work platform is money you earned.",
  },
  {
    reason: "salary",
    category: "income",
    test: /\b(SALARY|SAL\b|PAYROLL|WAGES?|STIPEND|ALLOWANCE|BONUS|13TH MONTH)\b/,
    explanation: "Salary or allowance from work is employment income.",
  },
  {
    reason: "creator_payout",
    category: "income",
    test: /\b(BRAND DEAL|CAMPAIGN|SPONSORED|SPONSORSHIP|INFLUENC|TIKTOK|YOUTUBE|ADSENSE|SELAR|GUMROAD|SUBSTACK|PATREON|LEMON ?SQUEEZY|(?:CHOWDECK|BOLT|UBER|GLOVO|INDRIVE)\s*(?:BV|NIGERIA|OPERATIONS|DRIVER|RIDER|PAYOUT|EARNINGS|WEEKLY))\b/,
    explanation: "Payouts from creator platforms or gigs are earnings.",
  },
  {
    reason: "sales",
    category: "income",
    test: /\b(POS|SETTLEMENT|PAYSTACK|FLUTTERWAVE|MONIEPOINT POS|TERMINAL|MERCHANT|SALES?)\b/,
    // "POS TRANSFER FROM MUMMY UPKEEP" or "POS AGENT DEPOSIT FROM DAD" is a personal transfer via a POS agent, not merchant sales.
    not: PERSONAL_FAMILY,
    explanation: "Money from sales or POS takings is turnover. Tax is on profit, so add what you paid suppliers as business costs.",
  },
  {
    reason: "client_payment",
    category: "income",
    test: /\b(INVOICE|INV\b|INV-|PAYMENT FOR|PYMT|PMT FOR|BEING PAYMENT|FEES? FOR|MILESTONE|RETAINER|PROJECT|DESIGNS?|DEV(ELOPMENT)?|CONSULT(ING|ANCY)?|COMMISSION|DEPOSIT FOR|WEB ?SITE|BRANDING|THUMBNAILS?|FLYERS?|GRAPHICS?|PHOTO ?SHOOT|SHOOT|VIDEO ?(?:EDIT(?:ING)?|SHOOT|PRODUCTION)|EDITING|COPY ?WRITING|VOICE ?OVER|TRANSLATION|TRANSCRIPTION|UI ?\/? ?UX|ANIMATION|PITCH ?DECK|SOCIAL MEDIA|SERVICES? RENDERED|WORK DONE|OWO ISE|EGO ORU|KUDIN AIKI|TUTORING|LESSONS?|(?:IT|TECH(?:NICAL)?|CUSTOMER|CLIENT|WEB(?:SITE)?|APP|SERVER|CLOUD|SYSTEM|ADMIN|OPS|MARKETING|CREATIVE|SOFTWARE|PRODUCT|HELPDESK)\s+SUPPORT)\b/,
    // "PAYMENT FOR SCHOOL FEES" or "FEES FOR HOSPITAL" from family is support, unless from a registered business.
    not: PERSONAL_FAMILY,
    explanation: "Narration says this paid for work, so it counts as income.",
  },
  {
    reason: "family_support",
    category: "not_income",
    test: /\b(UPKEEP|POCKET MONEY|FEEDING|MUM|MUMMY|MOMMY|MAMA|DADDY|DAD|PAPA|BROTHER|SISTER|BRO|SIS|AUNTY|AUNT|UNCLE|COUSIN|BOYFRIEND|GIRLFRIEND|BAE|HUBBY|HUSBAND|WIFEY?|FIANC[EÉ]E?|GRANDMA|GRANDPA|BIRTHDAY|HBD|WEDDING|SCHOOL FEES|HOSPITAL|FAMILY|FOR FOOD|TRANSPORT FARE|T-?FARE)\b/,
    not: WORK_SUPPORT,
    explanation: "Family support or a personal gift is generally not income: tax is on what you earn, not on money moving.",
  },
  {
    // "gift" or "support" from someone we can't place: a client can write "gift" too, so the user decides.
    reason: "unknown",
    category: "unsure",
    test: /\b(GIFT|GIFTS|SUPPORT|ASSIST|HELP)\b/,
    not: WORK_SUPPORT,
    explanation: "Says \"gift\" or \"support\". A real gift from family or friends isn't income, but a \"gift\" from a client or fan for your work is. Who sent it?",
  },
  {
    // LemFi, Wise and Chipper carry both pay from clients abroad and money from family.
    reason: "unknown",
    category: "unsure",
    test: /\b(LEMFI|WISE|CHIPPER)\b/,
    explanation: "Came through a money-transfer app. That can be pay from a client abroad or money from family. Which was it?",
  },
];

// Words in common Nigerian narrations that are not names: banks, wallets, platforms,
// transfer jargon, months, and every word the rules above look for. Used to keep
// these when people's names are masked before a narration goes to the AI.
const COMMON = `
FROM TO BY FOR OF THE AND MY YOUR OUR AT ON IN WITH BEING PAYMENT PAYMENTS PAY PAID TRANSFER TRF TRSF NIP MOB WEB USSD CR DR CREDIT DEBIT
REF NARRATION INWARD OUTWARD INSTANT INTERBANK ACCOUNT ACCT BAL BALANCE AMOUNT AMT DESC VIA FEE FEES CHARGE CHARGES VAT LEVY STAMP DUTY EMT
GTB GTBANK GTCO GUARANTY ZENITH ACCESS UBA FIRST FIRSTBANK FBN BANK WEMA ALAT FCMB STERLING FIDELITY STANBIC IBTC UNION ECOBANK POLARIS
KEYSTONE JAIZ PROVIDUS GLOBUS TITAN SUNTRUST HERITAGE UNITY OPAY KUDA MONIEPOINT PALMPAY CARBON VFD RUBIES MINT SPARKLE PAGA CHIPPER
GREY PAYONEER UPWORK FIVERR DEEL WISE PAYPAL STRIPE RAENEST GEEGPAY CLEVA LEMFI EVA ELEVATE NATIVE TEAMS
THANKS THANK YOU BALANCE WORK JOB GIG ORDER ORDERS SALES SOLD GOODS ITEMS BAGS BAG CRATES CARTON CARTONS YARDS RICE EGGS LOGO FLYER WEBSITE
APP FIX BUG SHOOT PHOTO VIDEO EDIT HAIR CAKE TUTOR LESSON CLASS MAKEUP BACKEND FRONTEND DESIGN DESIGNS DEVELOPMENT CONSULTING MENU CANTEEN
PITCH DECK DECKS DELIVERY DELIVERED PRINTING ASSIGNMENT GROUP OUR XMAS CHRISTMAS SALAH EID EASTER BIRTHDAY HBD CONGRATS BABY SORRY BORROW
BORROWED PAYBACK OWE OWED WHAT BACK RETURN RETURNING MONEY CASH DEPOSIT WITHDRAWAL WITHDRAW SAVINGS SAVE OWN SELF TRANSFER WALLET TOP UP TOPUP
JAN JANUARY FEB FEBRUARY MAR MARCH APR APRIL MAY JUN JUNE JUL JULY AUG AUGUST SEP SEPT SEPTEMBER OCT OCTOBER NOV NOVEMBER DEC DECEMBER
MONTH MONTHLY WEEK WEEKLY YEAR ANNUAL QUARTER INV INVOICE RECEIPT PART FULL HALF FINAL FIRST SECOND THIRD MORE EXTRA SUPPORT HELP ASSIST
`;

export const KNOWN_WORDS: ReadonlySet<string> = new Set([
  ...COMMON.split(/\s+/).filter(Boolean),
  ...[BUSINESS, ...RULES_SOURCE()].flatMap((re) => re.source.match(/[A-Z]{2,}/g) ?? []),
]);

function RULES_SOURCE(): RegExp[] {
  return RULES.map((r) => r.test);
}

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
    if (r.test.test(n) && !(r.not && r.not.test(n))) {
      if (r.reason === "family_support" && WORK_CUE.test(n)) {
        return {
          ...t,
          category: "unsure",
          reason: "unknown",
          confidence: 0.4,
          source: "rule",
          explanation: "Mentions family and work together. Family can pay you for a job too, and calling pay \"upkeep\" doesn't change what it is. Which was it?",
        };
      }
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

const words = (s: string) => s.toUpperCase().replace(/[^A-Z]+/g, " ").trim().split(" ").filter((w) => w.length >= 2);

/**
 * A credit sent from the account holder's own name ("TOLU ADEYEMI — From GTBank" on Tolu's
 * statement) is their own money moving. Lines the rules already call income for a clear
 * reason, and your own answers, are left alone.
 */
export function applyOwnerNames(txns: ClassifiedTxn[], owners: string[]): ClassifiedTxn[] {
  const names = owners.map(words).filter((w) => w.length >= 2);
  if (!names.length) return txns;
  return txns.map((t) => {
    if (t.source === "user" || (t.category === "income" && t.reason !== "platform_payout") || t.reason === "self_transfer") return t;
    const have = new Set(words(t.narration));
    const name = names.find((n) => n.every((w) => have.has(w)));
    if (!name) return t;
    return {
      ...t,
      category: "not_income",
      reason: "self_transfer",
      confidence: 0.85,
      source: "rule",
      explanation: `Sent from ${name.join(" ")}, the name on this statement, so it's your own money moving between accounts.`,
    };
  });
}

const MONTH_WORDS = /\b(JAN(UARY)?|FEB(RUARY)?|MAR(CH)?|APR(IL)?|MAY|JUNE?|JULY?|AUG(UST)?|SEPT?(EMBER)?|OCT(OBER)?|NOV(EMBER)?|DEC(EMBER)?)\b/g;

const keyCache = new Map<string, string>();

/** Lines that repeat every month ("PAYONEER PAYOUT 0123…", "INV-102", "SALARY MARCH") share one key. */
export function similarKey(narration: string): string {
  // Asked for every line on every tap; remember the answer so a big statement stays quick.
  const hit = keyCache.get(narration);
  if (hit !== undefined) return hit;
  if (keyCache.size > 50_000) keyCache.clear();
  const key = computeSimilarKey(narration);
  keyCache.set(narration, key);
  return key;
}

function computeSimilarKey(narration: string): string {
  return narration
    .toUpperCase()
    .replace(/\d+/g, "#")
    .replace(/[^A-Z#]+/g, " ")
    .replace(MONTH_WORDS, " ")
    .replace(/(#\s*)+/g, "# ")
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
    const list = map.get(k);
    if (list) list.push(t);
    else map.set(k, [t]);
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

/** Who decided each inflow: the rules, the AI, or the user. Lines still waiting for an answer count as "open". */
export function sortedBy(txns: ClassifiedTxn[]): { rule: number; ai: number; user: number; open: number } {
  const out = { rule: 0, ai: 0, user: 0, open: 0 };
  for (const t of txns) {
    if (t.source === "user") out.user++;
    else if (t.category === "unsure") out.open++;
    else if (t.source === "ai") out.ai++;
    else out.rule++;
  }
  return out;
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
  sales: "Sales / POS takings",
  crypto_sale: "Crypto sale",
  unknown: "Not sure yet",
};
