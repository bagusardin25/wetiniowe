// Files the user takes away: a CSV "tax pack" with every line and why it was counted,
// a calendar reminder for the filing deadline, and a WhatsApp share link.

import { REASON_LABEL } from "./classify";
import type { Estimate } from "./estimate";
import type { FoundGroup } from "./reliefs";
import { RELIEF_FIELD_LABEL } from "./reliefs";
import { FILING_DEADLINE, TAX_YEAR } from "./tax";
import type { ClassifiedTxn } from "./types";

const SOURCE_LABEL = { rule: "WetinIOwe rule", ai: "AI suggestion", user: "You" } as const;
const CATEGORY_LABEL = { income: "Income", not_income: "Not income", unsure: "Not confirmed (counted)" } as const;

/** Quote a CSV cell when it needs it. A leading = + - @ is neutralised so spreadsheets never run it as a formula. */
export function csvCell(v: string | number): string {
  let s = String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const row = (cells: (string | number)[]) => cells.map(csvCell).join(",");

/** Every inflow with its label and reason, the reliefs used, and the totals: proof for the return or an accountant. */
export function taxPackCSV(e: Estimate, txns: ClassifiedTxn[], found: FoundGroup[], foundOn: (key: string) => boolean, stateName: string): string {
  const r = e.result;
  const personalReliefs = r.reliefs.total - r.reliefs.businessExpenses;
  const lines: string[] = [
    row([`WetinIOwe tax pack, year of assessment ${TAX_YEAR} (Nigeria Tax Act 2025). Estimate only, not tax advice.`]),
    row(["State of residence", stateName]),
    row(["Money that came in", Math.round(e.totals.inflow)]),
    row(["Not income", Math.round(e.totals.notIncome)]),
    row(["Counts as income", Math.round(e.counted)]),
    ...(e.factor !== 1 ? [row([`Projected to 12 months from ${e.months}`, Math.round(e.counted * e.factor)])] : []),
    ...(e.paye ? [row(["PAYE added back to income", e.paye])] : []),
    ...(e.wht ? [row(["Withholding tax added back to income", e.wht])] : []),
    ...(e.cryptoCost ? [row(["Cost of crypto sold (only the gain is income)", e.cryptoCost])] : []),
    ...(e.grossIncome !== Math.round(e.counted) ? [row(["Gross income", e.grossIncome])] : []),
    ...(r.reliefs.businessExpenses > 0 ? [row(["Business and work costs", r.reliefs.businessExpenses])] : []),
    row(["Reliefs", r.reliefs.businessExpenses > 0 ? personalReliefs : r.reliefs.total]),
    row(["Taxable income", r.taxableIncome]),
    row(["Tax for the year", r.totalTax]),
    ...(e.paye ? [row(["PAYE already taken by employer", e.paye])] : []),
    ...(e.wht ? [row(["Withholding tax credit", e.wht])] : []),
    ...(e.paye || e.wht ? [row(["Left to pay", e.toPay])] : []),
    row(["Filing deadline", FILING_DEADLINE]),
    "",
    row(["Date", "Account", "Narration", "Amount (NGN)", "Label", "Reason", "Decided by", "Why"]),
    ...[...txns]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((t) =>
        row([t.date, t.account ?? "", t.narration, t.amount, CATEGORY_LABEL[t.category], REASON_LABEL[t.reason], SOURCE_LABEL[t.source], t.explanation]),
      ),
  ];
  const used = found.filter((g) => foundOn(g.key));
  if (used.length) {
    lines.push("", row(["Reliefs found in money out", "", "Payee", "Amount (NGN)", "Relief", "Payments", "Counted for the year"]));
    for (const g of used) {
      lines.push(row(["", "", g.label, g.total, RELIEF_FIELD_LABEL[g.field], g.lines.length, g.annual]));
    }
  }
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

const icsText = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");

/** All-day reminder on the filing deadline, with alerts one month and one week before. */
export function deadlineICS(opts: { irs: string; taxDue: number; setAside: number; now?: Date }): string {
  const day = FILING_DEADLINE.replace(/-/g, "");
  const next = new Date(Date.UTC(+day.slice(0, 4), +day.slice(4, 6) - 1, +day.slice(6, 8) + 1)).toISOString().slice(0, 10).replace(/-/g, "");
  const stamp = (opts.now ?? new Date()).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const money = (n: number) => `NGN ${Math.round(n).toLocaleString("en-NG")}`;
  const desc = [
    `File your ${TAX_YEAR} self-assessment return with ${opts.irs}, even if you owe nothing (NTAA 2025, s. 13). Late filing costs NGN 100,000, then NGN 50,000 a month (s. 101).`,
    opts.taxDue > 0 ? `WetinIOwe estimate: ${money(opts.taxDue)} (set aside ${money(opts.setAside)} a month).` : "WetinIOwe estimate: nothing to pay.",
    "Estimate only, not tax advice. https://wetiniowe.vercel.app",
  ].join("\n");
  const alarm = (trigger: string) => ["BEGIN:VALARM", "ACTION:DISPLAY", `TRIGGER:${trigger}`, `DESCRIPTION:${icsText("File your 2026 tax return")}`, "END:VALARM"];
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//WetinIOwe//Tax deadline//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:wetiniowe-${TAX_YEAR}-return@wetiniowe.vercel.app`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${day}`,
    `DTEND;VALUE=DATE:${next}`,
    `SUMMARY:${icsText(`File my ${TAX_YEAR} tax return (deadline)`)}`,
    `DESCRIPTION:${icsText(desc)}`,
    ...alarm("-P30D"),
    ...alarm("-P7D"),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(foldICS)
    .join("\r\n");
}

/** RFC 5545 §3.1: lines longer than 75 octets continue on the next line after a space. */
function foldICS(line: string): string {
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  for (const ch of line) {
    const size = new TextEncoder().encode(ch).length;
    if (bytes + size > (parts.length ? 74 : 75)) {
      parts.push(current);
      current = "";
      bytes = 0;
    }
    current += ch;
    bytes += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

/** wa.me link with a message that never includes naira amounts when the user hid them. */
export function whatsappShareUrl(opts: { countsShare: number; mythCost: number; hideAmounts: boolean; site: string; pidgin?: boolean }): string {
  const pct = `${Math.round(opts.countsShare * 100)}%`;
  const amount = `₦${Math.round(opts.mythCost).toLocaleString("en-NG")}`;
  const showMyth = !opts.hideAmounts && opts.mythCost > 0;
  const text = opts.pidgin
    ? `My inflow no be my income: na only ${pct} of the money wey enter my account dey count for 2026 tax.${showMyth ? ` The "every transfer get tax" lie for don cost me ${amount}.` : ""} Check your own before 31 March 2027: https://${opts.site}`
    : `My inflow no be my income: only ${pct} of the money that entered my account counts for 2026 tax.${showMyth ? ` The "every transfer is taxed" myth would have cost me ${amount}.` : ""} Check yours before 31 March 2027: https://${opts.site}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/** Save text as a file from the browser. */
export function downloadText(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
