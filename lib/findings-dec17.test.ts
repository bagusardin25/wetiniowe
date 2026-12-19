// One test per finding in the 17 Dec testing report (4 testers: function, UX, privacy, edge cases).
import { describe, expect, it } from "vitest";
import { matchOwnTransfers, tagAccount } from "./accounts";
import { applyOwnerNames, classifyAll, classifyByRules, groupBySender } from "./classify";
import { cleanExplanation, isAllowedOrigin, maxTokensFor, parseClassifyRequest } from "./classify-ai";
import { nairaShort, parseAmount, readTypedAmount } from "./money";
import { dateOrderOf, ownerOf, parseAlerts, parseDate, parseStatementCSV, periodOf } from "./parse";
import { redactNarration } from "./redact";
import { computeOldTax } from "./tax";
import type { Txn } from "./types";

const txn = (id: string, date: string, narration: string, amount: number): Txn => ({ id, date, narration, amount });
const letters = (n: number) => n.toString(36).replace(/\d/g, (d) => "ABCDEFGHIJ"[+d]).toUpperCase();
const cat = (narration: string) => classifyByRules(txn("x", "2026-03-01", narration, 50_000)).category;

describe("critical: a 20,000-line statement stays quick", () => {
  const big = classifyAll(
    Array.from({ length: 20_000 }, (_, i) => txn(`c${i}`, `2026-${String((i % 12) + 1).padStart(2, "0")}-10`, `TRF FROM SENDER ${letters(i % 700)} REF ${i}`, 1_000 + i)),
  );

  it("groups senders in linear time", () => {
    const t0 = performance.now();
    const groups = groupBySender(big);
    expect(performance.now() - t0).toBeLessThan(400);
    expect(groups.length).toBeGreaterThan(200);
  });

  it("matches transfers between two 20,000-line accounts quickly", () => {
    const a = tagAccount({ txns: big.slice(0, 10_000), outflows: big.slice(0, 20_000).map((t) => ({ ...t, id: `o${t.id}`, narration: "TRF TO KUDA" })) }, 0, "GTBank");
    const b = tagAccount({ txns: big.slice(10_000), outflows: [] }, 1, "Kuda");
    const t0 = performance.now();
    matchOwnTransfers([a, b]);
    expect(performance.now() - t0).toBeLessThan(1_500);
  });
});

describe("high: money out is never money in", () => {
  it("reads a Type column word by word", () => {
    const p = parseStatementCSV(
      [
        "Date,Description,Amount,Type",
        "01/03/2026,CARD PAYMENT JUMIA,5000,Online Purchase",
        "02/03/2026,SMS ALERT FEE,100,Maintenance",
        "03/03/2026,PIGGYVEST,20000,Savings Funding",
        "04/03/2026,UPWORK PAYOUT,250000,Credit",
      ].join("\n"),
    );
    expect(p.txns.map((t) => t.narration)).toEqual(["UPWORK PAYOUT"]);
  });
});

describe("high: currencies are read line by line", () => {
  it("tags a dollar line in a naira file instead of reading $1,200 as ₦1,200", () => {
    const p = parseStatementCSV(["Date,Description,Credit", "01/03/2026,CLIENT A,₦250000", "02/03/2026,CLIENT B,$1200", "03/03/2026,CLIENT C,€500"].join("\n"));
    expect(p.mixedCurrency).toBe(true);
    expect(p.txns.find((t) => t.narration === "CLIENT A")?.currency).toBeUndefined();
    expect(p.txns.find((t) => t.narration === "CLIENT B")?.currency).toBe("USD");
    expect(p.txns.find((t) => t.narration === "CLIENT C")?.currency).toBe("EUR");
  });

  it("never turns a whole file into dollars because the first line is in dollars", () => {
    const p = parseStatementCSV(["Date,Description,Credit", "01/03/2026,UPWORK,$500", "02/03/2026,CLIENT,250000"].join("\n"));
    expect(p.txns.find((t) => t.narration === "CLIENT")?.currency).toBeUndefined();
    expect(p.mixedCurrency).toBe(true);
  });

  it("keeps an all-dollar file in dollars", () => {
    const p = parseStatementCSV(["Date,Description,Credit", "01/03/2026,UPWORK,$500", "02/03/2026,DEEL,$900"].join("\n"));
    expect(p.currency).toBe("USD");
    expect(p.mixedCurrency).toBeUndefined();
  });
});

