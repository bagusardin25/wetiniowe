const fmt = new Intl.NumberFormat("en-NG", { maximumFractionDigits: 0 });

/** ₦1,234,567 */
export function naira(n: number): string {
  const sign = n < 0 ? "−" : "";
  return `${sign}₦${fmt.format(Math.round(Math.abs(n)))}`;
}

/** ₦6.4m, ₦850k, ₦900 */
export function nairaShort(n: number): string {
  const a = Math.abs(n);
  const sign = n < 0 ? "−" : "";
  if (a >= 1_000_000) {
    const m = a / 1_000_000;
    return `${sign}₦${m >= 100 ? Math.round(m) : m.toFixed(1).replace(/\.0$/, "")}m`;
  }
  if (a >= 1_000) return `${sign}₦${Math.round(a / 1_000)}k`;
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
  s = s.replace(/NGN|N(?=\s*\d)|₦|naira/gi, "").replace(/[,\s]/g, "");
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
