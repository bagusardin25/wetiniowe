// Turn positioned text from a bank statement PDF into table rows.
// Pure functions: no pdf.js import here, so they are easy to test.

import { parseAmount } from "./money";
import { parseDate } from "./parse";

export interface PdfTextItem {
  str: string;
  x: number; // left edge (PDF units, origin bottom-left)
  y: number; // baseline
  w: number; // width
  page: number;
}

export interface PdfLine {
  page: number;
  y: number;
  items: PdfTextItem[];
}

const HEADER_DATE = /\bdate\b|\btxn\b/i;
const HEADER_MONEY = /credit|deposit|money\s*in|amount|inflow|lodg|\bcr\b/i;
const HEADER_TEXT = /narration|description|details|remarks|particulars|memo|transaction|payee|beneficiary|reference/i;
const NUMERIC_COL = /debit|credit|amount|balance|withdraw|deposit|money\s*(in|out)|\bdr\b|\bcr\b|inflow|outflow|lodg/i;
const SUBHEADER_UNIT = /^\(?(?:NGN|USD|GBP|EUR|US\$|₦|\$|£|€|NAIRA)\)?$/i;
const MONEY_TOKEN =
  /^[(+-]?(?:(?:NGN|USD|GBP|EUR|US\$|₦|\$|£|€)\s*[+-]?(?:\d{1,3}(?:,\d{3})*|\d+)(?:\.\d{1,2})?|(?:N\s*)?[+-]?(?:(?:\d{1,3}(?:,\d{3})+|\d{1,3})(?:\.\d{1,2})?|\d{4,}\.\d{2}))\)?(?:\s?(?:CR|DR|USD|GBP|EUR|NGN))?$/i;

/** Group items into visual lines: same page, baselines within `tol` units. Top to bottom, left to right. */
export function itemsToLines(items: PdfTextItem[], tol = 3): PdfLine[] {
  const sorted = items
    .filter((i) => i.str.trim())
    .sort((a, b) => a.page - b.page || b.y - a.y || a.x - b.x);
  const lines: PdfLine[] = [];
  for (const it of sorted) {
    const last = lines[lines.length - 1];
    if (last && last.page === it.page && Math.abs(last.y - it.y) <= tol) last.items.push(it);
    else lines.push({ page: it.page, y: it.y, items: [it] });
  }
  for (const l of lines) l.items.sort((a, b) => a.x - b.x);
  return lines;
}

const lineText = (l: PdfLine) => l.items.map((i) => i.str.trim()).join(" ");

/** Merge words that sit close together into one cell ("Trans." + "Date" → "Trans. Date"). */
function mergeCells(items: PdfTextItem[], gap = 8): { text: string; start: number; end: number }[] {
  const cells: { text: string; start: number; end: number }[] = [];
  for (const it of items) {
    const last = cells[cells.length - 1];
    if (last && it.x - last.end <= gap) {
      last.text += ` ${it.str.trim()}`;
      last.end = Math.max(last.end, it.x + it.w);
    } else cells.push({ text: it.str.trim(), start: it.x, end: it.x + it.w });
  }
  return cells;
}

export function isHeaderLine(l: PdfLine): boolean {
  const t = lineText(l);
  return HEADER_DATE.test(t) && HEADER_MONEY.test(t) && HEADER_TEXT.test(t) && t.length < 240;
}

interface Column {
  name: string;
  left: number;
  right: number;
  center: number;
  numeric: boolean;
}

function columnsFrom(header: PdfLine): Column[] {
  const cells = mergeCells(header.items);
  return cells.map((c, i) => ({
    name: c.text,
    left: i === 0 ? -Infinity : (cells[i - 1].end + c.start) / 2,
    right: i === cells.length - 1 ? Infinity : (c.end + cells[i + 1].start) / 2,
    center: (c.start + c.end) / 2,
    numeric: NUMERIC_COL.test(c.text),
  }));
}

function overlap(a0: number, a1: number, b0: number, b1: number) {
  return Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
}

