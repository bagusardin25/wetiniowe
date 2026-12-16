import { parseAmount } from "./money";
import { daysBetween, TAX_YEAR } from "./tax";
import type { ParseResult, StatementPeriod, Txn } from "./types";
import { excelSerialToISO, readSpreadsheetRows } from "./xlsx";

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

const pad = (n: number) => String(n).padStart(2, "0");

function validISO(y: number, m: number, d: number): string | null {
  if (y < 100) y += 2000;
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 2000 || y > 2100) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

/** Parse dates as Nigerian banks write them. Numeric dates are day-first. */
export function parseDate(raw: string): string | null {
  const s = raw.trim();
  let m = s.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/); // 2026-03-14
  if (m) return validISO(+m[1], +m[2], +m[3]);
  m = s.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/); // 14/03/2026
  if (m) return validISO(+m[3], +m[2], +m[1]);
  m = s.match(/(\d{1,2})(?:st|nd|rd|th)?[-\s]([A-Za-z]{3,9})[-\s,]+(\d{2,4})/i); // 14-Mar-2026, 14th March 2026
  if (m && monthOf(m[2])) return validISO(+m[3], monthOf(m[2]), +m[1]);
  m = s.match(/([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{2,4})/i); // Mar 14, 2026
  if (m && monthOf(m[1])) return validISO(+m[3], monthOf(m[1]), +m[2]);
  return null;
}

function parseCellDate(raw: string, fromExcel: boolean): string | null {
  const parsed = parseDate(raw);
  if (parsed) return parsed;
  if (fromExcel) {
    const trimmed = raw.trim();
    if (/^\d{5}(?:\.\d+)?$/.test(trimmed)) {
      return excelSerialToISO(Number(trimmed));
    }
  }
  return null;
}

function monthOf(name: string): number {
  const n = name.toLowerCase();
  return MONTHS[n.slice(0, 4)] ?? MONTHS[n.slice(0, 3)] ?? 0;
}

