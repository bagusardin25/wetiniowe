import PDFDocument from "pdfkit";
import * as legacyPdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import { parseStatementPdf, PdfReadError } from "./pdf";
import { balanceDeltaRows, itemsToLines, pdfItemsToRows, type PdfTextItem } from "./pdf-table";

// Node needs the legacy build; the browser loads the modern one.
const pdfjs = legacyPdfjs as unknown as typeof import("pdfjs-dist");

const item = (str: string, x: number, y: number, page = 1, w = str.length * 5): PdfTextItem => ({ str, x, y, w, page });

describe("pdfItemsToRows (header layout)", () => {
  const header = (y: number, page = 1) => [
    item("Trans.", 40, y, page, 25),
    item("Date", 68, y, page, 20),
    item("Narration", 120, y, page, 45),
    item("Debit", 380, y, page, 25),
    item("Credit", 470, y, page, 30),
    item("Balance", 540, y, page, 35),
  ];

  it("maps words to columns, keeps right-aligned amounts in their column and glues wrapped narrations", () => {
    const items = [
      item("SAMPLE BANK STATEMENT", 40, 800, 1, 150),
      ...header(700),
      item("05-Jan-2026", 40, 680),
      item("PAYONEER/UPWORK", 120, 680),
      item("PAYOUT", 200, 680),
      item("780,000.00", 452, 680, 1, 48), // right-aligned under a short "Credit" header
      item("1,000,000.00", 520, 680, 1, 58),
      item("TO GTB 0123456789", 120, 668), // wrapped second line of the narration
      item("06-Jan-2026", 40, 650),
      item("POS PURCHASE", 120, 650),
      item("12,500.00", 365, 650, 1, 43),
      item("987,500.00", 530, 650, 1, 48),
      item("Page 1 of 2", 280, 40),
      ...header(760, 2), // header repeated on page 2
      item("12-Jan-2026", 40, 740, 2),
      item("TRF FROM MUMMY UPKEEP", 120, 740, 2),
      item("35,000.00", 457, 740, 2, 43),
      item("1,022,500.00", 520, 740, 2, 58),
    ];
    const { rows, method } = pdfItemsToRows(items);
    expect(method).toBe("header");
    expect(rows[0]).toEqual(["Trans. Date", "Narration", "Debit", "Credit", "Balance"]);
    expect(rows.slice(1)).toEqual([
      ["05-Jan-2026", "PAYONEER/UPWORK PAYOUT TO GTB 0123456789", "", "780,000.00", "1,000,000.00"],
      ["06-Jan-2026", "POS PURCHASE", "12,500.00", "", "987,500.00"],
      ["12-Jan-2026", "TRF FROM MUMMY UPKEEP", "", "35,000.00", "1,022,500.00"],
    ]);
  });

  it("does not glue footers or disclaimers onto the last row", () => {
    const { rows } = pdfItemsToRows([
      ...header(700),
      item("19-Sep-2026", 40, 680),
      item("NIP/GTB/FUNKE/WEBSITE BALANCE", 120, 680),
      item("180,000.00", 470, 680, 1, 48),
      item("FICTIONAL DEMO STATEMENT - NOT A REAL BANK DOCUMENT", 44, 600, 1, 300),
      item("Thank you for banking with us", 120, 590, 1, 150),
    ]);
    expect(rows).toHaveLength(2);
    expect(rows[1][1]).toBe("NIP/GTB/FUNKE/WEBSITE BALANCE");
  });

  it("glues a wrapped narration that sits beside the time half of a two-line date cell", () => {
    const { rows } = pdfItemsToRows([
      item("Trans.", 40, 700, 1, 25),
      item("Time", 68, 700, 1, 20),
      item("Value Date", 120, 700, 1, 45),
      item("Description", 200, 700, 1, 50),
      item("Debit/Credit", 380, 700, 1, 50),
      item("Balance", 470, 700, 1, 35),
      item("02 Jan 2026", 40, 680, 1, 45),
      item("02 Jan 2026", 120, 680, 1, 45),
      item("Transfer from GREY TECHNOLOGIES |", 200, 680, 1, 150),
      item("+1,920,000.00", 375, 680, 1, 55),
      item("2,004,310.55", 465, 680, 1, 50),
      item("10:12:44", 40, 671, 1, 32),
      item("USD conversion - SALARY", 200, 671, 1, 110),
    ]);
    expect(rows).toHaveLength(2);
    expect(rows[1][rows[0].indexOf("Description")]).toBe("Transfer from GREY TECHNOLOGIES | USD conversion - SALARY");
  });

  it("continues Remarks, not Reference, when both columns exist (GTBank layout)", () => {
    const { rows } = pdfItemsToRows([
      item("Trans.", 40, 700, 1, 25),
      item("Date", 68, 700, 1, 20),
      item("Reference", 100, 700, 1, 45),
      item("Credits", 300, 700, 1, 35),
      item("Balance", 380, 700, 1, 35),
      item("Remarks", 460, 700, 1, 40),
      item("17-Feb-2026", 40, 680, 1, 45),
      item("FT26104ABCDE", 100, 680, 1, 55),
      item("240,000.00", 290, 680, 1, 45),
      item("1,120,000.00", 370, 680, 1, 50),
      item("NIP CR/MOB/KWARA HUB LTD/PAYMENT", 460, 680, 1, 140),
      item("FOR BRAND DESIGN INV-102", 460, 671, 1, 110),
    ]);
    expect(rows[1][rows[0].indexOf("Remarks")]).toBe("NIP CR/MOB/KWARA HUB LTD/PAYMENT FOR BRAND DESIGN INV-102");
  });

  it("groups items on nearly the same baseline into one line", () => {
    const lines = itemsToLines([item("A", 10, 100), item("B", 50, 101.5), item("C", 10, 90)]);
    expect(lines.map((l) => l.items.map((i) => i.str).join(""))).toEqual(["AB", "C"]);
  });
});

