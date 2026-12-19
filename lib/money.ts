const fmt = new Intl.NumberFormat("en-NG", { maximumFractionDigits: 0 });

const kobo = new Intl.NumberFormat("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** ₦1,234,567 (kobo only below ₦1, so ₦0.01 never shows as ₦0) */
export function naira(n: number): string {
  const sign = n < 0 ? "−" : "";
  const a = Math.abs(n);
  if (a > 0 && a < 0.995) return `${sign}₦${kobo.format(a)}`;
  return `${sign}₦${fmt.format(Math.round(a))}`;
}

/** Two decimals under 10, one under 100, none above; never rounds 9.95 down to 9.9. */
function short(x: number): string {
  const d = x < 10 ? 2 : x < 100 ? 1 : 0;
  const f = 10 ** d;
  const s = (Math.round(x * f) / f).toFixed(d);
  return d ? s.replace(/0+$/, "").replace(/\.$/, "") : s;
}

/** ₦6.4m, ₦9.95m, ₦850k, ₦9.5bn, ₦900. A figure that rounds up to the next unit takes it: ₦999,600 → ₦1m, never ₦1000k. */
export function nairaShort(n: number): string {
  const a = Math.abs(n);
  const sign = n < 0 ? "−" : "";
  if (a >= 999_500_000_000) return `${sign}₦${short(a / 1_000_000_000_000)}tn`;
  if (a >= 999_500_000) return `${sign}₦${short(a / 1_000_000_000)}bn`;
  if (a >= 999_500) return `${sign}₦${short(a / 1_000_000)}m`;
  if (a >= 999.5) return `${sign}₦${Math.round(a / 1_000)}k`;
  if (a > 0 && a < 1) return naira(n);
  return `${sign}₦${Math.round(a)}`;
}

export function percent(r: number, digits = 1): string {
  return `${(r * 100).toFixed(digits).replace(/\.0$/, "")}%`;
}

/** Larger than any personal statement line could be: a misread cell, not money. */
export const MAX_LINE_AMOUNT = 100_000_000_000;

/**
 * Parse a money cell from a Nigerian bank export:
 * "NGN 250,000.00", "+₦50,000.00", "₦1,200", "(5,000.00)", "-5000", "5,000.00 Cr", "" → number | null.
 * Comma-decimal exports work too: "35000,00", "5.000,00", "1 234,56".
 */
export function parseAmount(raw: string | undefined | null): number | null {
  if (raw == null) return null;
  let s = String(raw).trim();
  if (!s || s === "-" || s === "--") return null;
  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1);
  }
  s = s.replace(/NGN|USD|GBP|EUR|US\$|N(?=\s*\d)|₦|\$|£|€|naira/gi, "").trim();
  const suffix = s.match(/\s*(CR|DR)\.?$/i);
  if (suffix) {
    if (suffix[1].toUpperCase() === "DR") negative = true;
    s = s.slice(0, suffix.index).trim();
  }
  if (s.startsWith("+")) {
    s = s.slice(1).trim();
  } else if (s.startsWith("-") || s.startsWith("−")) {
    negative = true;
    s = s.slice(1).trim();
  }
  // Spaces only ever group thousands ("1 234 567").
  s = s.replace(/[\s\u00a0\u202f]/g, "");
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma >= 0 && lastDot >= 0) {
    // Both marks: the last one is the decimal point ("5.000,00" or "5,000.00").
    s = lastComma > lastDot ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (lastComma >= 0 && /^\d+,\d{2}$/.test(s)) {
    // One comma before exactly two digits ("35000,00") can only be a decimal point: thousands commas take three.
    s = s.replace(",", ".");
  } else {
    s = s.replace(/,/g, "");
  }
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const v = Number(s);
  if (!Number.isFinite(v)) return null;
  return negative ? -v : v;
}

/** Turn a typed form value ("600,000", "N600,000", "₦600k", "1.2m") into naira. Empty is 0; anything else unreadable is null. */
export function readTypedAmount(raw: string): number | null {
  const s = raw.trim().toLowerCase().replace(/[₦,\s]/g, "").replace(/^(?:ngn|n)(?=[\d.])/, "");
  if (!s) return 0;
  const m = s.match(/^(\d+(?:\.\d+)?|\.\d+)(k|m)?$/);
  if (!m) return null;
  const base = Number(m[1]);
  const mult = m[2] === "m" ? 1_000_000 : m[2] === "k" ? 1_000 : 1;
  return Math.round(base * mult);
}

/** Like readTypedAmount, but unreadable text counts as 0 (for places that only need a number). */
export function parseTypedAmount(raw: string): number {
  return readTypedAmount(raw) ?? 0;
}
