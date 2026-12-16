// Generate the fictional sample statement PDFs in public/samples/.
// Run with: npm run samples:pdf   (pdfkit is a dev dependency)
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import PDFDocument from "pdfkit";

const outDir = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "samples");
mkdirSync(outDir, { recursive: true });

const SAMPLES = [
  {
    file: "sample-opay-style-statement.pdf",
    title: "OPAY-STYLE ACCOUNT STATEMENT",
    holder: "Account holder: Chidi Okeke (FICTIONAL)   Account: 80********67",
    period: "Period: 01 Jan 2026 - 12 Dec 2026",
    rows: [
      ["01-Jan-2026", "GREY USD CONVERSION - SALARY ACME REMOTE", "", "1,920,000.00"],
      ["06-Jan-2026", "TRF FROM MY KUDA TO OPAY", "", "250,000.00"],
      ["08-Jan-2026", "MTN DATA BUNDLE", "10,000.00", ""],
      ["09-Apr-2026", "FAIRMONEY LOAN DISBURSEMENT", "", "400,000.00"],
      ["13-May-2026", "NIP/ACCESS/TUNDE BAKARE/BACKEND FIX", "", "120,000.00"],
      ["21-Jul-2026", "CONSULTING FEE - LAGOS FINTECH LIMITED", "", "750,000.00"],
      ["02-Sep-2026", "REFUND JUMIA ORDER 77231", "", "38,500.00"],
      ["15-Oct-2026", "TRF FROM NWOSU KELECHI", "", "90,000.00"],
      ["18-Nov-2026", "TRF FROM DADDY SCHOOL FEES SUPPORT", "", "250,000.00"],
      ["08-Dec-2026", "TRF/EMEKA/PAYBACK WHAT I OWE YOU", "", "70,000.00"],
    ],
  },
  {
    file: "sample-gtbank-style-statement-locked.pdf",
    password: "2026",
    title: "GTBANK-STYLE E-STATEMENT",
    holder: "Account name: Tolu Adeyemi (FICTIONAL)   Account: 01********89",
    period: "Period: 01 Jan 2026 - 12 Dec 2026   PDF password: 2026",
    rows: [
      ["04-Jan-2026", "PAYONEER/UPWORK PAYOUT TO GTB", "", "812,500.00"],
      ["09-Jan-2026", "TRF FROM ADEBAYO FOLAKE UPKEEP", "", "30,000.00"],
      ["12-Jan-2026", "TRF FROM MY KUDA TO GTB", "", "200,000.00"],
      ["17-Feb-2026", "TRF FROM KWARA HUB LTD PAYMENT FOR BRAND DESIGN INV-102", "", "240,000.00"],
      ["03-Mar-2026", "POS PURCHASE SHOPRITE ILORIN", "18,250.00", ""],
      ["20-Jun-2026", "AJO CONTRIBUTION PAYOUT - IYA SADE GROUP", "", "300,000.00"],
      ["27-Aug-2026", "NIP/ZENITH/BELLO AISHA/LOGO WORK", "", "85,000.00"],
      ["14-Aug-2026", "TRF FROM IBRAHIM MUSA", "", "60,000.00"],
      ["12-Nov-2026", "TRF/OLA/THANKS FOR THE FLYER", "", "40,000.00"],
      ["10-Dec-2026", "GIFT FROM BEAUTYHAUS VENTURES", "", "350,000.00"],
    ],
  },
];

for (const s of SAMPLES) {
  const doc = new PDFDocument({
    size: "A4",
    margin: 40,
    info: { Title: `${s.title} (fictional sample)`, Author: "WetinIOwe demo" },
    ...(s.password ? { userPassword: s.password, pdfVersion: "1.7" } : {}),
  });
  const chunks = [];
  doc.on("data", (c) => chunks.push(c));
  const done = new Promise((r) => doc.on("end", r));

  doc.font("Helvetica-Bold").fontSize(13).text(s.title, 40, 40);
  doc.font("Helvetica").fontSize(9).fillColor("#b3261e").text("FICTIONAL SAMPLE FOR THE WETINIOWE DEMO - NOT A REAL BANK DOCUMENT", 40, 60);
  doc.fillColor("#000").text(s.holder, 40, 78).text(s.period, 40, 91);

  const row = (y, cells, bold = false) => {
    doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(8.5);
    doc.text(cells[0], 40, y, { lineBreak: false });
    doc.text(cells[1], 110, y, { width: 270 });
    doc.text(cells[2], 385, y, { width: 70, align: "right", lineBreak: false });
    doc.text(cells[3], 470, y, { width: 80, align: "right", lineBreak: false });
  };
  row(120, ["DATE", "NARRATION / DESCRIPTION", "DEBIT (NGN)", "CREDIT (NGN)"], true);
  let y = 140;
  for (const r of s.rows) {
    row(y, r);
    y += r[1].length > 52 ? 26 : 16; // long narrations wrap onto a second line
  }
  doc.font("Helvetica").fontSize(8).fillColor("#666").text("Generated for testing PDF uploads. All names and figures are made up.", 40, y + 20);
  doc.end();
  await done;
  writeFileSync(join(outDir, s.file), Buffer.concat(chunks));
  console.log(`wrote public/samples/${s.file}${s.password ? ` (password ${s.password})` : ""}`);
}