/** Pick the column an item belongs to. Words never land in money columns (except sub-header units). */
function columnFor(it: PdfTextItem, cols: Column[], allowTextInNumeric = false): number {
  const isMoney = MONEY_TOKEN.test(it.str.trim());
  let best = -1;
  let bestScore = -Infinity;
  cols.forEach((c, i) => {
    if (!allowTextInNumeric && c.numeric && !isMoney) return;
    const ov = overlap(it.x, it.x + Math.max(it.w, 1), c.left, c.right);
    const score = ov * 1000 - Math.abs(it.x + it.w / 2 - c.center);
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}

const TIME_ONLY = /^\d{1,2}:\d{2}(?::\d{2})?(?:\s?[AP]M)?$/i;
// Where a wrapped narration continues: real description columns first, then payee-like ones, "Reference" last.
const TEXT_COL_PREFS = [/narration|description|details|remarks|particulars|memo/i, /payee|beneficiary|transaction/i, /reference/i];

const NOISE = /^(page\s*\d+(\s*of\s*\d+)?|opening balance|closing balance|balance b\/f|balance c\/f|total|sub\s*total|brought forward|carried forward)\b/i;

/** Rows for a statement with a header line: [header, ...data rows]. Null when no header is found. */
export function headerTableRows(lines: PdfLine[]): string[][] | null {
  const hIdx = lines.findIndex(isHeaderLine);
  if (hIdx < 0) return null;
  const headerLine = lines[hIdx];
  const cols = columnsFrom(headerLine);
  const dateCol = cols.findIndex((c) => HEADER_DATE.test(c.name));
  const textCol = TEXT_COL_PREFS.map((re) => cols.findIndex((c) => !c.numeric && re.test(c.name))).find((i) => i >= 0) ?? -1;
  const headerSig = lineText(headerLine).toLowerCase();
  const rows: string[][] = [cols.map((c) => c.name)];
  let lastRow: { page: number; y: number } | null = null;
  let startAt = hIdx + 1;

  // Two-line column headers like "Debit/Credit\n(USD)": merge currency unit labels onto the header row.
  const sub = lines[startAt];
  if (sub && sub.page === headerLine.page && headerLine.y - sub.y <= 18 && sub.items.some((it) => SUBHEADER_UNIT.test(it.str.trim()))) {
    const subHasDate = sub.items.some((it) => parseDate(it.str) !== null);
    const subHasMoney = sub.items.some((it) => MONEY_TOKEN.test(it.str.trim()));
    if (!subHasDate && !subHasMoney) {
      for (const it of sub.items) {
        const tok = it.str.trim();
        if (!SUBHEADER_UNIT.test(tok)) continue;
        const ci = columnFor(it, cols, true);
        if (ci >= 0 && !rows[0][ci].includes(tok)) {
          rows[0][ci] = `${rows[0][ci]} ${tok}`.trim();
          cols[ci].name = rows[0][ci];
        }
      }
      startAt++;
    }
  }

  for (const l of lines.slice(startAt)) {
    const t = lineText(l);
    if (t.toLowerCase() === headerSig || isHeaderLine(l)) continue; // header repeated on later pages
    if (NOISE.test(t)) continue;
    const cells: string[] = cols.map(() => "");
    for (const it of l.items) {
      const ci = columnFor(it, cols);
      if (ci >= 0) cells[ci] = cells[ci] ? `${cells[ci]} ${it.str.trim()}` : it.str.trim();
    }
    const hasDate = dateCol >= 0 && parseDate(cells[dateCol]) !== null;
    const hasMoney = cols.some((c, i) => c.numeric && cells[i] && parseAmount(cells[i]) !== null);
    const prev = rows.length > 1 ? rows[rows.length - 1] : null;
    if (!hasDate && !hasMoney) {
      // A wrapped narration line, right under the row above: text in the narration
      // column, optionally beside the time half of a two-line "date / time" cell.
      // Anything else (footers, disclaimers, totals) is dropped.
      const onlyText = textCol >= 0 && cells.every((c, i) => !c || i === textCol || TIME_ONLY.test(c));
      const close = lastRow !== null && lastRow.page === l.page && lastRow.y - l.y <= 22;
      if (prev && onlyText && close) {
        if (cells[textCol]) prev[textCol] = `${prev[textCol]} ${cells[textCol]}`.trim();
        lastRow = { page: l.page, y: l.y };
      }
      continue;
    }
    rows.push(cells);
    lastRow = { page: l.page, y: l.y };
  }
  return rows;
}

/**
 * Fallback for statements without a recognisable header: every line that starts
 * with a date and ends with "amount balance". A line is a credit when the balance
 * rose by the amount (or the amount says CR).
 */
export function balanceDeltaRows(lines: PdfLine[]): string[][] {
  const rows: string[][] = [["Date", "Description", "Credit"]];
  let prevBalance: number | null = null;
  for (const l of lines) {
    const tokens = l.items.map((i) => i.str.trim()).filter(Boolean);
    if (!tokens.length) continue;
    const date = parseDate(tokens.slice(0, 3).join(" "));
    const money = tokens.map((t, i) => ({ t, i })).filter(({ t }) => MONEY_TOKEN.test(t) && /\d[.,]\d|\d{4,}|[$£€₦]|USD|GBP|EUR/i.test(t));
    if (!date || money.length < 2) {
      if (/balance/i.test(tokens.join(" ")) && money.length) prevBalance = parseAmount(money[money.length - 1].t);
      continue;
    }
    const balance = parseAmount(money[money.length - 1].t);
    const amountTok = money[money.length - 2].t;
    const amount = parseAmount(amountTok.replace(/\s?(CR|DR)$/i, ""));
    if (balance == null || amount == null) continue;
    const firstMoney = money[0].i;
    const desc = tokens
      .slice(0, firstMoney)
      .filter((t) => !parseDate(t))
      .join(" ")
      .replace(/^\d{1,2}[-/ ][A-Za-z]{3}[-/ ]\d{2,4}\s*/, "")
      .trim();
    let isCredit: boolean | null = /CR$/i.test(amountTok) ? true : /DR$/i.test(amountTok) ? false : null;
    if (isCredit === null && prevBalance !== null) {
      if (Math.abs(prevBalance + Math.abs(amount) - balance) < 0.01) isCredit = true;
      else if (Math.abs(prevBalance - Math.abs(amount) - balance) < 0.01) isCredit = false;
    }
    if (isCredit === null) {
      if (/^\+/.test(amountTok.trim())) isCredit = true;
      else if (/^-|\(.*\)/.test(amountTok.trim())) isCredit = false;
    }
    prevBalance = balance;
    rows.push([date, desc || "(no description)", isCredit ? String(Math.abs(amount)) : ""]);
  }
  return rows;
}

/** Best-effort table from a statement PDF's text, plus preamble lines above the table (currency, period). */
export function pdfItemsToRows(items: PdfTextItem[]): { rows: string[][]; method: "header" | "balance"; preamble: string[] } {
  const lines = itemsToLines(items);
  const hIdx = lines.findIndex(isHeaderLine);
  const header = headerTableRows(lines);
  if (header && header.length > 1) {
    return { rows: header, method: "header", preamble: lines.slice(0, Math.min(hIdx, 25)).map(lineText) };
  }
  const firstDated = lines.findIndex((l) => {
    const tokens = l.items.map((i) => i.str.trim()).filter(Boolean);
    return (
      parseDate(tokens.slice(0, 3).join(" ")) !== null &&
      tokens.filter((t) => MONEY_TOKEN.test(t) && /\d[.,]\d|\d{4,}|[$£€₦]|USD|GBP|EUR/i.test(t)).length >= 2
    );
  });
  const preambleEnd = firstDated >= 0 ? Math.min(firstDated, 25) : Math.min(lines.length, 25);
  return { rows: balanceDeltaRows(lines), method: "balance", preamble: lines.slice(0, preambleEnd).map(lineText) };
}