describe("balanceDeltaRows (no header)", () => {
  it("decides credit vs debit from the running balance", () => {
    const lines = itemsToLines([
      item("Opening Balance", 40, 720), item("100,000.00", 500, 720),
      item("03/02/2026", 40, 700), item("TRF FROM ACME LTD", 110, 700), item("50,000.00", 400, 700), item("150,000.00", 500, 700),
      item("04/02/2026", 40, 690), item("AIRTIME", 110, 690), item("1,000.00", 400, 690), item("149,000.00", 500, 690),
      item("05/02/2026", 40, 680), item("REFUND", 110, 680), item("2,000.00 CR", 400, 680), item("151,000.00", 500, 680),
    ]);
    expect(balanceDeltaRows(lines)).toEqual([
      ["Date", "Description", "Credit"],
      ["2026-02-03", "TRF FROM ACME LTD", "50000"],
      ["2026-02-04", "AIRTIME", ""],
      ["2026-02-05", "REFUND", "2000"],
    ]);
  });
});

/** Build a small statement PDF in memory, the way a bank's generator would. */
function makeStatementPdf(opts: { userPassword?: string } = {}): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 40, ...(opts.userPassword ? { userPassword: opts.userPassword, pdfVersion: "1.7" } : {}) });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(new Uint8Array(Buffer.concat(chunks))));
    doc.on("error", reject);
    doc.font("Helvetica").fontSize(9);
    doc.text("SAMPLE STATEMENT (FICTIONAL)", 40, 40);
    const row = (y: number, cells: [string, string, string, string]) => {
      doc.text(cells[0], 40, y, { lineBreak: false });
      doc.text(cells[1], 120, y, { lineBreak: false });
      doc.text(cells[2], 380, y, { width: 60, align: "right", lineBreak: false });
      doc.text(cells[3], 460, y, { width: 70, align: "right", lineBreak: false });
    };
    row(90, ["DATE", "NARRATION / DESCRIPTION", "DEBIT (NGN)", "CREDIT (NGN)"]);
    row(110, ["05-Jan-2026", "PAYONEER/UPWORK PAYOUT", "", "780,000.00"]);
    row(126, ["14-Jan-2026", "MTN DATA BUNDLE", "10,000.00", ""]);
    row(142, ["03-Mar-2026", "NIP/ACCESS/TUNDE BAKARE/BACKEND FIX", "", "120,000.00"]);
    row(158, ["21-Apr-2026", "FAIRMONEY LOAN DISBURSEMENT", "", "400,000.00"]);
    doc.end();
  });
}