describe("high: matching your own transfers never eats real income", () => {
  it("a shop purchase on one bank never cancels an invoice paid into another", () => {
    const a = tagAccount({ txns: [], outflows: [txn("d1", "2026-05-01", "POS PURCHASE SHOPRITE", 50_000)] }, 0, "GTBank");
    const b = tagAccount({ txns: [txn("c1", "2026-05-02", "ACME LTD INVOICE 44", 50_000)], outflows: [] }, 1, "Kuda");
    expect(matchOwnTransfers([a, b])).toEqual([]);
  });

  it("an invoice never pairs even with a transfer-looking debit", () => {
    const a = tagAccount({ txns: [], outflows: [txn("d1", "2026-05-01", "TRF TO KUDA", 50_000)] }, 0, "GTBank");
    const b = tagAccount({ txns: [txn("c1", "2026-05-02", "ACME LTD INVOICE 44", 50_000)], outflows: [] }, 1, "Kuda");
    expect(matchOwnTransfers([a, b])).toEqual([]);
  });
});

describe("high: 'gift' and 'support' from anyone ask you", () => {
  it.each(["RANDOM SENDER — gift", "NIP FROM GIFT OKORO 0012345", "TRF FROM TUNDE SUPPORT"])("%s → Ask me", (n) => {
    expect(cat(n)).toBe("unsure");
  });
  it.each(["BIRTHDAY GIFT FROM AUNTY", "TRF FROM MUMMY UPKEEP", "TRF FROM DADDY SCHOOL FEES SUPPORT"])("%s stays family support", (n) => {
    expect(cat(n)).toBe("not_income");
  });
  it("work support stays income", () => {
    expect(cat("PAYMENT FOR IT SUPPORT JAN")).toBe("income");
  });
});

describe("high: names and numbers never reach the AI", () => {
  const leaks: [string, string[]][] = [
    ["Payment for logo - Chinedu Okafor", ["Chinedu", "Okafor"]],
    ["Transfer Ngozi Chukwu", ["Ngozi", "Chukwu"]],
    ["TRF FROM: KEMI ADEYEMI", ["KEMI", "ADEYEMI"]],
    ["OKAFOR, CHINEDU EMEKA", ["OKAFOR", "CHINEDU", "EMEKA"]],
    ["card 5399 8312 3456 7890", ["5399", "7890"]],
    ["NUBAN 01234 56789", ["01234", "56789"]],
    ["call 0803 1234 567", ["0803", "567"]],
    ["ada [at] gmail dot com", ["ada", "gmail"]],
    ["sent to 12 Adeola Odeku Street", ["Adeola", "Odeku"]],
    ["TRF FROM UNCLE MIKE", ["MIKE"]],
  ];
  it.each(leaks)("%s", (raw, secrets) => {
    const out = redactNarration(raw);
    for (const s of secrets) expect(out).not.toContain(s);
  });
  it("keeps what the money was for", () => {
    expect(redactNarration("Payment for logo - Chinedu Okafor")).toContain("Payment for logo");
    expect(redactNarration("TOBI BALOGUN — Voiceover clip")).toBe("[NAME] — Voiceover clip");
    expect(redactNarration("TRF FROM BOLA / GRAPHICS")).toBe("TRF FROM [NAME] / GRAPHICS");
  });
});