/** Minimal RFC-4180-style CSV parser with delimiter detection (, ; tab). */
export function parseCSV(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, "");
  const firstLines = text.split(/\r?\n/).slice(0, 20).join("\n");
  const counts = { ",": 0, ";": 0, "\t": 0 } as Record<string, number>;
  for (const ch of firstLines) if (ch in counts) counts[ch]++;
  const delim = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else inQuotes = false;
      } else cell += c;
    } else if (c === '"') inQuotes = true;
    else if (c === delim) {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

type Cols = {
  date: number;
  narration: number;
  counterparty: number;
  credit: number;
  debit: number;
  amount: number;
  type: number;
};

function findColumns(header: string[]): Cols | null {
  const h = header.map((c) => c.trim().toLowerCase());
  const idx = (re: RegExp, not?: RegExp) => h.findIndex((c) => re.test(c) && !(not && not.test(c)));
  let date = idx(/trans.*date|txn.*date|tran.*date|posting.*date/);
  if (date < 0) date = idx(/date/);
  // Prefer real description columns; "Reference" usually holds a code, so it is the last resort.
  const narration =
    [/narration|description|details|remarks|particulars|memo/, /to\s*\/?\s*from|sender|payer|payee|beneficiary|counterparty/, /reference/]
      .map((re) => idx(re))
      .find((i) => i >= 0) ?? -1;
  // Separate sender/counterparty column (e.g. Kuda "To / From" alongside "Description").
  const counterparty = h.findIndex(
    (c, i) => i !== narration && /to\s*\/?\s*from|from\s*\/?\s*to|sender|payer|payee|beneficiary|counterparty/.test(c),
  );
  const credit = idx(/credit|deposit|money\s*in|lodg|inflow|\bcr\b/, /card|debit\/credit|dr\/cr|cr\/dr/);
  const debit = idx(/debit|withdraw|money\s*out|outflow|\bdr\b/, /dr\/cr|cr\/dr|debit\/credit/);
  let amount = idx(/^(?:trans(?:action)?|txn)?\s*(?:amount|amt)(?:\s*\((?:ngn|₦|naira|usd|us\$|\$|gbp|£|eur|€)\))?$/);
  let type = idx(/^(type|dr\/cr|cr\/dr|direction|debit\/credit|transaction type|posting type)$/);
  // Wallet apps (e.g. OPay) print one signed column, "Debit/Credit (₦)": +5,000.00 in, -2,000.00 out.
  // With no separate Credit or Amount column, that column holds the amounts, not a type label.
  const signedCol = idx(/^(debit\s*\/\s*credit|credit\s*\/\s*debit|dr\s*\/\s*cr|cr\s*\/\s*dr)(?:\s*\((?:ngn|₦|n|naira)\))?$/);
  if (credit < 0 && amount < 0 && signedCol >= 0) {
    amount = signedCol;
    if (type === signedCol) type = -1;
  }
  if (date < 0 || narration < 0) return null;
  if (credit < 0 && amount < 0) return null;
  return { date, narration, counterparty, credit, debit, amount, type };
}

function combineNarration(narration: string, counterparty: string): string {
  const n = narration.replace(/\s+/g, " ").trim();
  const c = counterparty.replace(/\s+/g, " ").trim();
  if (!c) return n || "(no description)";
  if (!n) return c;
  if (n.toUpperCase().includes(c.toUpperCase())) return n;
  if (c.toUpperCase().includes(n.toUpperCase())) return c;
  return `${c} — ${n}`;
}

/** The dates a list of lines covers, in calendar months (at least 1, at most 12). */
export function periodOf(txns: Txn[]): StatementPeriod | null {
  const dates = txns.map((t) => t.date).filter(Boolean).sort();
  if (!dates.length) return null;
  const from = dates[0];
  const to = dates[dates.length - 1];
  // Calendar months touched, inclusive (Jan 4 – Dec 12 = 12). Very short
  // statements fall back to days so one week is not counted as a month.
  const span = (+to.slice(0, 4) * 12 + +to.slice(5, 7)) - (+from.slice(0, 4) * 12 + +from.slice(5, 7)) + 1;
  const byDays = Math.round((daysBetween(from, to) + 1) / 30.44);
  const months = Math.min(12, Math.max(1, byDays < 2 ? Math.max(1, byDays) : span));
  return { from, to, months };
}

/** Keep the 2026 tax year when the statement spans other years. */
function focusTaxYear(txns: Txn[], warnings: string[]): Txn[] {
  const inYear = txns.filter((t) => t.date.startsWith(String(TAX_YEAR)));
  const dated = txns.filter((t) => t.date);
  if (inYear.length && inYear.length < dated.length) {
    warnings.push(`We kept the ${inYear.length} inflows from ${TAX_YEAR} and set aside ${dated.length - inYear.length} from other years.`);
    return txns.filter((t) => !t.date || t.date.startsWith(String(TAX_YEAR)));
  }
  if (dated.length && !inYear.length) {
    warnings.push(`This statement has no ${TAX_YEAR} transactions. The estimate below uses them anyway.`);
  }
  return txns;
}

/** Outflows follow the inflows: keep the tax year when the statement spans others. */
function outflowsInYear(outflows: Txn[]): Txn[] {
  const y = String(TAX_YEAR);
  return outflows.some((t) => t.date.startsWith(y)) ? outflows.filter((t) => !t.date || t.date.startsWith(y)) : outflows;
}

const FOREIGN: [RegExp, string][] = [
  [/\b(USD|US\s?DOLLARS?|DOLLARS?)\b|US\$|\$/i, "USD"],
  [/\b(GBP|POUNDS?\s?STERLING|POUNDS?)\b|£/i, "GBP"],
  [/\b(EUR|EUROS?)\b|€/i, "EUR"],
];

/**
 * The statement's currency, from a "Currency: USD" line, an "Amount (USD)" header or
 * "$" in the amount cells. Only the part above the table and the header are read, so a
 * naira statement that mentions dollars in a narration stays naira. null = naira.
 */
export function detectCurrency(rows: string[][], headerAt: number, amountCols: number[]): string | null {
  const above = rows.slice(0, Math.max(0, headerAt + 1)).map((r) => r.join(" "));
  const declared = above.join(" \n ").match(/currenc(?:y|ies)\W{0,3}(?:code)?\W{0,3}([A-Z]{3})\b/i);
  if (declared) return declared[1].toUpperCase() === "NGN" ? null : declared[1].toUpperCase();
  const header = rows[headerAt]?.join(" ") ?? "";
  if (/\b(NGN|NAIRA)\b|₦/i.test(header)) return null;
  for (const [re, code] of FOREIGN) if (re.test(header)) return code;
  const cells = rows
    .slice(headerAt + 1, headerAt + 15)
    .flatMap((r) => amountCols.filter((c) => c >= 0).map((c) => r[c] ?? ""))
    .join(" ");
  if (/₦|NGN/i.test(cells)) return null;
  if (/\$/.test(cells)) return "USD";
  if (/£/.test(cells)) return "GBP";
  if (/€/.test(cells)) return "EUR";
  const preamble = above.slice(0, -1).join(" ");
  if (/\b(NGN|NAIRA)\b|₦/i.test(preamble)) return null;
  for (const [re, code] of FOREIGN) if (/\b(account|balance|statement)\b/i.test(preamble) && re.test(preamble)) return code;
  return null;
}

/** Turn a foreign-currency statement into naira at the rate the user gives (₦ per unit). */
export function convertToNaira(parsed: ParseResult, rate: number): ParseResult {
  const conv = (t: Txn): Txn => ({ ...t, amount: Math.round(t.amount * rate * 100) / 100 });
  return { ...parsed, txns: parsed.txns.map(conv), outflows: parsed.outflows.map(conv), currency: undefined };
}

/** Shared table extractor used by CSV, .xlsx, and HTML-table .xls statements. */
export function parseStatementRows(rows: string[][], opts?: { fromExcel?: boolean }): ParseResult {
  const fromExcel = opts?.fromExcel ?? false;
  const warnings: string[] = [];
  let headerAt = -1;
  let cols: Cols | null = null;
  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    cols = findColumns(rows[i]);
    if (cols) {
      headerAt = i;
      break;
    }
  }
  if (!cols) {
    return {
      txns: [],
      outflows: [],
      period: null,
      skippedDebits: 0,
      warnings: ["We couldn't find a date, description and credit (or amount) column in this file."],
    };
  }
  const c = cols;
  let skippedDebits = 0;
  let txns: Txn[] = [];
  const outflows: Txn[] = [];
  rows.slice(headerAt + 1).forEach((r, i) => {
    const date = parseCellDate(r[c.date] ?? "", fromExcel) ?? "";
    const narration = combineNarration(r[c.narration] ?? "", c.counterparty >= 0 ? (r[c.counterparty] ?? "") : "");
    let amount: number | null = null;
    let out: number | null = null;
    if (c.credit >= 0) {
      amount = parseAmount(r[c.credit]);
      if (amount != null && amount < 0) amount = null;
      if (c.debit >= 0) {
        const d = parseAmount(r[c.debit]);
        if (d) out = Math.abs(d);
      }
    } else if (c.amount >= 0) {
      const v = parseAmount(r[c.amount]);
      const t = c.type >= 0 ? (r[c.type] ?? "").toLowerCase() : "";
      if (v != null) {
        if (t) {
          amount = /cr|credit|in/.test(t) && !/dr|debit|out/.test(t) ? Math.abs(v) : null;
          if (amount == null && /dr|debit|out/.test(t)) out = Math.abs(v);
        } else {
          amount = v > 0 ? v : null;
          if (v < 0) out = -v;
        }
      }
    }
    if (amount == null || amount === 0) {
      if (!date && narration === "(no description)") return; // footer or blank row
      skippedDebits++;
      if (out && date) outflows.push({ id: `d${i + 1}`, date, narration, amount: out });
      return;
    }
    txns.push({ id: `c${i + 1}`, date, narration, amount });
  });
  const currency = detectCurrency(rows, headerAt, [c.credit, c.debit, c.amount]);
  if (!txns.length) warnings.push("We found the columns but no money coming in.");
  txns = focusTaxYear(txns, warnings);
  const kept = outflowsInYear(outflows);
  return {
    txns,
    outflows: kept,
    // With no money in, the money out still says which months the statement covers.
    period: periodOf(txns.length ? txns : kept),
    skippedDebits,
    warnings,
    ...(currency ? { currency } : {}),
  };
}

