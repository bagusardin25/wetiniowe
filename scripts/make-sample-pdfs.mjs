// Generate the fictional sample statement PDFs in public/samples/.
// Run with: npm run samples:pdf   (pdfkit is a dev dependency)
//
// Each one copies the shape of a real Nigerian statement export: an account block,
// a summary, a multi-page table with the header repeated on every page, a running
// balance, opening/closing balance rows, debits and bank charges between the
// credits, narrations that wrap onto a second line, and page footers. The exact
// column names of each bank are not published, so the layouts follow the common
// patterns (one signed Debit/Credit column on the fintech wallet, separate
// Debits/Credits with Remarks last on the bank e-statement, Posted/Value Date on
// the third). All people, companies, numbers and amounts are made up.

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import PDFDocument from "pdfkit";

const outDir = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "samples");
mkdirSync(outDir, { recursive: true });

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const money = (n) => Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const balanceMoney = (n) => `${n < 0 ? "-" : ""}${money(n)}`;
const signed = (n) => `${n < 0 ? "-" : "+"}${money(n)}`;
const d = (iso, style) => {
  const [y, m, day] = iso.split("-");
  const mon = MONTHS[+m - 1];
  if (style === "dd Mon yyyy") return `${day} ${mon} ${y}`;
  if (style === "dd-MON-yy") return `${day}-${mon.toUpperCase()}-${y.slice(2)}`;
  return `${day}-${mon}-${y}`;
};
// Deterministic pseudo-random digits so the files are the same on every run.
let seed = 20261216;
const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const digits = (n) => Array.from({ length: n }, () => Math.floor(rand() * 10)).join("");
const letters = (n) => Array.from({ length: n }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ"[Math.floor(rand() * 24)]).join("");

/** One debit per month, e.g. SMS alert charges. `pick` varies the narration or amount by month. */
const monthly = (day, pick) =>
  MONTHS.slice(0, 11).map((mon, i) => ({ date: `2026-${String(i + 1).padStart(2, "0")}-${day}`, ...pick(mon, i) }));

/** Spread small, realistic debits and charges between the credits. */
function withDebits(credits, debits) {
  return [...credits.map((c) => ({ ...c })), ...debits.map((x) => ({ ...x, amount: -Math.abs(x.amount) }))].sort(
    (a, b) => a.date.localeCompare(b.date) || b.amount - a.amount,
  );
}

const SAMPLES = [
  {
    file: "sample-opay-style-statement.pdf",
    layout: "portrait",
    brand: "OPay-style",
    title: "Account Statement",
    holder: [
      ["Account Name", "CHIDI OKEKE (FICTIONAL)"],
      ["Account Number", "81*****467"],
      ["Account Type", "Wallet"],
      ["Period", "01 Jan 2026 - 12 Dec 2026"],
    ],
    opening: 84_310.55,
    font: 7,
    columns: [
      { label: ["Trans. Time"], key: "time", x: 30, w: 56 },
      { label: ["Value Date"], key: "value", x: 89, w: 50 },
      { label: ["Description"], key: "desc", x: 142, w: 150 },
      { label: ["Debit/Credit", "(NGN)"], key: "amount", x: 295, w: 70, align: "right" },
      { label: ["Balance After", "(NGN)"], key: "balance", x: 368, w: 70, align: "right" },
      { label: ["Channel"], key: "channel", x: 452, w: 36 },
      { label: ["Transaction", "Reference"], key: "ref", x: 492, w: 73 },
    ],
    cells: (t, bal) => ({
      time: `${d(t.date, "dd Mon yyyy")}\n${t.time}`,
      value: d(t.date, "dd Mon yyyy"),
      desc: t.desc,
      amount: signed(t.amount),
      balance: balanceMoney(bal),
      channel: t.channel ?? (t.amount > 0 ? "Transfer" : "Mobile"),
      ref: t.ref,
    }),
    txns: withDebits(
      [
        { date: "2026-01-02", desc: "Transfer from GREY TECHNOLOGIES | USD conversion - SALARY ACME REMOTE", amount: 1_920_000 },
        { date: "2026-01-06", desc: "TRF FROM MY KUDA TO OPAY", amount: 250_000 },
        { date: "2026-02-10", desc: "OWealth Withdrawal", amount: 150_000, channel: "OWealth" },
        { date: "2026-03-03", desc: "Transfer from GREY TECHNOLOGIES | USD conversion - SALARY ACME REMOTE", amount: 1_920_000 },
        { date: "2026-03-19", desc: "Transfer from ADA OBI", amount: 45_000 },
        { date: "2026-04-09", desc: "FAIRMONEY LOAN DISBURSEMENT", amount: 400_000 },
        { date: "2026-05-13", desc: "NIP/ACCESS/TUNDE BAKARE/BACKEND FIX", amount: 120_000 },
        { date: "2026-06-02", desc: "Transfer from GREY TECHNOLOGIES | USD conversion - SALARY ACME REMOTE", amount: 1_920_000 },
        { date: "2026-06-24", desc: "PAYSTACK SETTLEMENT - CHIDI DEV TOOLS", amount: 86_400 },
        { date: "2026-07-21", desc: "Transfer from LAGOS FINTECH LIMITED | CONSULTING FEE Q3", amount: 750_000 },
        { date: "2026-08-08", desc: "TRF FROM BRO IFEANYI HBD", amount: 25_000 },
        { date: "2026-09-02", desc: "REFUND JUMIA ORDER 77231", amount: 38_500 },
        { date: "2026-09-04", desc: "Transfer from GREY TECHNOLOGIES | USD conversion - SALARY ACME REMOTE", amount: 1_920_000 },
        { date: "2026-10-15", desc: "Transfer from NWOSU KELECHI", amount: 90_000 },
        { date: "2026-10-29", desc: "NIP/GTB/KEMI ADEYEMI/API INTEGRATION BALANCE", amount: 210_000 },
        { date: "2026-11-18", desc: "TRF FROM DADDY SCHOOL FEES SUPPORT", amount: 250_000 },
        { date: "2026-12-08", desc: "TRF/EMEKA/PAYBACK WHAT I OWE YOU", amount: 70_000 },
      ],
      [
        { date: "2026-01-02", desc: "Electronic Money Transfer Levy", amount: 50 },
        { date: "2026-01-03", desc: "Auto-save to OWealth Balance", amount: 300_000, channel: "OWealth" },
        { date: "2026-01-08", desc: "Mobile Data", amount: 10_000 },
        { date: "2026-01-15", desc: "Transfer to LEKKI GARDENS ESTATE RENT", amount: 1_350_000 },
        { date: "2026-02-01", desc: "Card Payment - NETFLIX.COM", amount: 7_000, channel: "Card" },
        { date: "2026-02-14", desc: "POS Payment - SHOPRITE LEKKI", amount: 46_250, channel: "POS" },
        { date: "2026-03-03", desc: "Electronic Money Transfer Levy", amount: 50 },
        { date: "2026-03-11", desc: "Electricity - IKEDC Prepaid", amount: 30_000 },
        { date: "2026-04-02", desc: "Airtime", amount: 5_000 },
        { date: "2026-04-20", desc: "Transfer to CHIDI OKEKE KUDA", amount: 500_000 },
        { date: "2026-05-30", desc: "Mobile Data", amount: 10_000 },
        { date: "2026-06-02", desc: "Electronic Money Transfer Levy", amount: 50 },
        { date: "2026-06-10", desc: "Transfer to MAMA CHIDI UPKEEP", amount: 100_000 },
        { date: "2026-07-05", desc: "POS Payment - SPAR ADMIRALTY", amount: 38_900, channel: "POS" },
        { date: "2026-07-21", desc: "Electronic Money Transfer Levy", amount: 50 },
        { date: "2026-08-17", desc: "Card Payment - SPOTIFY", amount: 1_900, channel: "Card" },
        { date: "2026-09-04", desc: "Electronic Money Transfer Levy", amount: 50 },
        { date: "2026-09-20", desc: "Auto-save to OWealth Balance", amount: 600_000, channel: "OWealth" },
        { date: "2026-10-03", desc: "Electricity - IKEDC Prepaid", amount: 30_000 },
        { date: "2026-11-11", desc: "Transfer to TOBI'S AUTOS - CAR SERVICE", amount: 85_000 },
        { date: "2026-12-01", desc: "Mobile Data", amount: 10_000 },
      ],
    ).map((t) => ({
      ...t,
      time: [8 + Math.floor(rand() * 13), Math.floor(rand() * 60), Math.floor(rand() * 60)].map((n) => String(n).padStart(2, "0")).join(":"),
      ref: `${t.date.replace(/-/g, "").slice(2)}${digits(12)}`,
    })),
  },
  {
    file: "sample-gtbank-style-statement-locked.pdf",
    password: "2026",
    layout: "landscape",
    brand: "GTBank-style",
    title: "Customer Statement of Account",
    holder: [
      ["Account Name", "TOLU ADEYEMI (FICTIONAL)"],
      ["Account Number", "01******89"],
      ["Currency", "NGN"],
      ["Branch", "ILORIN"],
      ["Period", "01-Jan-2026 to 12-Dec-2026"],
    ],
    opening: 46_730.15,
    font: 7.5,
    columns: [
      { label: ["Trans. Date"], key: "date", x: 30, w: 58 },
      { label: ["Reference"], key: "ref", x: 92, w: 76 },
      { label: ["Value Date"], key: "value", x: 172, w: 58 },
      { label: ["Debits"], key: "debit", x: 234, w: 70, align: "right" },
      { label: ["Credits"], key: "credit", x: 310, w: 74, align: "right" },
      { label: ["Balance"], key: "balance", x: 390, w: 78, align: "right" },
      { label: ["Originating", "Branch"], key: "branch", x: 480, w: 74 },
      { label: ["Remarks"], key: "desc", x: 560, w: 252 },
    ],
    cells: (t, bal) => ({
      date: d(t.date, "dd-Mon-yyyy"),
      ref: t.ref,
      value: d(t.date, "dd-Mon-yyyy"),
      debit: t.amount < 0 ? money(t.amount) : "",
      credit: t.amount > 0 ? money(t.amount) : "",
      balance: balanceMoney(bal),
      branch: t.branch ?? "E-CHANNELS",
      desc: t.desc,
    }),
    txns: withDebits(
      [
        { date: "2026-01-04", desc: "PAYONEER/UPWORK PAYOUT TO GTB", amount: 812_500 },
        { date: "2026-01-09", desc: "TRANSFER FROM ADEBAYO FOLAKE - UPKEEP", amount: 30_000 },
        { date: "2026-01-12", desc: "TRF FROM MY KUDA TO GTB", amount: 200_000 },
        { date: "2026-02-17", desc: "NIP CR/MOB/KWARA HUB LTD/PAYMENT FOR BRAND DESIGN INV-102 FOR Q1 SOCIAL MEDIA KIT", amount: 240_000 },
        { date: "2026-03-22", desc: "PAYONEER/UPWORK PAYOUT TO GTB", amount: 624_500 },
        { date: "2026-04-30", desc: "NIP CR/OPAY/OKONKWO EMEKA", amount: 150_000 },
        { date: "2026-06-20", desc: "AJO CONTRIBUTION PAYOUT - IYA SADE GROUP", amount: 300_000, branch: "ILORIN" },
        { date: "2026-07-14", desc: "PAYONEER/UPWORK PAYOUT TO GTB", amount: 905_000 },
        { date: "2026-08-14", desc: "TRANSFER FROM IBRAHIM MUSA", amount: 60_000 },
        { date: "2026-08-27", desc: "NIP CR/ZENITH/BELLO AISHA/LOGO WORK", amount: 85_000 },
        { date: "2026-09-02", desc: "REVERSAL OF FAILED TRF TO KWARA ELECTRIC", amount: 18_500 },
        { date: "2026-10-19", desc: "PAYONEER/UPWORK PAYOUT TO GTB", amount: 742_000 },
        { date: "2026-11-12", desc: "TRF/OLA/THANKS FOR THE FLYER", amount: 40_000 },
        { date: "2026-12-10", desc: "GIFT FROM BEAUTYHAUS VENTURES", amount: 350_000 },
      ],
      [
        { date: "2026-01-05", desc: "ELECTRONIC MONEY TRANSFER LEVY", amount: 50 },
        ...monthly("25", (mon) => ({ desc: `SMS ALERT CHARGES ${mon.toUpperCase()} 2026`, amount: 120 })),
        ...monthly("06", (_, i) => ({ desc: "AIRTIME/MTN/VTU", amount: [1_000, 2_000, 3_000][i % 3] })),
        ...monthly("18", (_, i) => ({
          desc: ["POS PURCHASE @ SHOPRITE ILORIN", "POS PURCHASE @ KWARA MALL FOOD COURT", "WEB PURCHASE - BOLT.EU RIDES"][i % 3],
          amount: [18_250, 9_400, 6_800][i % 3],
          branch: i % 3 === 2 ? "E-CHANNELS" : "ILORIN",
        })),
        { date: "2026-02-02", desc: "TRANSFER TO ADEWALE PROPERTIES - RENT 2026", amount: 650_000 },
        { date: "2026-03-03", desc: "POS PURCHASE @ SHOPRITE ILORIN", amount: 18_250, branch: "ILORIN" },
        { date: "2026-03-23", desc: "ELECTRONIC MONEY TRANSFER LEVY", amount: 50 },
        { date: "2026-04-11", desc: "AIRTIME/MTN/VTU", amount: 3_000 },
        { date: "2026-05-06", desc: "WEB PURCHASE - FIGMA.COM USD SUBSCRIPTION", amount: 24_600 },
        { date: "2026-06-15", desc: "TRANSFER TO IYA SADE GROUP - AJO CONTRIBUTION", amount: 50_000 },
        { date: "2026-07-15", desc: "ELECTRONIC MONEY TRANSFER LEVY", amount: 50 },
        { date: "2026-07-30", desc: "TRANSFER TO TOLU ADEYEMI KUDA", amount: 400_000 },
        { date: "2026-09-12", desc: "POS PURCHASE @ GAME ILORIN", amount: 32_400, branch: "ILORIN" },
        { date: "2026-10-20", desc: "ELECTRONIC MONEY TRANSFER LEVY", amount: 50 },
        { date: "2026-11-02", desc: "WEB PURCHASE - FIGMA.COM USD SUBSCRIPTION", amount: 24_600 },
      ],
    ).map((t) => ({ ...t, ref: `FT${t.date.slice(2, 4)}${digits(3)}${letters(5)}` })),
  },
  {
    file: "sample-access-style-statement.pdf",
    layout: "portrait",
    brand: "Access-style",
    title: "Statement of Account",
    holder: [
      ["Account Name", "AMAKA EZE (FICTIONAL)"],
      ["Account Number", "14*****302"],
      ["Account Type", "Savings"],
      ["Period", "01-JAN-26 to 12-DEC-26"],
    ],
    opening: 118_904.4,
    font: 7.5,
    columns: [
      { label: ["Posted Date"], key: "date", x: 30, w: 52 },
      { label: ["Value Date"], key: "value", x: 86, w: 52 },
      { label: ["Description"], key: "desc", x: 142, w: 186 },
      { label: ["Debit"], key: "debit", x: 332, w: 72, align: "right" },
      { label: ["Credit"], key: "credit", x: 408, w: 72, align: "right" },
      { label: ["Balance"], key: "balance", x: 484, w: 81, align: "right" },
    ],
    cells: (t, bal) => ({
      date: d(t.date, "dd-MON-yy"),
      value: d(t.date, "dd-MON-yy"),
      desc: t.desc,
      debit: t.amount < 0 ? money(t.amount) : "",
      credit: t.amount > 0 ? money(t.amount) : "",
      balance: balanceMoney(bal),
    }),
    txns: withDebits(
      [
        { date: "2026-01-07", desc: "TIKTOK CREATOR PAYOUT VIA PAYONEER", amount: 214_800 },
        { date: "2026-01-12", desc: "TRF FROM MUMMY UPKEEP", amount: 40_000 },
        { date: "2026-02-03", desc: "BRAND DEAL - GLOWUP AGENCY LTD FEB CAMPAIGN 3 REELS", amount: 560_000 },
        { date: "2026-02-21", desc: "SELAR PAYOUT - LIGHTROOM PRESETS", amount: 64_500 },
        { date: "2026-03-15", desc: "PIGGYVEST WITHDRAWAL TO ACCESS", amount: 120_000 },
        { date: "2026-04-04", desc: "TRANSFER FROM CHUKA OBI", amount: 35_000 },
        { date: "2026-05-09", desc: "UGC VIDEO - FRESHMART LTD", amount: 180_000 },
        { date: "2026-06-18", desc: "REFUND - KONGA ORDER 55120", amount: 22_300 },
        { date: "2026-07-07", desc: "TIKTOK CREATOR PAYOUT VIA PAYONEER", amount: 301_250 },
        { date: "2026-08-23", desc: "BIRTHDAY GIFT FROM SISTER NNEKA", amount: 50_000 },
        { date: "2026-09-30", desc: "GIFT FROM LUXE STUDIOS", amount: 250_000 },
        { date: "2026-11-02", desc: "SELAR PAYOUT - LIGHTROOM PRESETS", amount: 48_900 },
        { date: "2026-12-05", desc: "TRF FROM AUNTY NGOZI XMAS", amount: 30_000 },
      ],
      [
        { date: "2026-01-08", desc: "EMT LEVY", amount: 50 },
        { date: "2026-01-20", desc: "POS/WEB PURCHASE JUMIA NG RING LIGHT", amount: 42_000 },
        ...monthly("28", () => ({ desc: "SMS ALERT CHARGES", amount: 100 })),
        ...monthly("28", () => ({ desc: "VAT ON SMS ALERT CHARGES", amount: 7.5 })),
        ...monthly("11", (_, i) => ({ desc: i % 2 ? "MTN DATA BUNDLE 080****4421" : "AIRTIME TOPUP 080****4421", amount: i % 2 ? 5_000 : 2_000 })),
        ...monthly("21", (_, i) => ({ desc: ["POS PURCHASE - SPAR WUSE II", "UBER BV TRIP", "POS PURCHASE - BEST CHOICE STORES JABI"][i % 3], amount: [27_650, 4_300, 15_800][i % 3] })),
        { date: "2026-02-04", desc: "EMT LEVY", amount: 50 },
        { date: "2026-03-01", desc: "TRANSFER TO AMAKA EZE OPAY", amount: 200_000 },
        { date: "2026-05-10", desc: "EMT LEVY", amount: 50 },
        { date: "2026-06-01", desc: "TRANSFER TO JABI LAKE APARTMENTS RENT", amount: 900_000 },
        { date: "2026-07-08", desc: "EMT LEVY", amount: 50 },
        { date: "2026-10-01", desc: "EMT LEVY", amount: 50 },
        { date: "2026-10-14", desc: "TRANSFER TO PIGGYVEST SAFELOCK", amount: 150_000 },
        { date: "2026-12-01", desc: "DSTV SUBSCRIPTION", amount: 19_000 },
      ],
    ),
  },
];

function render(s) {
  const doc = new PDFDocument({
    size: "A4",
    layout: s.layout,
    margins: { top: 28, bottom: 0, left: 30, right: 30 },
    bufferPages: true,
    info: { Title: `${s.brand} ${s.title} (fictional sample)`, Author: "WetinIOwe demo" },
    ...(s.password ? { userPassword: s.password, pdfVersion: "1.7" } : {}),
  });
  const chunks = [];
  doc.on("data", (c) => chunks.push(c));
  const done = new Promise((r) => doc.on("end", r));
  const W = doc.page.width;
  const H = doc.page.height;
  const bottomLimit = H - 52;

  const banner = () => {
    doc.font("Helvetica-Bold").fontSize(12).fillColor("#000").text(`${s.brand.toUpperCase()} ${s.title.toUpperCase()}`, 30, 26, { lineBreak: false });
    doc.font("Helvetica").fontSize(7.5).fillColor("#b3261e").text("FICTIONAL SAMPLE FOR THE WETINIOWE DEMO - NOT A REAL BANK DOCUMENT", 30, 42, { lineBreak: false });
    doc.fillColor("#000");
  };

  const headerRow = (y) => {
    doc.font("Helvetica-Bold").fontSize(s.font);
    doc.rect(28, y - 3, W - 56, s.columns.some((c) => c.label.length > 1) ? 21 : 13).fill("#eeeeee").fillColor("#000");
    for (const c of s.columns) {
      c.label.forEach((part, i) => doc.text(part, c.x, y + i * (s.font + 1.5), { width: c.w, align: c.align ?? "left", lineBreak: false }));
    }
    return y + (s.columns.some((c) => c.label.length > 1) ? 22 : 14);
  };

  // First page: account block and summary.
  banner();
  let y = 62;
  doc.font("Helvetica").fontSize(8);
  for (const [k, v] of s.holder) {
    doc.font("Helvetica-Bold").text(`${k}:`, 30, y, { lineBreak: false });
    doc.font("Helvetica").text(v, 120, y, { lineBreak: false });
    y += 11;
  }
  let bal = s.opening;
  const rows = s.txns.map((t) => {
    bal = Math.round((bal + t.amount) * 100) / 100;
    return s.cells(t, bal);
  });
  const credits = s.txns.filter((t) => t.amount > 0).reduce((a, t) => a + t.amount, 0);
  const debits = s.txns.filter((t) => t.amount < 0).reduce((a, t) => a - t.amount, 0);
  y += 6;
  doc.font("Helvetica-Bold").text("Summary", 30, y, { lineBreak: false });
  y += 11;
  doc.font("Helvetica").text(
    `Opening Balance  NGN ${balanceMoney(s.opening)}     Money In  NGN ${money(credits)}     Money Out  NGN ${money(debits)}     Closing Balance  NGN ${balanceMoney(bal)}`,
    30,
    y,
    { lineBreak: false },
  );
  y = headerRow(y + 22);

  const first = s.columns[0].key;
  const descKey = s.columns.find((c) => c.key === "desc").key;
  const opening = Object.fromEntries(s.columns.map((c) => [c.key, ""]));
  opening[first] = rows[0][first].split("\n")[0];
  opening[descKey] = "Opening Balance";
  opening.balance = balanceMoney(s.opening);
  const closing = { ...Object.fromEntries(s.columns.map((c) => [c.key, ""])), [descKey]: "Closing Balance", balance: balanceMoney(bal) };

  for (const r of [opening, ...rows, closing]) {
    doc.font("Helvetica").fontSize(s.font);
    const h = Math.max(...s.columns.map((c) => doc.heightOfString(r[c.key] || " ", { width: c.w }))) + 4;
    if (y + h > bottomLimit) {
      doc.addPage({ size: "A4", layout: s.layout, margins: { top: 28, bottom: 0, left: 30, right: 30 } });
      banner();
      y = headerRow(62);
      doc.font("Helvetica").fontSize(s.font);
    }
    for (const c of s.columns) {
      if (r[c.key]) doc.text(r[c.key], c.x, y, { width: c.w, align: c.align ?? "left" });
    }
    doc.moveTo(28, y + h - 1.5).lineTo(W - 28, y + h - 1.5).lineWidth(0.3).strokeColor("#cccccc").stroke();
    y += h;
  }

  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(range.start + i);
    doc.font("Helvetica").fontSize(7).fillColor("#666");
    doc.text("Generated for testing statement uploads. All names, numbers and figures are made up.", 30, H - 30, { lineBreak: false });
    doc.text(`Page ${i + 1} of ${range.count}`, W - 90, H - 30, { width: 60, align: "right", lineBreak: false });
  }
  doc.end();
  return done.then(() => Buffer.concat(chunks));
}

for (const s of SAMPLES) {
  const pdf = await render(s);
  writeFileSync(join(outDir, s.file), pdf);
  const credits = s.txns.filter((t) => t.amount > 0);
  console.log(`${s.file}: ${s.txns.length} lines, ${credits.length} credits, ${pdf.length} bytes${s.password ? ` (password ${s.password})` : ""}`);
}