describe("medium: dates", () => {
  it("reads a month-first file as month-first", () => {
    expect(dateOrderOf(["01/15/2026", "03/04/2026"])).toBe("mdy");
    expect(parseDate("03/04/2026", true)).toBe("2026-03-04");
    expect(dateOrderOf(["15/01/2026", "03/04/2026"])).toBe("dmy");
    const p = parseStatementCSV(["Date,Description,Credit", "01/15/2026,CLIENT A,1000", "03/04/2026,CLIENT B,2000"].join("\n"));
    expect(p.txns.map((t) => t.date)).toEqual(["2026-01-15", "2026-03-04"]);
  });

  it("refuses impossible dates", () => {
    expect(parseDate("31/02/26")).toBeNull();
    expect(parseDate("29/02/2026")).toBeNull();
    expect(parseDate("29/02/2028")).toBe("2028-02-29");
    expect(parseDate("13/13/2026")).toBeNull();
  });

  it("never counts money with a date it can't place, and says so", () => {
    const p = parseStatementCSV(["Date,Description,Credit", "13/13/2026,BIG CLIENT,5000000", "01/03/2026,CLIENT,1000"].join("\n"));
    expect(p.txns.map((t) => t.narration)).toEqual(["CLIENT"]);
    expect(p.warnings.join(" ")).toMatch(/We skipped 1 line we couldn't read, like "13\/13\/2026"/);
  });

  it("counts months with one rule: two days more never jumps 1 → 3", () => {
    const months = (from: string, to: string) => periodOf([txn("a", from, "", 1), txn("b", to, "", 1)])?.months;
    expect(months("2026-01-20", "2026-03-05")).toBe(months("2026-01-20", "2026-03-07"));
    expect(months("2026-01-04", "2026-12-12")).toBe(12);
    expect(months("2026-03-01", "2026-03-07")).toBe(1);
  });
});

describe("medium: amounts", () => {
  it("reads European and suffixed amounts", () => {
    expect(parseAmount("5.000,00")).toBe(5000);
    expect(parseAmount("1 234,56")).toBe(1234.56);
    expect(parseAmount("5,000.00 Cr")).toBe(5000);
    expect(parseAmount("5,000.00 Dr")).toBe(-5000);
    expect(parseAmount("35000,00")).toBe(35000);
  });

  it("names the lines it skipped instead of dropping them silently", () => {
    const p = parseStatementCSV(["Date,Description,Credit", "01/03/2026,A,-₦50000", "02/03/2026,B,(5000)", "03/03/2026,C,abc", "04/03/2026,D,1000"].join("\n"));
    expect(p.txns).toHaveLength(1);
    expect(p.warnings.join(" ")).toMatch(/We skipped 3 lines we couldn't read/);
  });

  it("refuses an absurd amount", () => {
    const p = parseStatementCSV(["Date,Description,Credit", "01/03/2026,A,1000000000000000000", "02/03/2026,B,1000"].join("\n"));
    expect(p.txns.map((t) => t.narration)).toEqual(["B"]);
  });

  it("counts a row exported twice once", () => {
    const p = parseStatementCSV(["Date,Description,Credit,Balance", "01/03/2026,A,1000,5000", "01/03/2026,A,1000,5000", "01/03/2026,A,1000,6000"].join("\n"));
    expect(p.txns).toHaveLength(2);
    expect(p.warnings.join(" ")).toMatch(/We skipped 1 row that appears twice/);
  });

  it("reads typed reliefs with N or NGN, and flags text it can't read", () => {
    expect(readTypedAmount("N650,000")).toBe(650_000);
    expect(readTypedAmount("NGN 650k")).toBe(650_000);
    expect(readTypedAmount("₦1.2m")).toBe(1_200_000);
    expect(readTypedAmount("-5000abc")).toBeNull();
    expect(readTypedAmount("")).toBe(0);
  });

  it("never shows ₦1000k or ₦1000m", () => {
    expect(nairaShort(999_600)).toBe("₦1m");
    expect(nairaShort(999_700_000)).toBe("₦1bn");
    expect(nairaShort(999_400)).toBe("₦999k");
  });
});

describe("medium: your own money, recognised", () => {
  it.each(["TRF FROM MY GTBANK", "ADA TESTPERSON — From my GTBank", "FROM MY OWN PALMPAY", "TRF FROM MY OTHER ZENITH ACCOUNT"])("%s → your own money", (n) => {
    expect(classifyByRules(txn("x", "2026-03-01", n, 1000)).reason).toBe("self_transfer");
  });

  it("reads the account holder's name and stamps credits from that name", () => {
    expect(ownerOf(["Account Name: ADA TESTPERSON", "Account Number: 0123456789"])).toBe("ADA TESTPERSON");
    expect(ownerOf(["Account Name,TOLU ADEYEMI (FICTIONAL)"])).toBe("TOLU ADEYEMI");
    const out = applyOwnerNames(classifyAll([txn("c1", "2026-03-01", "TRF FROM TESTPERSON ADA", 90_000), txn("c2", "2026-03-02", "ADA TESTPERSON INVOICE 7", 50_000)]), ["ADA TESTPERSON"]);
    expect(out[0].reason).toBe("self_transfer");
    expect(out[1].category).toBe("income");
  });

  it("puts remittance apps, bank jargon and surnames in the right place", () => {
    expect(cat("LEMFI TRANSFER FROM AUNTY")).toBe("not_income");
    expect(cat("WISE TRANSFER FROM BRO")).toBe("not_income");
    expect(cat("CONTRA ENTRY")).toBe("not_income");
    expect(classifyByRules(txn("x", "2026-03-01", "NIP FROM JOHN GREY", 1)).reason).not.toBe("platform_payout");
    expect(classifyByRules(txn("x", "2026-03-01", "CARBON TRANSFER FROM CLIENT", 1)).reason).not.toBe("loan");
    expect(classifyByRules(txn("x", "2026-03-01", "COOP SALARY", 1)).reason).toBe("salary");
    expect(classifyByRules(txn("x", "2026-03-01", "GREY USD CONVERSION - SALARY ACME REMOTE", 1)).reason).toBe("platform_payout");
    expect(classifyByRules(txn("x", "2026-03-01", "FAIRMONEY LOAN DISBURSEMENT", 1)).reason).toBe("loan");
  });
});

describe("medium: the AI endpoint is this site's alone", () => {
  const req = (headers: Record<string, string>) => new Request("https://wetiniowe.vercel.app/api/classify", { method: "POST", headers });

  it("refuses a script with no browser headers in production", () => {
    expect(isAllowedOrigin(req({ host: "wetiniowe.vercel.app" }), true)).toBe(false);
    expect(isAllowedOrigin(req({ host: "wetiniowe.vercel.app", "sec-fetch-site": "same-site" }), true)).toBe(false);
    expect(isAllowedOrigin(req({ host: "wetiniowe.vercel.app", origin: "https://wetiniowe.vercel.app", "sec-fetch-site": "same-origin" }), true)).toBe(true);
    expect(isAllowedOrigin(req({ host: "wetiniowe.vercel.app", origin: "https://wetiniowe.vercel.app" }), true)).toBe(true);
    expect(isAllowedOrigin(req({}), false)).toBe(true);
  });

  it("cuts a huge narration before redacting it", () => {
    const t0 = performance.now();
    const r = parseClassifyRequest({ items: [{ id: "a", narration: "TRF FROM KEMI ".repeat(10_000), amount: 1 }] });
    expect(performance.now() - t0).toBeLessThan(500);
    expect("items" in r && r.items[0].narration.length).toBeLessThanOrEqual(160);
  });

  it("asks for only as many tokens as the lines need", () => {
    expect(maxTokensFor(1)).toBe(1650);
    expect(maxTokensFor(12)).toBe(3300);
    expect(maxTokensFor(40)).toBe(4096);
  });

  it("keeps links, emails and numbers a sender wrote out of the AI's explanation", () => {
    const out = cleanExplanation("Verify at https://bad.example/x or call 0803 123 4567, mail a@b.com, see pay-now.xyz");
    expect(out).not.toMatch(/https|bad\.example|0803|a@b\.com|pay-now\.xyz/);
  });
});

describe("low: old law minimum tax", () => {
  it("charges 1% of gross when the bands give less", () => {
    const r = computeOldTax({ grossIncome: 5_000_000, businessExpensesAnnual: 4_900_000, annualRent: 0, pensionAnnual: 0, nhfAnnual: 0, nhisAnnual: 0, lifeInsuranceAnnual: 0, mortgageInterestAnnual: 0 });
    expect(r.totalTax).toBe(50_000);
    expect(r.minimumTaxApplied).toBe(true);
  });

  it("never charges it at or below the minimum wage", () => {
    const r = computeOldTax({ grossIncome: 800_000, annualRent: 0, pensionAnnual: 0, nhfAnnual: 0, nhisAnnual: 0, lifeInsuranceAnnual: 0, mortgageInterestAnnual: 0, businessExpensesAnnual: 0 });
    expect(r.minimumTaxApplied).toBe(false);
  });
});

describe("fresh review, 19 Dec", () => {
  it.each(["UPKEEP FROM MY CLIENT", "TRF FROM MUMMY FOR LOGO DESIGN JOB"])("family words never hide pay for work: %s → Ask me", (n) => {
    expect(cat(n)).toBe("unsure");
  });

  it("plain family support stays not income", () => {
    expect(cat("TRF FROM MUMMY UPKEEP")).toBe("not_income");
    expect(cat("PAYMENT FOR SCHOOL FEES")).toBe("not_income");
  });

  it("reads Yoruba, Igbo and Hausa for 'money for work'", () => {
    expect(cat("OWO ISE FROM BOLA")).toBe("income");
    expect(redactNarration("OWO ISE FROM BOLA")).toBe("OWO ISE FROM [NAME]");
  });

  it("masks a name that comes after numbers already hidden", () => {
    const out = redactNarration("TRF FROM 0123456789 08031234567 john@doe.com ADEBAYO OGUNLESI");
    expect(out).not.toMatch(/ADEBAYO|OGUNLESI|0123456789|john/);
  });

  it("keeps a balance out of an alert's narration", () => {
    const p = parseAlerts("Zenith: Acct:10******22 CR Amt:350,000.00 Des:NIP/ADA/LOGO DESIGN Date:12-Mar-2026 Avl Bal NGN1,350,000.00");
    expect(p.txns[0].narration).toBe("NIP/ADA/LOGO DESIGN");
  });

  it("never reads a signed amount as money in, but keeps 'Credit Alert - NGN…'", () => {
    expect(parseAlerts("Acct:01**89 Amt:N-5,000 Desc:TRF FROM KEMI Date:03-Mar-2026").txns).toHaveLength(0);
    expect(parseAlerts("You received -₦5,000 from KEMI on 03-Mar-2026").txns).toHaveLength(0);
    expect(parseAlerts("Credit Alert - NGN50,000.00 from TOLU on 03-Mar-2026").txns.map((t) => t.amount)).toEqual([50_000]);
  });

  it("refuses an absurd alert amount and never shows ₦1000bn", () => {
    const p = parseAlerts("Acct:01**89 Amt:NGN999,999,999,999.00 CR Desc:TRF FROM X Date:03-Mar-2026");
    expect(p.txns).toHaveLength(0);
    expect(p.warnings.join(" ")).toMatch(/We skipped 1 line we couldn't read/);
    expect(nairaShort(999_999_999_999)).toBe("₦1tn");
  });
});
