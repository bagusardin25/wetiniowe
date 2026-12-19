/**
 * Zero-dependency browser/Node reader for Nigerian bank Excel exports:
 * - Modern OpenXML (.xlsx): ZIP archive with DEFLATE via Web DecompressionStream
 * - HTML-table exports saved with .xls extension (common on GTBank/Access web portals)
 *
 * Runs 100% locally so bank statements never leave the user's device.
 */

const EOCD_SIG = 0x06054b50;
const CD_SIG = 0x02014b50;
const LFH_SIG = 0x04034b50;

// Built-in OOXML number format IDs that represent dates or date-times.
const BUILTIN_DATE_FMT_IDS = new Set([
  14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46, 47, 50, 51, 52, 53, 54, 55, 56,
  57, 58,
]);

const decoder = new TextDecoder("utf-8");

export type ExcelReadErrorCode = "legacy_xls" | "pdf" | "invalid_xlsx";

export class ExcelReadError extends Error {
  code: ExcelReadErrorCode;
  constructor(code: ExcelReadErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

interface ZipEntry {
  method: number;
  compressedSize: number;
  localOffset: number;
}

function findEOCD(bytes: Uint8Array, view: DataView): number {
  const minOffset = Math.max(0, bytes.length - 65_557);
  for (let i = bytes.length - 22; i >= minOffset; i--) {
    if (view.getUint32(i, true) === EOCD_SIG) return i;
  }
  return -1;
}

function readZipDirectory(bytes: Uint8Array): Map<string, ZipEntry> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const eocd = findEOCD(bytes, view);
  if (eocd < 0) throw new ExcelReadError("invalid_xlsx", "We couldn't read this Excel file. Is it a valid .xlsx export?");

  const entryCount = view.getUint16(eocd + 10, true);
  let pos = view.getUint32(eocd + 16, true);
  const entries = new Map<string, ZipEntry>();

  for (let i = 0; i < entryCount && pos + 46 <= bytes.length; i++) {
    if (view.getUint32(pos, true) !== CD_SIG) break;
    const method = view.getUint16(pos + 10, true);
    const compressedSize = view.getUint32(pos + 20, true);
    const nameLen = view.getUint16(pos + 28, true);
    const extraLen = view.getUint16(pos + 30, true);
    const commentLen = view.getUint16(pos + 32, true);
    const localOffset = view.getUint32(pos + 42, true);
    const name = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen)).replace(/^\/+/, "").toLowerCase();
    entries.set(name, { method, compressedSize, localOffset });
    pos += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

/** Largest unpacked part of an .xlsx we read (a year of statement lines is a few MB). */
const MAX_UNZIPPED = 60 * 1024 * 1024;

async function inflateRaw(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === "undefined") {
    throw new ExcelReadError(
      "invalid_xlsx",
      "Your browser doesn't support reading .xlsx files directly. Please save it as CSV and upload again.",
    );
  }
  const stream = new Blob([compressed as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  // A tiny file can unpack to gigabytes (a "zip bomb"): stop well before that.
  const reader = stream.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_UNZIPPED) {
      await reader.cancel();
      throw new ExcelReadError("invalid_xlsx", "This Excel file unpacks to far more than a bank statement. Please save it as CSV and upload again.");
    }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.byteLength;
  }
  return out;
}

async function readZipText(bytes: Uint8Array, entries: Map<string, ZipEntry>, path: string): Promise<string | null> {
  const entry = entries.get(path.replace(/^\/+/, "").toLowerCase());
  if (!entry) return null;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const off = entry.localOffset;
  if (off + 30 > bytes.length || view.getUint32(off, true) !== LFH_SIG) {
    throw new ExcelReadError("invalid_xlsx", "This Excel file looks damaged or incomplete.");
  }
  const nameLen = view.getUint16(off + 26, true);
  const extraLen = view.getUint16(off + 28, true);
  const dataStart = off + 30 + nameLen + extraLen;
  const payload = bytes.subarray(dataStart, dataStart + entry.compressedSize);

  if (entry.method === 0) return decoder.decode(payload);
  if (entry.method === 8) return decoder.decode(await inflateRaw(payload));
  throw new ExcelReadError("invalid_xlsx", "This Excel file uses an unsupported compression method. Save it as CSV instead.");
}

function decodeXmlEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, ent: string) => {
    const low = ent.toLowerCase();
    if (low === "amp") return "&";
    if (low === "lt") return "<";
    if (low === "gt") return ">";
    if (low === "quot") return '"';
    if (low === "apos") return "'";
    if (low.startsWith("#x")) {
      const cp = parseInt(low.slice(2), 16);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : "";
    }
    if (low.startsWith("#")) {
      const cp = parseInt(low.slice(1), 10);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : "";
    }
    return "";
  });
}

