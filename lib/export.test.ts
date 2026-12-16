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
});

describe("deadlineICS", () => {
  it("is an all-day event on 31 March 2027 with two reminders", () => {
    const ics = deadlineICS({ irs: "Lagos State Internal Revenue Service (LIRS)", taxDue: 237_000, setAside: 19_750, now: new Date("2026-12-16T10:00:00Z") });
    expect(ics).toContain("DTSTART;VALUE=DATE:20270331");
    expect(ics).toContain("DTEND;VALUE=DATE:20270401");
    expect(ics).toContain("DTSTAMP:20261216T100000Z");
    expect(ics.match(/BEGIN:VALARM/g)).toHaveLength(2);
    expect(ics).toContain("NGN 237\\,000");
    expect(ics.split("\r\n").every((l) => !l.includes("\n"))).toBe(true);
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
