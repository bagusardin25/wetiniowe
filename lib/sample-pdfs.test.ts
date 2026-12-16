// The fictional sample PDFs in public/samples/ copy the shape of real Nigerian
// statement exports (signed wallet column, Remarks last, two-line cells, multi-page
// tables, opening/closing balance rows, bank charges). Regenerate them with
// `npm run samples:pdf`; these tests pin what the parser must read from them.

import { readFileSync } from "node:fs";
import * as legacyPdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import { parseStatementPdf } from "./pdf";

const pdfjs = legacyPdfjs as unknown as typeof import("pdfjs-dist");
const load = (file: string) => new Uint8Array(readFileSync(`public/samples/${file}`));

const SAMPLES = [
  {
    file: "sample-opay-style-statement.pdf",
    credits: 17,
    total: 10_164_900,
    must: ["Transfer from GREY TECHNOLOGIES | USD conversion - SALARY ACME REMOTE", "Transfer from NWOSU KELECHI", "OWealth Withdrawal"],
  },
  {
    file: "sample-gtbank-style-statement-locked.pdf",
    password: "2026",
    credits: 14,
    total: 4_557_500,
    must: ["NIP CR/MOB/KWARA HUB LTD/PAYMENT FOR BRAND DESIGN INV-102 FOR Q1 SOCIAL MEDIA KIT", "TRANSFER FROM IBRAHIM MUSA"],
  },
  {
    file: "sample-access-style-statement.pdf",
    credits: 13,
    total: 1_916_750,
    must: ["BRAND DEAL - GLOWUP AGENCY LTD FEB CAMPAIGN 3 REELS", "TRANSFER FROM CHUKA OBI"],
  },
];

describe("sample statement PDFs", () => {
  for (const s of SAMPLES) {
    it(`${s.file}: every credit, whole narrations, no debits or balance rows`, async () => {
      const data = load(s.file);
      const doc = await pdfjs.getDocument({ data: data.slice(), password: s.password }).promise;
      expect(doc.numPages).toBeGreaterThan(1); // the header repeats on page 2

      const r = await parseStatementPdf(data, { pdfjs, password: s.password });
      expect(r.method).toBe("header");
      expect(r.warnings).toEqual([]);
      expect(r.txns).toHaveLength(s.credits);
      expect(r.txns.reduce((sum, t) => sum + t.amount, 0)).toBe(s.total);
      expect(r.txns.every((t) => t.amount > 0 && /^2026-\d\d-\d\d$/.test(t.date))).toBe(true);
      const narrations = r.txns.map((t) => t.narration);
      for (const n of s.must) expect(narrations).toContain(n);
      expect(narrations.some((n) => /balance$/i.test(n) && /opening|closing/i.test(n))).toBe(false);
      expect(narrations.some((n) => /levy|sms alert|charges|pos purchase|airtime/i.test(n))).toBe(false);
      expect(r.period?.months).toBe(12);
    });
  }

  it("the GTBank-style sample stays locked without its password", async () => {
    await expect(parseStatementPdf(load("sample-gtbank-style-statement-locked.pdf"), { pdfjs })).rejects.toMatchObject({
      code: "password_required",
    });
  });
});
