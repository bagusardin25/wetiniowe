// SAMPLE DATA — fictional people and made-up transactions, for the demo only.
// Generated deterministically so every judge sees the same numbers.

import type { Details, StateCode, Txn } from "./types";

export interface Persona {
  id: "tolu" | "chidi" | "amaka";
  name: string;
  role: string;
  city: string;
  state: StateCode;
  blurb: string;
  details: Partial<Details>;
  txns: Txn[];
  /** Money out: rent, pension and work costs the reliefs screen picks up, plus everyday spending it ignores. */
  outflows: Txn[];
}

// Small seeded PRNG (mulberry32) so amounts vary but never change between loads.
function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (m: number, d: number) => `2026-${pad(m)}-${pad(Math.min(d, 28))}`;
const round = (n: number, to = 500) => Math.round(n / to) * to;

type Line = [month: number, day: number, narration: string, amount: number];

/** One payment on the same day of every month so far. */
function everyMonth(day: number, narration: string, amount: number): Line[] {
  return Array.from({ length: MONTHS_SO_FAR }, (_, i) => [i + 1, i + 1 === 12 ? Math.min(day, LAST_DAY_DEC) : day, narration, amount] as Line);
}

function build(prefix: string, lines: Line[]): Txn[] {
  return lines
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])
    .map(([m, d, narration, amount], i) => ({ id: `${prefix}${i + 1}`, date: iso(m, d), narration, amount }));
}

// Statements run 1 Jan – 12 Dec 2026 (the year is not over yet).
const MONTHS_SO_FAR = 12;
const LAST_DAY_DEC = 12;

function tolu(): Persona {
  const r = rng(7);
  const lines: Line[] = [];
  for (let m = 1; m <= MONTHS_SO_FAR; m++) {
    const cap = m === 12 ? LAST_DAY_DEC : 28;
    lines.push([m, Math.min(4, cap), "PAYONEER/UPWORK PAYOUT TO GTB 0123456789", round(620_000 + r() * 380_000)]);
    if (m % 2 === 0) lines.push([m, Math.min(17, cap), `TRF FROM KWARA HUB LTD PAYMENT FOR BRAND DESIGN INV-${100 + m}`, round(180_000 + r() * 120_000)]);
    lines.push([m, Math.min(9, cap), "TRF FROM ADEBAYO FOLAKE UPKEEP", round(20_000 + r() * 20_000, 1000)]);
    if (m % 3 === 1) lines.push([m, Math.min(22, cap), "PIGGYVEST WITHDRAWAL TO GTB", round(150_000 + r() * 100_000)]);
    lines.push([m, Math.min(12, cap), "TRF FROM MY KUDA TO GTB", round(150_000 + r() * 200_000, 1000)]);
    if (m === 6) lines.push([m, 20, "AJO CONTRIBUTION PAYOUT - IYA SADE GROUP", 300_000]);
    if (m === 3) lines.push([m, 11, "REVERSAL OF FAILED TRF 8812211", 45_000]);
    if (m === 8) lines.push([m, 14, "TRF FROM IBRAHIM MUSA", 60_000]);
    if (m === 10) lines.push([m, 3, "TRF FROM OKONKWO EMEKA", 150_000]);
    if (m === 5) lines.push([m, 26, "HBD FROM SISTER DAMI", 25_000]);
    if (m === 8) lines.push([m, 27, "NIP/ZENITH/BELLO AISHA/LOGO WORK", 85_000]);
    if (m === 11) lines.push([m, 12, "TRF/OLA/THANKS FOR THE FLYER", 40_000]);
  }
  return {
    id: "tolu",
    name: "Tolu",
    role: "Product designer, paid via Upwork",
    city: "Ilorin",
    state: "KW",
    blurb: "Upwork payouts, a local client, upkeep from Mummy, PiggyVest withdrawals",
    // Rent ₦650k and work costs ₦360k come from the money out below.
    details: { state: "KW" },
    txns: build("t", lines),
    outflows: build("td", [
      [2, 2, "TRANSFER TO ADEWALE PROPERTIES - RENT 2026", 650_000],
      ...everyMonth(8, "SPECTRANET 4G LTE INTERNET SUBSCRIPTION", 15_000),
      ...everyMonth(10, "WEB PURCHASE - FIGMA.COM USD SUBSCRIPTION", 15_000),
      ...everyMonth(18, "POS PURCHASE @ SHOPRITE ILORIN", 18_250),
      ...everyMonth(6, "AIRTIME/MTN/VTU", 2_000),
      [7, 30, "TRANSFER TO TOLU ADEYEMI KUDA", 400_000],
    ]),
  };
}

