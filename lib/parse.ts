import { MAX_LINE_AMOUNT, parseAmount } from "./money";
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
  if (m < 1 || m > 12 || d < 1 || y < 2000 || y > 2100) return null;
  // A real calendar day: 31 Feb or 29 Feb 2026 round-trips to a different date.
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

const NUMERIC_DATE = /(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/;

/**
 * Parse dates as Nigerian banks write them. Numeric dates are day-first unless the
 * file shows it is month-first (see dateOrderOf): "03/04/2026" is 3 April.
 */
export function parseDate(raw: string, monthFirst = false): string | null {
  const s = raw.trim();
  let m = s.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/); // 2026-03-14
  if (m) return validISO(+m[1], +m[2], +m[3]);
  m = s.match(NUMERIC_DATE); // 14/03/2026 (or 03/14/2026 in a month-first file)
  if (m) return monthFirst ? validISO(+m[3], +m[1], +m[2]) : validISO(+m[3], +m[2], +m[1]);
  m = s.match(/(\d{1,2})(?:st|nd|rd|th)?[-\s]([A-Za-z]{3,9})[-\s,]+(\d{2,4})/i); // 14-Mar-2026, 14th March 2026
  if (m && monthOf(m[2])) return validISO(+m[3], monthOf(m[2]), +m[1]);
  m = s.match(/([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{2,4})/i); // Mar 14, 2026
  if (m && monthOf(m[1])) return validISO(+m[3], monthOf(m[1]), +m[2]);
  return null;
}

/**
 * Day-first or month-first, from the whole date column: a first number above 12 ("14/03")
 * proves day-first; a second number above 12 ("03/14") with none of the first kind proves
 * month-first. With no proof either way, Nigerian day-first wins.
 */
export function dateOrderOf(cells: string[]): "dmy" | "mdy" {
  let dayFirst = 0;
  let monthFirst = 0;
  for (const c of cells) {
    if (/\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/.test(c)) continue;
    const m = c.match(NUMERIC_DATE);
    if (!m) continue;
    if (+m[1] > 12 && +m[2] <= 12) dayFirst++;
    else if (+m[2] > 12 && +m[1] <= 12) monthFirst++;
  }
  return monthFirst > 0 && dayFirst === 0 ? "mdy" : "dmy";
}

function parseCellDate(raw: string, fromExcel: boolean, monthFirst = false): string | null {
  const parsed = parseDate(raw, monthFirst);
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
    [/narration|description|details?|remarks?|particulars|memo/, /to\s*\/?\s*from|sender|payer|payee|beneficiary|counterparty/, /reference/]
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
  // Wallet apps (e.g. OPay) print one signed column, "Debit/Credit (₦)" or "(USD)": +5,000.00 in, -2,000.00 out.
  // With no separate Credit or Amount column, that column holds the amounts, not a type label.
  const signedCol = idx(/^(debit\s*\/\s*credit|credit\s*\/\s*debit|dr\s*\/\s*cr|cr\s*\/\s*dr)(?:\s*\((?:ngn|₦|n|naira|usd|us\$|\$|gbp|£|eur|€)\))?$/);
  if (credit < 0 && amount < 0 && signedCol >= 0) {
    amount = signedCol;
    if (type === signedCol) type = -1;
  }
  const moneyCol = credit >= 0 ? credit : amount;
  if (date < 0 || narration < 0 || moneyCol < 0) return null;
  if (date === narration || date === moneyCol || narration === moneyCol) return null;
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

function periodFromDates(from: string, to: string): StatementPeriod {
  const [a, b] = from <= to ? [from, to] : [to, from];
  // Calendar months touched (Jan 4 – Dec 12 = 12, since a statement's first and last
  // lines rarely sit on the 1st and the 31st), but never more than one month beyond the
  // days actually covered, so one week stays 1 month. One rule for every length: a day
  // more never moves the count by more than one (20 Jan – 5 Mar and 20 Jan – 7 Mar are both 3).
  const span = (+b.slice(0, 4) * 12 + +b.slice(5, 7)) - (+a.slice(0, 4) * 12 + +a.slice(5, 7)) + 1;
  const byDays = Math.ceil((daysBetween(a, b) + 1) / 30.44 - 0.1) + 1;
  const months = Math.min(12, span, Math.max(1, byDays));
  return { from: a, to: b, months };
}

/** The dates a list of lines covers, in calendar months (at least 1, at most 12). */
export function periodOf(txns: Txn[]): StatementPeriod | null {
  const dates = txns.map((t) => t.date).filter(Boolean).sort();
  if (!dates.length) return null;
  return periodFromDates(dates[0], dates[dates.length - 1]);
}

const DATE_TOKEN =
  /\b(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{2,4}|\d{1,2}(?:st|nd|rd|th)?[\s-]+[A-Za-z]{3,9}[\s,-]+\d{2,4}|[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{2,4})\b/g;

/** Read a declared date range ("Period: 01 Jan 2026 - 31 Dec 2026") from preamble lines. */
export function parsePreamblePeriod(lines: string[]): StatementPeriod | null {
  const yearStart = `${TAX_YEAR}-01-01`;
  const yearEnd = `${TAX_YEAR}-12-31`;
  for (const raw of lines) {
    if (!/\b(period|statement|from|date|range|between)\b/i.test(raw)) continue;
    const found = [...raw.matchAll(DATE_TOKEN)]
      .map((m) => parseDate(m[0]))
      .filter((d): d is string => !!d);
    if (found.length < 2) continue;
    let [from, to] = found[0] <= found[1] ? [found[0], found[1]] : [found[1], found[0]];
    if (from <= yearEnd && to >= yearStart) {
      if (from < yearStart) from = yearStart;
      if (to > yearEnd) to = yearEnd;
    }
    return periodFromDates(from, to);
  }
  return null;
}

function mergePeriods(preamble: StatementPeriod | null, inferred: StatementPeriod | null): StatementPeriod | null {
  if (!preamble) return inferred;
  if (!inferred) return preamble;
  const sameYear = preamble.from.slice(0, 4) === inferred.from.slice(0, 4) && preamble.to.slice(0, 4) === inferred.to.slice(0, 4);
  if (!sameYear) return inferred;
  const from = preamble.from < inferred.from ? preamble.from : inferred.from;
  const to = preamble.to > inferred.to ? preamble.to : inferred.to;
  return periodFromDates(from, to);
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
 * "$" / "USD" in the amount cells. Only the part above the table and the header are read,
 * so a naira statement that mentions dollars in a narration stays naira. null = naira.
 */
export function detectCurrency(rows: string[][], headerAt: number, amountCols: number[], preambleLines: string[] = []): string | null {
  const tableAbove = rows.slice(0, Math.max(0, headerAt + 1)).map((r) => r.join(" "));
  const above = [...preambleLines, ...tableAbove];
  const declared = above
    .join(" \n ")
    .match(/currenc(?:y|ies)\W{0,4}(?:code)?\W{0,4}(NGN|USD|GBP|EUR|CAD|AUD|CHF|ZAR|GHS|KES)\b/i);
  if (declared) return declared[1].toUpperCase() === "NGN" ? null : declared[1].toUpperCase();
  const header = rows[headerAt]?.join(" ") ?? "";
  if (/\b(NGN|NAIRA)\b|₦/i.test(header)) return null;
  for (const [re, code] of FOREIGN) if (re.test(header)) return code;
  const cells = rows
    .slice(headerAt + 1, headerAt + 15)
    .flatMap((r) => amountCols.filter((c) => c >= 0).map((c) => r[c] ?? ""))
    .join(" ");
  if (/₦|\bNGN\b/i.test(cells)) return null;
  if (/\$|\bUSD\b/i.test(cells)) return "USD";
  if (/£|\bGBP\b/i.test(cells)) return "GBP";
  if (/€|\bEUR\b/i.test(cells)) return "EUR";
  const preamble = [...preambleLines, ...tableAbove.slice(0, -1)].join(" ");
  if (/\b(NGN|NAIRA)\b|₦/i.test(preamble)) return null;
  for (const [re, code] of FOREIGN) {
    if (/\b(account|balance|statement|currency|domiciliary|wallet)\b/i.test(preamble) && re.test(preamble)) return code;
  }
  return null;
}

function currencyCode(token: string | undefined): string | null {
  if (!token) return null;
  const t = token.trim().toUpperCase();
  if (t === "USD" || t === "US$" || t === "$") return "USD";
  if (t === "GBP" || t === "£") return "GBP";
  if (t === "EUR" || t === "€") return "EUR";
  return null;
}

/**
 * Turn foreign-currency lines into naira at the rate(s) the user gives (₦ per unit).
 * Accepts one rate (for a single-currency statement) or a map per currency code (for mixed alerts).
 */
export function convertToNaira(parsed: ParseResult, rates: number | Record<string, number>): ParseResult {
  const rateFor = (code: string | undefined): number | null => {
    if (!code) return null;
    if (typeof rates === "number") return parsed.currency && code !== parsed.currency ? null : rates;
    const r = rates[code];
    return typeof r === "number" && Number.isFinite(r) && r > 0 ? r : null;
  };
  const conv = (t: Txn): Txn => {
    const code = t.currency ?? (parsed.mixedCurrency ? undefined : parsed.currency);
    const rate = rateFor(code);
    const next: Txn = { ...t };
    delete next.currency;
    return rate ? { ...next, amount: Math.round(t.amount * rate * 100) / 100 } : next;
  };
  return {
    ...parsed,
    txns: parsed.txns.map(conv),
    outflows: parsed.outflows.map(conv),
    currency: undefined,
    currencies: undefined,
    mixedCurrency: undefined,
  };
}

// Words a "Type" column uses for money in and money out, matched as whole words:
// "Online Purchase" holds "in" only inside "online", and is money out.
const TYPE_IN = new Set(["cr", "credit", "credited", "in", "inflow", "inward", "deposit", "deposited", "received", "receive", "lodgement", "lodgment", "c"]);
const TYPE_OUT = new Set([
  "dr", "debit", "debited", "out", "outflow", "outward", "withdrawal", "withdraw", "purchase", "payment", "charge", "charges", "fee", "fees",
  "maintenance", "funding", "airtime", "data", "bill", "bills", "levy", "vat", "stamp", "duty", "transfer-out", "sent", "d",
]);

function typeDirection(raw: string): "in" | "out" | null {
  const words = raw.toLowerCase().split(/[^a-z-]+/).filter(Boolean);
  if (words.some((w) => TYPE_OUT.has(w))) return "out";
  if (words.some((w) => TYPE_IN.has(w))) return "in";
  return null;
}

/** "NGN"/"₦" → naira, "$"/"USD" → USD, …; null when the cell names no currency. */
function cellCurrency(raw: string | undefined): string | null {
  if (!raw) return null;
  if (/₦|\bNGN\b|naira/i.test(raw)) return "NGN";
  if (/US\$|\$|\bUSD\b/i.test(raw)) return "USD";
  if (/£|\bGBP\b/i.test(raw)) return "GBP";
  if (/€|\bEUR\b/i.test(raw)) return "EUR";
  return null;
}

/** The account holder's name from the lines above the table ("Account Name: ADA OBI"). */
export function ownerOf(lines: string[]): string | null {
  for (const raw of lines) {
    const m = raw.match(/\b(?:account|acct|a\/c)\s*(?:holder|name)\s*[:,\-]?\s*([A-Za-z][A-Za-z'.-]*(?:[ ,]+[A-Za-z][A-Za-z'.-]*){1,3})/i);
    if (!m) continue;
    const name = m[1]
      .replace(/\b(?:account|acct|number|no|currency|period|statement|branch|address|type)\b.*$/i, "")
      .replace(/[\s,]+$/, "")
      .trim();
    if (name.split(/[\s,]+/).filter((w) => w.length >= 2).length >= 2) return name.toUpperCase();
  }
  return null;
}

function withoutCurrency(t: Txn): Txn {
  const next = { ...t };
  delete next.currency;
  return next;
}

function skippedNote(n: number, example: string | null): string {
  const what = n === 1 ? "1 line" : `${n} lines`;
  return example ? `We skipped ${what} we couldn't read, like "${example}".` : `We skipped ${what} we couldn't read.`;
}

/** Shared table extractor used by CSV, .xlsx, PDF, and HTML-table .xls statements. */
export function parseStatementRows(rows: string[][], opts?: { fromExcel?: boolean; preamble?: string[] }): ParseResult {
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
  const body = rows.slice(headerAt + 1);
  const monthFirst = dateOrderOf(body.map((r) => r[c.date] ?? "")) === "mdy";
  let skippedDebits = 0;
  let unreadable = 0;
  let unreadableExample: string | null = null;
  let duplicates = 0;
  const seenRows = new Set<string>();
  let txns: Txn[] = [];
  const outflows: Txn[] = [];
  const markUnreadable = (cell: string) => {
    unreadable++;
    unreadableExample ??= cell.trim().slice(0, 24) || null;
  };
  body.forEach((r, i) => {
    // The very same row twice (same date, words, amounts and balance) is one payment exported twice.
    const rowKey = r.map((x) => x.trim()).join("\u0001");
    if (seenRows.has(rowKey)) {
      duplicates++;
      return;
    }
    seenRows.add(rowKey);
    const dateCell = r[c.date] ?? "";
    const date = parseCellDate(dateCell, fromExcel, monthFirst) ?? "";
    const narration = combineNarration(r[c.narration] ?? "", c.counterparty >= 0 ? (r[c.counterparty] ?? "") : "");
    let amount: number | null = null;
    let out: number | null = null;
    let moneyCell = "";
    if (c.credit >= 0) {
      moneyCell = r[c.credit] ?? "";
      amount = parseAmount(moneyCell);
      if (amount != null && amount < 0) {
        // A minus in the money-in column is not money in: show it as skipped, never drop it silently.
        markUnreadable(moneyCell);
        amount = null;
      } else if (amount == null && moneyCell.trim() && !/^[-–—0.,\s]*$/.test(moneyCell)) markUnreadable(moneyCell);
      if (c.debit >= 0) {
        const d = parseAmount(r[c.debit]);
        if (d) out = Math.abs(d);
      }
    } else if (c.amount >= 0) {
      moneyCell = r[c.amount] ?? "";
      const v = parseAmount(moneyCell);
      const t = c.type >= 0 ? (r[c.type] ?? "").trim() : "";
      if (v == null) {
        if (moneyCell.trim() && !/^[-–—0.,\s]*$/.test(moneyCell)) markUnreadable(moneyCell);
      } else if (t) {
        const dir = typeDirection(t);
        if (dir === "in") amount = Math.abs(v);
        else if (dir === "out") out = Math.abs(v);
        else markUnreadable(t);
      } else {
        amount = v > 0 ? v : null;
        if (v < 0) out = -v;
      }
    }
    if (amount != null && amount > MAX_LINE_AMOUNT) {
      markUnreadable(moneyCell);
      amount = null;
    }
    if (amount == null || amount === 0) {
      if (!date && narration === "(no description)") return; // footer or blank row
      skippedDebits++;
      if (out && date) outflows.push({ id: `d${i + 1}`, date, narration, amount: out });
      return;
    }
    // Money in with a date we can't place ("13/13/2026", "31/02/26") can't be put in a tax year.
    if (!date && dateCell.trim()) {
      markUnreadable(dateCell);
      return;
    }
    const cur = cellCurrency(moneyCell);
    txns.push({ id: `c${i + 1}`, date, narration, amount, ...(cur && cur !== "NGN" ? { currency: cur } : {}) });
  });
  if (unreadable) warnings.push(skippedNote(unreadable, unreadableExample));
  if (duplicates) warnings.push(duplicates === 1 ? "We skipped 1 row that appears twice in the file." : `We skipped ${duplicates} rows that appear twice in the file.`);
  const preambleLines = [...(opts?.preamble ?? []), ...rows.slice(0, headerAt).map((r) => r.join(" "))];
  // The statement's own currency, from a "Currency: USD" line or an "Amount (USD)" header.
  const declared = detectCurrency(rows, headerAt, [], opts?.preamble);
  if (!txns.length) warnings.push("We found the columns but no money coming in.");
  txns = focusTaxYear(txns, warnings);
  const kept = outflowsInYear(outflows);
  const period = mergePeriods(parsePreamblePeriod(preambleLines), periodOf([...txns, ...kept]));
  const owner = ownerOf(preambleLines);
  // Lines marked "$1,200" in a naira file are tagged one by one, so a single dollar line never turns
  // the whole statement into dollars, and naira lines never get multiplied by a dollar rate.
  const tagged = txns.filter((t) => t.currency);
  let currencyInfo: Pick<ParseResult, "currency" | "currencies" | "mixedCurrency"> = {};
  if (declared && !tagged.some((t) => t.currency !== declared)) {
    txns = txns.map(withoutCurrency);
    currencyInfo = { currency: declared, currencies: [declared] };
  } else if (tagged.length) {
    if (declared) txns = txns.map((t) => (t.currency ? t : { ...t, currency: declared }));
    const currencies = [...new Set(txns.map((t) => t.currency).filter((x): x is string => !!x))];
    const hasNaira = txns.some((t) => !t.currency);
    const mixed = currencies.length > 1 || hasNaira;
    if (!mixed) txns = txns.map(withoutCurrency);
    currencyInfo = { currency: currencies[0], currencies, ...(mixed ? { mixedCurrency: true } : {}) };
  }
  return {
    txns,
    outflows: kept,
    period,
    skippedDebits,
    warnings,
    ...(owner ? { owner } : {}),
    ...currencyInfo,
  };
}

export function parseStatementCSV(text: string): ParseResult {
  return parseStatementRows(parseCSV(text));
}

export async function parseStatementSpreadsheet(buffer: ArrayBuffer): Promise<ParseResult> {
  const { rows, fromExcel } = await readSpreadsheetRows(buffer);
  return parseStatementRows(rows, { fromExcel });
}

// Wallet push notifications say it plainly: "You just got ₦60,000 from …", "… has landed in your account".
const CREDIT_RE = /\b(credit(?:ed)?|cr\b|received|money\s*in|inflow|deposit(?:ed)?|(?:just\s+)?got\s+(?=[₦$£€]|NGN|USD|GBP|EUR|N\s*\d|\d)|landed|sent\s+you|paid\s+you)/i;
const DEBIT_RE = /\b(debit(?:ed)?|dr\b|sent(?!\s+you)|withdrawal|money\s*out|outflow|purchase|airtime)/i;

// Labels that end an alert's description: "Desc: TRF FROM BOLA Avail Bal: …", "… CR Amt:350,000", "… DT:11/12/2026".
const ALERT_LABEL = String.raw`(?:avail(?:able)?\.?\s*bal(?:ance)?|ledger\s*bal(?:ance)?|cleared\s*bal(?:ance)?|bal(?:ance)?|(?:cr|dr)\s*amt|amt|amount|date|dt|time|acct|acc|ac|a\/c|txn|ref|reference|session\s*id)`;
const DESC_RE = new RegExp(String.raw`(?:\b(?:desc(?:ription)?|narration|narr|details|remarks?)\b\s*:?|\bdes\s*:)\s*(.+?)(?=\s+${ALERT_LABEL}\s*:|\s*$)`, "i");
const PARTY_END = String.raw`(?=\s+(?:on|at|date|bal|balance|ref|has|have|is|was|into|in\s+your|just|landed|via)\b|\s+${ALERT_LABEL}\s*:|[.]|$)`;
const FROM_RE = new RegExp(String.raw`\bfrom\s+(.+?)${PARTY_END}`, "i");
const TO_RE = new RegExp(String.raw`\bto\s+(.+?)${PARTY_END}`, "i");
const LABEL_VALUE_RE = new RegExp(String.raw`\b${ALERT_LABEL}\s*:\s*\S+(?:\s+(?:CR|DR|AM|PM)\b)?(?:\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*(?:AM|PM))?)?`, "gi");

// Bank SMS footers ("Dial *966# for quick airtime", "Never disclose your PIN") are not part of the payment,
// and words like "airtime" in them must not make a credit look like a debit.
const PROMO_RES = [
  /\b(?:dial|use|try)\s+\*\d{2,4}(?:\*\d+)*#[^.!]*[.!]?/gi,
  /\*\d{3,4}(?:\*\d+)*#[^.!]*[.!]?/g,
  /\b(?:never|do not|don't)\s+(?:disclose|share|give)\s+(?:your\s+)?(?:pin|otp|password|token|card details|bvn)[^.!]*[.!]?/gi,
  /\bthank(?:s| you) for (?:banking|choosing|using) [^.!]*[.!]?/gi,
  /\bdownload (?:the|our) [^.!]*\bapp\b[^.!]*[.!]?/gi,
];
function stripPromo(b: string): string {
  return PROMO_RES.reduce((acc, re) => acc.replace(re, " "), b).replace(/\s+/g, " ").trim();
}

/** "Avl Bal NGN1,350,000.00", "Bal: ₦120,450" anywhere in an alert's text. */
const BALANCE_IN_TEXT = /\b(?:av(?:ai)?l(?:able)?\.?\s*|a\/?|ledger\s*|cleared\s*|new\s*|closing\s*)?bal(?:ance)?\.?\s*:?\s*(?:NGN|₦|N)?\s*[\d,]+(?:\.\d{1,2})?(?:\s*(?:CR|DR))?/gi;

/** "Avail Bal: NGN120,450.00" is part of the alert above it, never the start of a new one. */
const BALANCE_LINE = /^(?:av(?:ai)?l(?:able)?\.?\s*bal(?:ance)?|a\/?bal|ledger\s*bal(?:ance)?|cleared\s*bal(?:ance)?|bal(?:ance)?|new\s*bal(?:ance)?)\b/i;

const HAS_AMOUNT =
  /(?:amt|amount)\s*:?\s*(?:NGN|USD|GBP|EUR|US\$|₦|\$|£|€|N(?=\s*\d))?\s*[\d,]+|(?:NGN|USD|GBP|EUR|US\$|₦|\$|£|€|\bN(?=\s*\d))\s?[\d,]+|\b\d{1,3}(?:,\d{3})+(?:\.\d{2})?\b/i;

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
      const amt = HAS_AMOUNT.test(line) && !BALANCE_LINE.test(line);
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
  // The same SMS pasted twice (same time, same balance, same words) is one payment, not two.
  const seen = new Set<string>();
  let duplicates = 0;
  const blocks = splitAlerts(text)
    .map((block) => stripPromo(block.replace(/\s+/g, " ").trim()))
    .filter((b) => {
      if (!b) return false;
      const key = b.toLowerCase();
      if (seen.has(key)) {
        duplicates++;
        return false;
      }
      seen.add(key);
      return true;
    });
  const warnings: string[] = [];
  if (duplicates) warnings.push(duplicates === 1 ? "We skipped 1 alert you pasted twice." : `We skipped ${duplicates} alerts you pasted twice.`);
  let skippedDebits = 0;
  let debitAlerts = 0;
  let tooBig = 0;
  let txns: Txn[] = [];
  const outflows: Txn[] = [];
  blocks.forEach((b, i) => {
    const cr = b.search(CREDIT_RE);
    const dr = b.search(DEBIT_RE);
    const plusInflow = /(?:^|\s)\+\s*(?:NGN|USD|GBP|EUR|US\$|₦|\$|£|€|N)?\s*\d/i.test(b);
    const isCredit = (cr >= 0 || plusInflow) && (dr < 0 || (cr >= 0 && cr < dr) || (plusInflow && dr < 0));
    const amtByLabel = b.match(
      /(?:amt|amount)\s*:?\s*(NGN|USD|GBP|EUR|US\$|₦|\$|£|€|N(?=\s*\d))?\s*([\d,]+(?:\.\d{1,2})?)(?:\s*(NGN|USD|GBP|EUR)\b)?/i,
    );
    const amtByCur = !amtByLabel
      ? b.match(/(NGN|USD|GBP|EUR|US\$|₦|\$|£|€|\bN(?=\s*\d))\s?([\d,]+(?:\.\d{1,2})?)/i)
      : null;
    const amtByNum = !amtByLabel && !amtByCur ? b.match(/\b(\d{1,3}(?:,\d{3})+(?:\.\d{2})?)(?:\s*(NGN|USD|GBP|EUR)\b)?/i) : null;
    const rawAmount = amtByLabel?.[2] ?? amtByCur?.[2] ?? amtByNum?.[1] ?? null;
    const lineCurrency = currencyCode(amtByLabel?.[1] ?? amtByLabel?.[3] ?? amtByCur?.[1] ?? amtByNum?.[2]);
    // "N-5,000" or "-₦5,000" is money out, whatever words sit around it.
    const signedOut = rawAmount ? new RegExp(String.raw`(?:(?:^|[\s:(])[-−](?:NGN|USD|GBP|EUR|US\$|₦|\$|£|€|N)?|(?:NGN|USD|GBP|EUR|US\$|₦|\$|£|€|\bN)\s?[-−])\s?` + rawAmount.replace(/[.$]/g, "\\$&"), "i").test(b) : false;
    const parsedAmount = rawAmount ? parseAmount(rawAmount) : null;
    const amount = parsedAmount != null && parsedAmount > MAX_LINE_AMOUNT ? null : parsedAmount;
    if (parsedAmount != null && parsedAmount > MAX_LINE_AMOUNT) tooBig++;
    const descMatch = b.match(DESC_RE) ?? b.match(isCredit ? FROM_RE : TO_RE);
    // No description label and no "from": drop the label:value pairs (Acct, Amt, Bal, Date…) and keep what is left.
    const leftover = b.replace(LABEL_VALUE_RE, " ").replace(/\s+/g, " ").trim();
    const narration =
      (descMatch ? descMatch[1] : leftover || "(no description)")
        // A balance written without a colon ("Avl Bal NGN1,350,000.00") is not part of what the money was for.
        .replace(BALANCE_IN_TEXT, " ")
        .replace(/\s+/g, " ")
        .replace(/[\s.,;:|-]+$/, "")
        .trim()
        .slice(0, 120) || "(no description)";
    const date = parseDate(b) ?? "";
    if (!isCredit || signedOut || amount == null || amount <= 0) {
      if (amount != null) {
        skippedDebits++;
        if (dr >= 0) debitAlerts++;
        if (dr >= 0 && amount > 0 && date) {
          outflows.push({ id: `o${i + 1}`, date, narration, amount, ...(lineCurrency ? { currency: lineCurrency } : {}) });
        }
      }
      return;
    }
    txns.push({ id: `a${i + 1}`, date, narration, amount, ...(lineCurrency ? { currency: lineCurrency } : {}) });
  });
  // Say how many alerts were read, so a block we could not read never goes missing silently.
  const withAmount = blocks.filter((b) => HAS_AMOUNT.test(b)).length;
  const read = txns.length + debitAlerts;
  if (withAmount > read) warnings.push(`We read ${read} of ${withAmount} alerts. Check the others look like bank alerts.`);
  if (tooBig) warnings.push(skippedNote(tooBig, null));
  if (!txns.length) warnings.push("We couldn't find any credit alerts in that text.");
  txns = focusTaxYear(txns, warnings);
  const kept = outflowsInYear(outflows);
  const allLines = [...txns, ...kept];
  const currencies = [...new Set(allLines.map((t) => t.currency).filter((c): c is string => !!c))];
  const hasNaira = allLines.some((t) => !t.currency);
  const mixedCurrency = currencies.length > 1 || (currencies.length === 1 && hasNaira);
  return {
    txns,
    outflows: kept,
    period: periodOf(allLines),
    skippedDebits,
    warnings,
    ...(currencies.length ? { currency: currencies[0], currencies, ...(mixedCurrency ? { mixedCurrency: true } : {}) } : {}),
  };
}