describe("parseStatementPdf (real PDFs through pdf.js)", () => {
  it("reads credits from a generated statement and skips debits", async () => {
    const r = await parseStatementPdf(await makeStatementPdf(), { pdfjs });
    expect(r.method).toBe("header");
    expect(r.txns.map((t) => [t.date, t.narration, t.amount])).toEqual([
      ["2026-01-05", "PAYONEER/UPWORK PAYOUT", 780_000],
      ["2026-03-03", "NIP/ACCESS/TUNDE BAKARE/BACKEND FIX", 120_000],
      ["2026-04-21", "FAIRMONEY LOAN DISBURSEMENT", 400_000],
    ]);
    expect(r.skippedDebits).toBe(1);
  });

  it("asks for a password, rejects a wrong one, and opens with the right one", async () => {
    const locked = await makeStatementPdf({ userPassword: "wetin2026" });
    await expect(parseStatementPdf(locked, { pdfjs })).rejects.toMatchObject({ code: "password_required" });
    await expect(parseStatementPdf(locked, { pdfjs, password: "nope" })).rejects.toMatchObject({ code: "password_incorrect" });
    const r = await parseStatementPdf(locked, { pdfjs, password: "wetin2026" });
    expect(r.txns).toHaveLength(3);
  });

  it("rejects files that are not PDFs", async () => {
    await expect(parseStatementPdf(new TextEncoder().encode("Date,Amount\n"), { pdfjs })).rejects.toBeInstanceOf(PdfReadError);
  });

  it("reads USD/GBP PDFs with currency symbols, preamble currency lines, and two-line headers", async () => {
    const usdPdf = await new Promise<Uint8Array>((resolve, reject) => {
      const doc = new PDFDocument({ size: "A4", margin: 40 });
      const chunks: Buffer[] = [];
      doc.on("data", (c: Buffer) => chunks.push(c));
      doc.on("end", () => resolve(new Uint8Array(Buffer.concat(chunks))));
      doc.on("error", reject);
      doc.font("Helvetica").fontSize(9);
      doc.text("PAYONEER USD STATEMENT (FICTIONAL)", 40, 40);
      doc.text("Currency: USD", 40, 54);
      const row = (y: number, cells: [string, string, string, string]) => {
        doc.text(cells[0], 40, y, { lineBreak: false });
        doc.text(cells[1], 120, y, { lineBreak: false });
        doc.text(cells[2], 360, y, { width: 70, align: "right", lineBreak: false });
        doc.text(cells[3], 450, y, { width: 80, align: "right", lineBreak: false });
      };
      row(90, ["DATE", "DESCRIPTION", "DEBIT", "CREDIT"]);
      row(110, ["05-Jan-2026", "UPWORK ESCROW", "", "$2,500.00"]);
      row(126, ["14-Jan-2026", "FIGMA SUBSCRIPTION", "$45.00", ""]);
      row(142, ["03-Mar-2026", "DEEL PAYOUT", "", "USD 850.00"]);
      doc.end();
    });
    const r = await parseStatementPdf(usdPdf, { pdfjs });
    expect(r.method).toBe("header");
    expect(r.currency).toBe("USD");
    expect(r.txns.map((t) => [t.date, t.narration, t.amount])).toEqual([
      ["2026-01-05", "UPWORK ESCROW", 2500],
      ["2026-03-03", "DEEL PAYOUT", 850],
    ]);
    expect(r.outflows).toMatchObject([{ date: "2026-01-14", narration: "FIGMA SUBSCRIPTION", amount: 45 }]);
  });

  it("detects (USD) in a two-line signed Debit/Credit PDF header", async () => {
    const signedUsd = await new Promise<Uint8Array>((resolve, reject) => {
      const doc = new PDFDocument({ size: "A4", margin: 40 });
      const chunks: Buffer[] = [];
      doc.on("data", (c: Buffer) => chunks.push(c));
      doc.on("end", () => resolve(new Uint8Array(Buffer.concat(chunks))));
      doc.on("error", reject);
      doc.font("Helvetica").fontSize(9);
      doc.text("GREY WALLET STATEMENT", 40, 40);
      doc.text("Date", 40, 80, { lineBreak: false });
      doc.text("Description", 120, 80, { lineBreak: false });
      doc.text("Debit/Credit", 360, 80, { width: 70, align: "right", lineBreak: false });
      doc.text("(USD)", 360, 91, { width: 70, align: "right", lineBreak: false });
      doc.text("Balance", 450, 80, { width: 70, align: "right", lineBreak: false });
      doc.text("05-Feb-2026", 40, 112, { lineBreak: false });
      doc.text("REMOTE SALARY", 120, 112, { lineBreak: false });
      doc.text("+1,500.00", 360, 112, { width: 70, align: "right", lineBreak: false });
      doc.text("1,500.00", 450, 112, { width: 70, align: "right", lineBreak: false });
      doc.end();
    });
    const r = await parseStatementPdf(signedUsd, { pdfjs });
    expect(r.currency).toBe("USD");
    expect(r.txns).toMatchObject([{ date: "2026-02-05", narration: "REMOTE SALARY", amount: 1500 }]);
  });
});