function getAttr(attrs: string, name: string): string | null {
  const re = new RegExp(`(?:^|\\s)(?:[a-z0-9_-]+:)?${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i");
  const m = attrs.match(re);
  return m ? decodeXmlEntities(m[1] ?? m[2] ?? "") : null;
}

function extractTextRuns(xmlFragment: string): string {
  let out = "";
  const re = /<(?:[a-z0-9_-]+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:[a-z0-9_-]+:)?t>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xmlFragment))) out += decodeXmlEntities(m[1]);
  return out;
}

function parseSharedStrings(xml: string | null): string[] {
  if (!xml) return [];
  const strings: string[] = [];
  const siRe = /<(?:[a-z0-9_-]+:)?si(?:\s[^>]*)?>([\s\S]*?)<\/(?:[a-z0-9_-]+:)?si>/gi;
  let m: RegExpExecArray | null;
  while ((m = siRe.exec(xml))) strings.push(extractTextRuns(m[1]));
  return strings;
}

function isDateFormatCode(code: string): boolean {
  // Remove quoted string literals, escaped chars, and bracketed locale/color blocks.
  const cleaned = code
    .replace(/"[^"]*"/g, "")
    .replace(/\\./g, "")
    .replace(/\[[^\]]*\]/g, "");
  return /[ymd]/i.test(cleaned);
}

function parseDateStyleIndices(stylesXml: string | null): Set<number> {
  const dateStyles = new Set<number>();
  if (!stylesXml) return dateStyles;

  const customDateFmtIds = new Set<number>();
  const numFmtRe = /<(?:[a-z0-9_-]+:)?numFmt\s+([^>]*?)\/?\s*>/gi;
  let m: RegExpExecArray | null;
  while ((m = numFmtRe.exec(stylesXml))) {
    const id = Number(getAttr(m[1], "numFmtId"));
    const code = getAttr(m[1], "formatCode") ?? "";
    if (Number.isFinite(id) && isDateFormatCode(code)) customDateFmtIds.add(id);
  }

  const cellXfsMatch = stylesXml.match(/<(?:[a-z0-9_-]+:)?cellXfs(?:\s[^>]*)?>([\s\S]*?)<\/(?:[a-z0-9_-]+:)?cellXfs>/i);
  if (!cellXfsMatch) return dateStyles;

  const xfRe = /<(?:[a-z0-9_-]+:)?xf\b([^>]*?)(?:\/>|>[\s\S]*?<\/(?:[a-z0-9_-]+:)?xf>)/gi;
  let idx = 0;
  while ((m = xfRe.exec(cellXfsMatch[1]))) {
    const numFmtId = Number(getAttr(m[1], "numFmtId"));
    if (BUILTIN_DATE_FMT_IDS.has(numFmtId) || customDateFmtIds.has(numFmtId)) {
      dateStyles.add(idx);
    }
    idx++;
  }
  return dateStyles;
}

/** Convert an Excel serial date number (e.g. 46023) to ISO yyyy-mm-dd. */
export function excelSerialToISO(serial: number, date1904 = false): string | null {
  if (!Number.isFinite(serial) || serial < 20_000 || serial > 80_000) return null;
  const epoch = date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30);
  const d = new Date(epoch + Math.floor(serial) * 86_400_000);
  const y = d.getUTCFullYear();
  if (y < 2000 || y > 2100) return null;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${y}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

function colRefToIndex(ref: string): number {
  const m = ref.match(/^([A-Z]+)/i);
  if (!m) return -1;
  let col = 0;
  for (const ch of m[1].toUpperCase()) col = col * 26 + (ch.charCodeAt(0) - 64);
  return col - 1;
}

function resolveFirstSheetPath(workbookXml: string | null, relsXml: string | null, entries: Map<string, ZipEntry>): string {
  if (workbookXml && relsXml) {
    const sheetMatch = workbookXml.match(/<(?:[a-z0-9_-]+:)?sheet\s+([^>]*?)\/?\s*>/i);
    const relId = sheetMatch ? getAttr(sheetMatch[1], "id") : null;
    if (relId) {
      const relRe = /<Relationship\s+([^>]*?)\/?\s*>/gi;
      let m: RegExpExecArray | null;
      while ((m = relRe.exec(relsXml))) {
        if (getAttr(m[1], "Id") === relId) {
          const target = getAttr(m[1], "Target");
          if (target) {
            const clean = target.replace(/^\/+/, "");
            return clean.toLowerCase().startsWith("xl/") ? clean : `xl/${clean}`;
          }
        }
      }
    }
  }
  if (entries.has("xl/worksheets/sheet1.xml")) return "xl/worksheets/sheet1.xml";
  for (const k of entries.keys()) {
    if (k.startsWith("xl/worksheets/") && k.endsWith(".xml")) return k;
  }
  throw new ExcelReadError("invalid_xlsx", "We couldn't find a worksheet inside this Excel file.");
}

function parseWorksheetRows(
  sheetXml: string,
  sharedStrings: string[],
  dateStyles: Set<number>,
  date1904: boolean,
): string[][] {
  const rows: string[][] = [];
  const rowRe = /<(?:[a-z0-9_-]+:)?row\b[^>]*>([\s\S]*?)<\/(?:[a-z0-9_-]+:)?row>/gi;
  const cellRe = /<(?:[a-z0-9_-]+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:[a-z0-9_-]+:)?c>)/gi;

  let rm: RegExpExecArray | null;
  while ((rm = rowRe.exec(sheetXml))) {
    const cells: string[] = [];
    let nextCol = 0;
    cellRe.lastIndex = 0;
    let cm: RegExpExecArray | null;
    while ((cm = cellRe.exec(rm[1]))) {
      const attrs = cm[1];
      const inner = cm[2] ?? "";
      const ref = getAttr(attrs, "r");
      const col = ref ? colRefToIndex(ref) : nextCol;
      const targetCol = col >= 0 ? col : nextCol;
      while (cells.length < targetCol) cells.push("");
      nextCol = targetCol + 1;

      const type = (getAttr(attrs, "t") ?? "").toLowerCase();
      const styleAttr = getAttr(attrs, "s");
      const styleIdx = styleAttr != null ? Number(styleAttr) : -1;

      let value = "";
      if (type === "inlinestr") {
        value = extractTextRuns(inner);
      } else {
        const vm = inner.match(/<(?:[a-z0-9_-]+:)?v(?:\s[^>]*)?>([\s\S]*?)<\/(?:[a-z0-9_-]+:)?v>/i);
        const raw = vm ? decodeXmlEntities(vm[1]).trim() : "";
        if (type === "s") {
          const si = Number(raw);
          value = Number.isInteger(si) && si >= 0 && si < sharedStrings.length ? sharedStrings[si] : "";
        } else if (type === "str" || type === "b" || type === "e") {
          value = raw;
        } else if (raw !== "") {
          const num = Number(raw);
          if (dateStyles.has(styleIdx) && Number.isFinite(num)) {
            value = excelSerialToISO(num, date1904) ?? raw;
          } else {
            value = raw;
          }
        }
      }
      cells[targetCol] = value;
    }
    if (cells.some((c) => c.trim() !== "")) rows.push(cells);
  }
  return rows;
}

/** Some bank web portals export an HTML <table> saved with a .xls extension. */
export function parseHtmlTableRows(html: string): string[][] {
  const rows: string[][] = [];
  const trRe = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  const tdRe = /<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi;
  let tr: RegExpExecArray | null;
  while ((tr = trRe.exec(html))) {
    const cells: string[] = [];
    tdRe.lastIndex = 0;
    let td: RegExpExecArray | null;
    while ((td = tdRe.exec(tr[1]))) {
      const stripped = td[1]
        .replace(/<br\s*\/?>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/gi, " ");
      cells.push(decodeXmlEntities(stripped).replace(/\s+/g, " ").trim());
    }
    if (cells.some((c) => c !== "")) rows.push(cells);
  }
  return rows;
}

/** Detect binary signatures and read rows from an .xlsx (or HTML-table .xls) buffer. */
export async function readSpreadsheetRows(buffer: ArrayBuffer): Promise<{ rows: string[][]; fromExcel: boolean }> {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 4) {
    throw new ExcelReadError("invalid_xlsx", "This file is empty.");
  }

  // PDF signature: "%PDF"
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    throw new ExcelReadError(
      "pdf",
      "This looks like a PDF file. Upload it directly as a PDF statement.",
    );
  }

  // Legacy binary Excel OLE2 compound file: D0 CF 11 E0
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) {
    throw new ExcelReadError(
      "legacy_xls",
      "This is an older binary .xls file. Open it in Excel or Google Sheets, save as .xlsx or .csv, and upload again.",
    );
  }

  // Standard ZIP / OpenXML (.xlsx): "PK\x03\x04"
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
    const entries = readZipDirectory(bytes);
    const [workbookXml, relsXml, sharedStringsXml, stylesXml] = await Promise.all([
      readZipText(bytes, entries, "xl/workbook.xml"),
      readZipText(bytes, entries, "xl/_rels/workbook.xml.rels"),
      readZipText(bytes, entries, "xl/sharedStrings.xml"),
      readZipText(bytes, entries, "xl/styles.xml"),
    ]);
    const sheetPath = resolveFirstSheetPath(workbookXml, relsXml, entries);
    const sheetXml = await readZipText(bytes, entries, sheetPath);
    if (!sheetXml) {
      throw new ExcelReadError("invalid_xlsx", "We couldn't read the first sheet in this Excel file.");
    }
    const date1904 = workbookXml ? /date1904\s*=\s*["'](?:1|true)["']/i.test(workbookXml) : false;
    const sharedStrings = parseSharedStrings(sharedStringsXml);
    const dateStyles = parseDateStyleIndices(stylesXml);
    const rows = parseWorksheetRows(sheetXml, sharedStrings, dateStyles, date1904);
    return { rows, fromExcel: true };
  }

  // Check if an internet banking portal exported an HTML table saved as .xls
  const text = decoder.decode(bytes);
  if (/<tr\b/i.test(text) && /<t[dh]\b/i.test(text)) {
    const rows = parseHtmlTableRows(text);
    if (rows.length) return { rows, fromExcel: false };
  }

  throw new ExcelReadError("invalid_xlsx", "We couldn't read that spreadsheet. Try exporting as .xlsx or .csv from your bank.");
}
