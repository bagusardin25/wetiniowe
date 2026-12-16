import { describe, expect, it } from "vitest";
import { classifyAll } from "./classify";
import { DEFAULT_DETAILS } from "./defaults";
import { estimate } from "./estimate";
import { csvCell, deadlineICS, taxPackCSV, whatsappShareUrl } from "./export";
import { detectReliefs } from "./reliefs";

describe("csvCell", () => {
  it("quotes commas and quotes, and defuses spreadsheet formulas", () => {
    expect(csvCell('PAYMENT, "LOGO"')).toBe('"PAYMENT, ""LOGO"""');
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell(-5)).toBe("-5");
  });
});

describe("taxPackCSV", () => {
  it("lists every line with its label and reason, and the reliefs found", () => {
    const txns = classifyAll([
      { id: "1", date: "2026-03-01", narration: "PAYONEER PAYOUT", amount: 1_000_000, account: "GTBank" },
      { id: "2", date: "2026-02-01", narration: "TRF FROM MUMMY UPKEEP", amount: 30_000 },
    ]);
    const found = detectReliefs([{ id: "o", date: "2026-02-02", narration: "RENT TO LANDLORD", amount: 600_000 }], null);
    const e = estimate(txns, { ...DEFAULT_DETAILS, annualRent: 600_000, projectToFullYear: false }, null);
    const csv = taxPackCSV(e, txns, found, () => true, "Lagos");
    const lines = csv.replace(/^﻿/, "").split("\r\n");
    expect(lines).toContain("Counts as income,1000000");
    expect(lines).toContain("2026-02-01,,TRF FROM MUMMY UPKEEP,30000,Not income,Family support / gift,WetinIOwe rule,\"Family support or a personal gift is generally not income: tax is on what you earn, not on money moving.\"");
    expect(lines.findIndex((l) => l.startsWith("2026-02-01"))).toBeLessThan(lines.findIndex((l) => l.startsWith("2026-03-01")));
    expect(lines.some((l) => l.includes("RENT TO LANDLORD,600000,Rent,1,600000"))).toBe(true);
  });

  it("reconciles Gross income, PAYE/WHT, crypto cost, and business costs when factor is 1", () => {
    const txns = classifyAll([
      { id: "1", date: "2026-03-01", narration: "ACME LTD SALARY", amount: 3_000_000 },
      { id: "2", date: "2026-04-01", narration: "BINANCE P2P USDT SALE", amount: 1_000_000 },
    ]).map((x) => (x.reason === "crypto_sale" ? { ...x, category: "income" as const } : x));
    const e = estimate(
      txns,
      { ...DEFAULT_DETAILS, payeAnswer: "yes", payeAnnual: 500_000, whtAnnual: 100_000, cryptoCostAnnual: 800_000, businessExpensesAnnual: 200_000, annualRent: 500_000, projectToFullYear: false },
      { from: "2026-01-01", to: "2026-12-31", months: 12 },
    );
    const lines = taxPackCSV(e, txns, [], () => true, "Lagos").replace(/^\uFEFF/, "").split("\r\n");
    expect(lines).toContain("PAYE added back to income,500000");
    expect(lines).toContain("Withholding tax added back to income,100000");
    expect(lines).toContain("Cost of crypto sold (only the gain is income),800000");
    expect(lines).toContain(`Gross income,${e.grossIncome}`);
    expect(lines).toContain("Business and work costs,200000");
    expect(lines).toContain("Reliefs,100000");
  });
});

describe("deadlineICS", () => {
  it("is an all-day event on 31 March 2027 with two reminders", () => {
    const ics = deadlineICS({ irs: "Lagos State Internal Revenue Service (LIRS)", taxDue: 237_000, setAside: 19_750, now: new Date("2026-12-16T10:00:00Z") });
    expect(ics).toContain("DTSTART;VALUE=DATE:20270331");
    expect(ics).toContain("DTEND;VALUE=DATE:20270401");
    expect(ics).toContain("DTSTAMP:20261216T100000Z");
    expect(ics.match(/BEGIN:VALARM/g)).toHaveLength(2);
    expect(ics.split("\r\n").every((l) => !l.includes("\n"))).toBe(true);
    // Long lines are folded at 75 octets and read back whole once unfolded.
    expect(ics.split("\r\n").every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
    const unfolded = ics.replace(/\r\n /g, "");
    expect(unfolded).toContain("NGN 237\\,000");
    expect(unfolded).toContain("Late filing costs NGN 100\\,000\\, then NGN 50\\,000 a month (s. 101).");
  });
});

describe("whatsappShareUrl", () => {
  it("leaves naira amounts out when they are hidden", () => {
    const shown = decodeURIComponent(whatsappShareUrl({ countsShare: 0.62, mythCost: 878_250, hideAmounts: false, site: "wetiniowe.vercel.app" }));
    const hidden = decodeURIComponent(whatsappShareUrl({ countsShare: 0.62, mythCost: 878_250, hideAmounts: true, site: "wetiniowe.vercel.app" }));
    expect(shown).toContain("only 62%");
    expect(shown).toContain("₦878,250");
    expect(hidden).not.toContain("₦");
    expect(hidden).toContain("https://wetiniowe.vercel.app");
  });
});
