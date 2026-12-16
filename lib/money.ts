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

/** ₦6.4m, ₦9.95m, ₦850k, ₦9.5bn, ₦900 */
export function nairaShort(n: number): string {
  const a = Math.abs(n);
  const sign = n < 0 ? "−" : "";
  if (a >= 1_000_000_000) return `${sign}₦${short(a / 1_000_000_000)}bn`;
  if (a >= 1_000_000) return `${sign}₦${short(a / 1_000_000)}m`;
  if (a >= 1_000) return `${sign}₦${Math.round(a / 1_000)}k`;
  if (a > 0 && a < 1) return naira(n);
  return `${sign}₦${Math.round(a)}`;
}

export function percent(r: number, digits = 1): string {
  return `${(r * 100).toFixed(digits).replace(/\.0$/, "")}%`;
}

/**
 * Parse a money cell from a Nigerian bank export:
 * "NGN 250,000.00", "+₦50,000.00", "₦1,200", "(5,000.00)", "-5000", "" → number | null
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
  // A spreadsheet saved in a comma-decimal locale writes "35000,00". A thousands comma is always
  // followed by three digits, so one comma before exactly two digits can only be a decimal point.
  if (/^[+-]?\d+,\d{2}(?:\s*(?:CR|DR))?$/i.test(s)) s = s.replace(",", ".");
  s = s.replace(/[,\s]/g, "");
  if (s.startsWith("+")) {
    s = s.slice(1);
  } else if (s.startsWith("-")) {
    negative = true;
    s = s.slice(1);
  }
  if (s.endsWith("CR") || s.endsWith("cr")) s = s.slice(0, -2);
  if (s.endsWith("DR") || s.endsWith("dr")) {
    negative = true;
    s = s.slice(0, -2);
  }
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const v = Number(s);
  if (!Number.isFinite(v)) return null;
  return negative ? -v : v;
}

/** Turn a typed form value ("600,000", "600k", "1.2m") into naira. */
export function parseTypedAmount(raw: string): number {
  const s = raw.trim().toLowerCase().replace(/[₦,\s]/g, "").replace(/^ngn/, "");
  if (!s) return 0;
  const m = s.match(/^(\d+(?:\.\d+)?)(k|m)?$/);
  if (!m) return 0;
  const base = Number(m[1]);
  const mult = m[2] === "m" ? 1_000_000 : m[2] === "k" ? 1_000 : 1;
  return Math.round(base * mult);
}