export function parseStatementCSV(text: string): ParseResult {
  return parseStatementRows(parseCSV(text));
}

export async function parseStatementSpreadsheet(buffer: ArrayBuffer): Promise<ParseResult> {
  const { rows, fromExcel } = await readSpreadsheetRows(buffer);
  return parseStatementRows(rows, { fromExcel });
}

const CREDIT_RE = /\b(credit(?:ed)?|cr\b|received|money\s*in|inflow|deposit(?:ed)?)/i;
const DEBIT_RE = /\b(debit(?:ed)?|dr\b|sent|withdrawal|money\s*out|outflow|purchase|airtime)/i;

const HAS_AMOUNT = /(?:amt|amount)\s*:?\s*(?:NGN|₦|N)?\s*[\d,]+|(?:NGN|₦|\bN(?=\s*\d))\s?[\d,]+|\b\d{1,3}(?:,\d{3})+(?:\.\d{2})?\b/i;

/**
 * Split pasted text into one block per alert. Alerts may be separated by blank lines,
 * sit one per line, or mix both (a blank line here and there). A line without an
 * amount belongs to the alert before it (an SMS that wraps onto a second line).
 */
export function splitAlerts(text: string): string[] {
  const blocks: string[] = [];
  for (const para of text.trim().split(/\n\s*\n/)) {
    const lines = para.split(/\n/).map((l) => l.trim()).filter(Boolean);
    let current: string[] = [];
    let hasAmount = false;
    for (const line of lines) {
      const amt = HAS_AMOUNT.test(line);
      if (amt && hasAmount) {
        blocks.push(current.join(" "));
        current = [];
        hasAmount = false;
      }
      current.push(line);
      hasAmount ||= amt;
    }
    if (current.length) blocks.push(current.join(" "));
  }
  return blocks;
}