function chidi(): Persona {
  const r = rng(11);
  const lines: Line[] = [];
  for (let m = 1; m <= MONTHS_SO_FAR; m++) {
    const cap = m === 12 ? LAST_DAY_DEC : 28;
    lines.push([m, Math.min(1, cap), "GREY USD CONVERSION - SALARY ACME REMOTE", round(1_850_000 + r() * 150_000, 1000)]);
    lines.push([m, Math.min(6, cap), "TRF FROM MY OPAY TO GTB", round(200_000 + r() * 250_000, 1000)]);
    if (m % 4 === 2) lines.push([m, Math.min(15, cap), "TRF FROM NWOSU KELECHI", round(50_000 + r() * 100_000, 1000)]);
    if (m === 4) lines.push([m, 9, "FAIRMONEY LOAN DISBURSEMENT", 400_000]);
    if (m === 7) lines.push([m, 21, "CONSULTING FEE - LAGOS FINTECH LIMITED", 750_000]);
    if (m === 9) lines.push([m, 2, "REFUND JUMIA ORDER 77231", 38_500]);
    if (m === 11) lines.push([m, 18, "TRF FROM DADDY SCHOOL FEES SUPPORT", 250_000]);
    if (m === 5) lines.push([m, 13, "NIP/ACCESS/TUNDE BAKARE/BACKEND FIX", 120_000]);
    if (m === 12) lines.push([m, 8, "TRF/EMEKA/PAYBACK WHAT I OWE YOU", 70_000]);
  }
  return {
    id: "chidi",
    name: "Chidi",
    role: "Backend developer, remote salary in dollars",
    city: "Lagos",
    state: "LA",
    blurb: "Dollar salary via Grey, money moved from OPay, a loan, one consulting gig",
    // Rent ₦3.5m comes from the money out below.
    details: { state: "LA", pensionAnnual: 0 },
    txns: build("c", lines),
    outflows: build("cd", [
      [1, 15, "TRANSFER TO LEKKI GARDENS ESTATE - RENT", 3_500_000],
      ...everyMonth(1, "CARD PAYMENT - NETFLIX.COM", 7_000),
      ...everyMonth(11, "ELECTRICITY - IKEDC PREPAID", 30_000),
      [6, 10, "TRANSFER TO MAMA CHIDI UPKEEP", 100_000],
    ]),
  };
}

function amaka(): Persona {
  const r = rng(23);
  const lines: Line[] = [];
  for (let m = 1; m <= MONTHS_SO_FAR; m++) {
    const cap = m === 12 ? LAST_DAY_DEC : 28;
    if (m % 2 === 1) lines.push([m, Math.min(12, cap), "BRAND DEAL - GLOWUP AGENCY LTD CAMPAIGN", round(400_000 + r() * 400_000, 1000)]);
    lines.push([m, Math.min(25, cap), "SELAR PAYOUT EBOOK SALES", round(60_000 + r() * 90_000, 500)]);
    lines.push([m, Math.min(7, cap), `TRF FROM ${["UNCLE BEN", "AUNTY NGOZI", "MAMA", "BRO TOBI"][m % 4]} GIFT`, round(15_000 + r() * 35_000, 1000)]);
    if (m % 3 === 0) lines.push([m, Math.min(19, cap), "TRF FROM ADA OBI", round(20_000 + r() * 40_000, 1000)]);
    if (m === 4) lines.push([m, 28, "GIFT FROM BEAUTYHAUS VENTURES", 350_000]);
    if (m === 10) lines.push([m, 5, "ESUSU PAYOUT OCT", 240_000]);
    if (m === 12) lines.push([m, 2, "TIKTOK CREATOR REWARDS", 95_000]);
    if (m === 12) lines.push([m, 10, "MOB/UNCLE MIKE/XMAS", 50_000]);
    if (m === 6) lines.push([m, 16, "NIP/GTB/FUNKE/MAKEUP SHOOT", 65_000]);
  }
  return {
    id: "amaka",
    name: "Amaka",
    role: "Content creator with brand deals",
    city: "Abuja",
    state: "FC",
    blurb: "Brand deals, Selar sales, lots of family gifts, one \"gift\" from a brand",
    // Rent ₦2.4m (paid twice) and work costs ₦600k come from the money out below.
    details: { state: "FC" },
    txns: build("m", lines),
    outflows: build("md", [
      [6, 1, "TRANSFER TO JABI LAKE APARTMENTS RENT", 1_200_000],
      [12, 1, "TRANSFER TO JABI LAKE APARTMENTS RENT", 1_200_000],
      ...everyMonth(3, "CANVA PRO SUBSCRIPTION", 6_500),
      ...everyMonth(11, "MTN DATA BUNDLE", 25_000),
      ...everyMonth(14, "CAPCUT PRO MONTHLY", 12_500),
      [1, 20, "POS/WEB PURCHASE JUMIA NG RING LIGHT", 72_000],
      ...everyMonth(21, "POS PURCHASE - SPAR WUSE II", 27_650),
    ]),
  };
}

export const PERSONAS: Persona[] = [tolu(), chidi(), amaka()];

export function getPersona(id: string): Persona | undefined {
  return PERSONAS.find((p) => p.id === id);
}

/** Same sample as a CSV file, so judges can also test the upload path. */
export function personaCSV(p: Persona): string {
  const header = "Trans. Date,Value Date,Narration,Debit,Credit,Balance";
  let bal = 150_000;
  const lines = [...p.txns.map((t) => ({ t, out: false })), ...p.outflows.map((t) => ({ t, out: true }))].sort(
    (a, b) => a.t.date.localeCompare(b.t.date) || Number(a.out) - Number(b.out),
  );
  const rows = lines.map(({ t, out }) => {
    bal += out ? -t.amount : t.amount;
    const d = t.date.split("-");
    const date = `${d[2]}/${d[1]}/${d[0]}`;
    const amt = `"${t.amount.toLocaleString("en-NG")}.00"`;
    return `${date},${date},"${t.narration}",${out ? amt : ""},${out ? "" : amt},"${bal.toLocaleString("en-NG")}.00"`;
  });
  return [`SAMPLE STATEMENT - ${p.name.toUpperCase()} (fictional)`, "", header, ...rows].join("\n");
}
