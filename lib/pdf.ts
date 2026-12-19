// Read a bank statement PDF in the browser with pdf.js and hand its table to
// the shared statement parser. The file and its password never leave the tab.

import { parseStatementRows } from "./parse";
import { pdfItemsToRows, type PdfTextItem } from "./pdf-table";
import type { ParseResult } from "./types";

export type PdfReadErrorCode = "password_required" | "password_incorrect" | "no_text" | "invalid_pdf";

export class PdfReadError extends Error {
  code: PdfReadErrorCode;
  constructor(code: PdfReadErrorCode, message: string) {
    super(message);
    this.name = "PdfReadError";
    this.code = code;
  }
}

type PdfJs = typeof import("pdfjs-dist");

/** Pages read from one PDF. A longer statement is read up to here and the rest is named in a warning, never dropped silently. */
export const MAX_PAGES = 250;
// Copied from node_modules/pdfjs-dist/build by scripts/copy-pdf-worker.mjs (postinstall).
const WORKER_SRC = "/pdf.worker.min.mjs";

async function loadPdfJs(): Promise<PdfJs> {
  const pdfjs = await import("pdfjs-dist");
  if (typeof window !== "undefined" && !pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = WORKER_SRC;
  }
  return pdfjs;
}

export function isPdf(bytes: Uint8Array): boolean {
  return bytes.length > 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46; // %PDF
}

/** Extract positioned text from every page. Throws PdfReadError for passwords, scans and broken files. */
export async function readPdfItems(
  data: ArrayBuffer | Uint8Array,
  opts: { password?: string; pdfjs?: PdfJs; meta?: { pages: number; read: number } } = {},
): Promise<PdfTextItem[]> {
  const pdfjs = opts.pdfjs ?? (await loadPdfJs());
  // pdf.js transfers (detaches) the buffer it is given, so always pass a fresh copy.
  const bytes = new Uint8Array(data instanceof Uint8Array ? data : new Uint8Array(data)).slice();
  if (!isPdf(bytes)) throw new PdfReadError("invalid_pdf", "This file isn't a PDF we can open.");

  const task = pdfjs.getDocument({ data: bytes, password: opts.password, verbosity: 0 });
  let doc: Awaited<typeof task.promise>;
  try {
    doc = await task.promise;
  } catch (err) {
    const e = err as { name?: string; code?: number };
    if (e?.name === "PasswordException") {
      await task.destroy();
      if (e.code === pdfjs.PasswordResponses.INCORRECT_PASSWORD) {
        throw new PdfReadError("password_incorrect", "That password didn't open the PDF. Check the email or SMS your bank sent with it.");
      }
      throw new PdfReadError("password_required", "This PDF is password-protected.");
    }
    await task.destroy();
    throw new PdfReadError("invalid_pdf", "We couldn't open this PDF. Is it a statement downloaded from your bank or app?");
  }

  const items: PdfTextItem[] = [];
  try {
    const pages = Math.min(doc.numPages, MAX_PAGES);
    if (opts.meta) {
      opts.meta.pages = doc.numPages;
      opts.meta.read = pages;
    }
    for (let p = 1; p <= pages; p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      for (const it of content.items) {
        if (!("str" in it) || !it.str.trim()) continue;
        items.push({ str: it.str, x: it.transform[4], y: it.transform[5], w: it.width, page: p });
      }
      page.cleanup();
    }
  } finally {
    await task.destroy();
  }
  if (!items.length) {
    throw new PdfReadError("no_text", "This PDF has no text we can read: it may be empty, or a scan or photo of a statement.");
  }
  return items;
}

/** Read a statement PDF into the same ParseResult as CSV and Excel uploads. */
export async function parseStatementPdf(
  data: ArrayBuffer | Uint8Array,
  opts: { password?: string; pdfjs?: PdfJs } = {},
): Promise<ParseResult & { method: "header" | "balance" }> {
  const meta = { pages: 0, read: 0 };
  const items = await readPdfItems(data, { ...opts, meta });
  const { rows, method, preamble } = pdfItemsToRows(items);
  const parsed = parseStatementRows(rows, { preamble });
  if (meta.pages > meta.read) {
    parsed.warnings = [
      `We read the first ${meta.read} of ${meta.pages} pages. Add the rest as a second statement (a shorter period) so nothing is missed.`,
      ...parsed.warnings,
    ];
  }
  if (!parsed.txns.length && !parsed.outflows.length) {
    parsed.warnings = [
      "We opened the PDF but couldn't find a table of dates and credit amounts in it.",
      // "We found the columns but no money coming in" would contradict the line above.
      ...parsed.warnings.filter((w) => !/couldn't find|no money coming in/.test(w)),
    ];
  }
  return { ...parsed, method };
}