/** Parse pasted SMS / push alerts, however they are separated. */
export function parseAlerts(text: string): ParseResult {
  const blocks = splitAlerts(text);
  const warnings: string[] = [];
  let skippedDebits = 0;
  let debitAlerts = 0;
  let txns: Txn[] = [];
  const outflows: Txn[] = [];
  blocks.forEach((block, i) => {
    const b = block.replace(/\s+/g, " ").trim();
    if (!b) return;
    const cr = b.search(CREDIT_RE);
    const dr = b.search(DEBIT_RE);
    const plusInflow = /(?:^|\s)\+\s*(?:NGN|₦|N)?\s*\d/i.test(b);
    const isCredit = (cr >= 0 || plusInflow) && (dr < 0 || (cr >= 0 && cr < dr) || (plusInflow && dr < 0));
    const amtMatch =
      b.match(/(?:amt|amount)\s*:?\s*(?:NGN|₦|N)?\s*([\d,]+(?:\.\d{1,2})?)/i) ??
      b.match(/(?:NGN|₦|\bN(?=\s*\d))\s?([\d,]+(?:\.\d{1,2})?)/i) ??
      b.match(/\b(\d{1,3}(?:,\d{3})+(?:\.\d{2})?)\b/);
    const amount = amtMatch ? parseAmount(amtMatch[1]) : null;
    const descMatch =
      b.match(/(?:desc|narration|details|remark|description)\s*:?\s*(.+?)(?=\s+(?:date|bal|balance|avail|time|amt|acct)\b\s*:|$)/i) ??
      b.match(isCredit ? /\bfrom\s+(.+?)(?=\s+(?:on|at|date|bal|balance|ref)\b|[.]|$)/i : /\bto\s+(.+?)(?=\s+(?:on|at|date|bal|balance|ref)\b|[.]|$)/i);
    const narration = (descMatch ? descMatch[1] : b).replace(/\s+/g, " ").trim().slice(0, 120);
    const date = parseDate(b) ?? "";
    if (!isCredit || amount == null || amount <= 0) {
      if (amount != null) {
        skippedDebits++;
        if (dr >= 0) debitAlerts++;
        if (dr >= 0 && amount > 0 && date) outflows.push({ id: `o${i + 1}`, date, narration, amount });
      }
      return;
    }
    txns.push({ id: `a${i + 1}`, date, narration, amount });
  });
  // Say how many alerts were read, so a block we could not read never goes missing silently.
  const withAmount = blocks.filter((b) => HAS_AMOUNT.test(b)).length;
  const read = txns.length + debitAlerts;
  if (withAmount > read) warnings.push(`We read ${read} of ${withAmount} alerts. Check the others look like bank alerts.`);
  if (!txns.length) warnings.push("We couldn't find any credit alerts in that text.");
  txns = focusTaxYear(txns, warnings);
  const kept = outflowsInYear(outflows);
  const currency = /\b(USD|GBP|EUR)\b|\$|£|€/.test(text) && !/NGN|₦|\bN\d/.test(text) ? (text.match(/\b(USD|GBP|EUR)\b/)?.[1] ?? (/£/.test(text) ? "GBP" : /€/.test(text) ? "EUR" : "USD")) : null;
  return { txns, outflows: kept, period: periodOf(txns.length ? txns : kept), skippedDebits, warnings, ...(currency ? { currency } : {}) };
}
