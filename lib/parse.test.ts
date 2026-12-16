import { describe, expect, it } from "vitest";
import { convertToNaira, parseAlerts, parseDate, parseStatementCSV } from "./parse";
import { PERSONAS, personaCSV } from "./samples";

describe("parseDate", () => {
  it.each([
    ["14/03/2026", "2026-03-14"],
    ["14-03-2026 10:22:01", "2026-03-14"],
    ["2026-03-14", "2026-03-14"],
    ["14-Mar-2026", "2026-03-14"],
    ["14th Mar 2026", "2026-03-14"],
    ["14 March 2026", "2026-03-14"],
    ["Mar 14, 2026", "2026-03-14"],
  ])("%s → %s", (raw, iso) => expect(parseDate(raw)).toBe(iso));
});

describe("parseStatementCSV", () => {
  it("finds the header below a preamble and keeps only credits", () => {
    const csv = [
      "ACCOUNT STATEMENT",
      "Account Name: SAMPLE",
      "",
      "Trans. Date,Value Date,Narration,Debit,Credit,Balance",
      '02/01/2026,02/01/2026,"PAYONEER PAYOUT","","750,000.00","900,000.00"',
      '03/01/2026,03/01/2026,"POS PURCHASE SHOPRITE","12,500.00","","887,500.00"',
      '05/01/2026,05/01/2026,"TRF FROM MUMMY UPKEEP","","30,000.00","917,500.00"',
    ].join("\n");
    const r = parseStatementCSV(csv);
    expect(r.txns).toHaveLength(2);
    expect(r.txns[0]).toMatchObject({ date: "2026-01-02", narration: "PAYONEER PAYOUT", amount: 750_000 });
    expect(r.skippedDebits).toBe(1);
    expect(r.period?.from).toBe("2026-01-02");
  });

  it("prefers Remarks over a Reference code column (GTBank layout)", () => {
    const csv = [
      "Trans. Date,Value. Date,Reference,Debits,Credits,Balance,Originating Branch,Remarks",
      '02-Jan-2026,02-Jan-2026,REF001,,"812,400.00","950,000.00",LEKKI,PAYONEER PAYOUT',
    ].join("\n");
    const r = parseStatementCSV(csv);
    expect(r.txns[0]).toMatchObject({ narration: "PAYONEER PAYOUT", amount: 812_400, date: "2026-01-02" });
  });

  it("reads a signed amount column with a type column", () => {
    const csv = ["Date;Description;Amount;Type", "2026-02-01;SALARY FEB;500000;CR", "2026-02-02;DATA;-2000;DR"].join("\n");
    const r = parseStatementCSV(csv);
    expect(r.txns).toHaveLength(1);
    expect(r.txns[0].amount).toBe(500_000);
  });

  it("reads one signed Debit/Credit column as amounts (wallet apps like OPay)", () => {
    const csv = [
      "Trans. Time,Value Date,Description,Debit/Credit(₦),Balance After(₦),Channel",
      "02 Jan 2026 10:12:44,02 Jan 2026,Transfer from GREY TECHNOLOGIES,\"+1,920,000.00\",\"2,004,310.55\",Transfer",
      "02 Jan 2026 10:12:45,02 Jan 2026,Electronic Money Transfer Levy,-50.00,\"2,004,260.55\",Mobile",
    ].join("\n");
    const r = parseStatementCSV(csv);
    expect(r.txns).toHaveLength(1);
    expect(r.txns[0]).toMatchObject({ date: "2026-01-02", narration: "Transfer from GREY TECHNOLOGIES", amount: 1_920_000 });
    expect(r.skippedDebits).toBe(1);
  });

  it("handles UTF-8 BOM, Amount (₦) headers, +₦ inflows, and combines To / From with Description", () => {
    const csv =
      "\uFEFFDate/Time,To / From,Description,Amount (₦)\n" +
      '14/03/2026,"KWARA HUB LTD","Logo invoice","+₦250,000.00"\n' +
      '15/03/2026,"MTN","Data","-₦5,000.00"';
    const r = parseStatementCSV(csv);
    expect(r.txns).toHaveLength(1);
    expect(r.txns[0]).toMatchObject({ date: "2026-03-14", narration: "KWARA HUB LTD — Logo invoice", amount: 250_000 });
    expect(r.skippedDebits).toBe(1);
  });

  it("explains when columns are missing", () => {
    const r = parseStatementCSV("foo,bar\n1,2");
    expect(r.txns).toHaveLength(0);
    expect(r.warnings[0]).toMatch(/couldn't find/);
  });

  it("round-trips every sample persona", () => {
    for (const p of PERSONAS) {
      const r = parseStatementCSV(personaCSV(p));
      expect(r.txns).toHaveLength(p.txns.length);
      expect(r.txns.reduce((s, t) => s + t.amount, 0)).toBe(p.txns.reduce((s, t) => s + t.amount, 0));
    }
  });
});

describe("parseAlerts", () => {
  it("parses bank SMS alerts and push notifications, skipping debits", () => {
    const text = [
      "Acct: 01******89 Amt: NGN250,000.00 CR Desc: TRF FROM ACME LTD INV 22 Date: 14-Mar-2026 Bal: NGN300,000.00",
      "",
      "Debit Alert Amt: NGN5,000.00 Desc: AIRTIME Date: 15-Mar-2026",
      "",
      "You have received ₦25,000.00 from ADA OBI on 16/03/2026.",
      "",
      "+₦80,000.00 from BRIGHT IDEAS LTD on 18/03/2026",
    ].join("\n");
    const r = parseAlerts(text);
    expect(r.txns).toHaveLength(3);
    expect(r.txns[0]).toMatchObject({ amount: 250_000, date: "2026-03-14" });
    expect(r.txns[0].narration).toContain("ACME LTD");
    expect(r.txns[1]).toMatchObject({ amount: 25_000, narration: "ADA OBI", date: "2026-03-16" });
    expect(r.txns[2]).toMatchObject({ amount: 80_000, narration: "BRIGHT IDEAS LTD", date: "2026-03-18" });
    expect(r.skippedDebits).toBe(1);
  });

  it("parses sub-1,000 foreign currency alerts ($500, USD 850, £400, +$750)", () => {
    const text = [
      "Credit Alert: USD 850.00 from UPWORK on 12/05/2026",
      "Credit Alert: $500 from Deel on 14/06/2026",
      "You received £400.00 from Acme UK on 02/03/2026",
      "+$750 from Payoneer on 18/03/2026",
    ].join("\n");
    const r = parseAlerts(text);
    expect(r.txns).toHaveLength(4);
    expect(r.txns.map((t) => [t.amount, t.currency])).toEqual([
      [850, "USD"],
      [500, "USD"],
      [400, "GBP"],
      [750, "USD"],
    ]);
    expect(r.currencies).toEqual(["USD", "GBP"]);
    expect(r.mixedCurrency).toBe(true);
  });

  it("keeps NGN untouched and converts only foreign lines in mixed-currency alerts", () => {
    const text = [
      "Credit Alert: USD 2,500.00 from UPWORK ESCROW on 12/05/2026",
      "Acct: 01******89 Amt: NGN100,000.00 CR Desc: BRIGHT IDEAS LTD Date: 15-May-2026",
      "You received £1,000.00 from UK CLIENT on 20/05/2026",
    ].join("\n");
    const r = parseAlerts(text);
    expect(r.txns).toHaveLength(3);
    expect(r.mixedCurrency).toBe(true);
    expect(r.currencies).toEqual(["USD", "GBP"]);
    const conv = convertToNaira(r, { USD: 1500, GBP: 1950 });
    expect(conv.currency).toBeUndefined();
    expect(conv.currencies).toBeUndefined();
    expect(conv.mixedCurrency).toBeUndefined();
    expect(conv.txns.map((t) => t.amount)).toEqual([3_750_000, 100_000, 1_950_000]);
    expect(conv.txns.every((t) => t.currency === undefined)).toBe(true);
  });

  it("does not misread an NGN alert as USD when narration mentions USD, or a CSV disclaimer saying 'currencies are'", () => {
    const alert = parseAlerts("You have received ₦30,000.00 from MUMMY on 05/11/2026. Narration: USD refund");
    expect(alert.currency).toBeUndefined();
    expect(alert.txns[0].amount).toBe(30_000);
    const csv = parseStatementCSV(["All currencies are shown in NGN", "Date,Narration,Credit", "2026-01-05,CLIENT,50000"].join("\n"));
    expect(csv.currency).toBeUndefined();
  });
});

describe("money out", () => {
  it("keeps debits as outflows with their dates and payees", () => {
    const csv = [
      "Trans. Date,Value Date,Narration,Debit,Credit,Balance",
      '02/01/2026,02/01/2026,"PAYONEER PAYOUT","","750,000.00","900,000.00"',
      '03/01/2026,03/01/2026,"TRANSFER TO ADEWALE PROPERTIES - RENT 2026","650,000.00","","250,000.00"',
      '04/01/2025,04/01/2025,"OLD RENT","100,000.00","","150,000.00"',
    ].join("\n");
    const r = parseStatementCSV(csv);
    expect(r.outflows).toEqual([{ id: "d2", date: "2026-01-03", narration: "TRANSFER TO ADEWALE PROPERTIES - RENT 2026", amount: 650_000 }]);
  });

  it("reads negative amounts in one signed column as outflows", () => {
    const csv = ["Date,Description,Amount", "2026-03-01,CLIENT LTD,+50000", "2026-03-02,CANVA PRO,-6500"].join("\n");
    expect(parseStatementCSV(csv).outflows).toMatchObject([{ date: "2026-03-02", narration: "CANVA PRO", amount: 6_500 }]);
  });

  it("reads debit alerts as outflows", () => {
    const r = parseAlerts("Acct: 01******89 Amt: NGN7,500.00 DR Desc: MTN DATA Date: 06-Nov-2026\n\nAcct: 01******89 Amt: NGN450,000.00 CR Desc: PAYONEER PAYOUT Date: 03-Nov-2026");
    expect(r.txns).toHaveLength(1);
    expect(r.outflows).toMatchObject([{ date: "2026-11-06", narration: "MTN DATA", amount: 7_500 }]);
  });

  it("reads statement period from preamble and combined debit/credit dates (N7)", () => {
    const withPreamble = parseStatementCSV([
      "ACCOUNT STATEMENT",
      "Period: 01 Jan 2026 - 31 Dec 2026",
      "Date,Narration,Debit,Credit",
      "2026-07-10,UPWORK PAYOUT,,400000",
      "2026-11-12,UPWORK PAYOUT,,450000",
    ].join("\n"));
    expect(withPreamble.period).toEqual({ from: "2026-01-01", to: "2026-12-31", months: 12 });

    const withEarlyDebit = parseStatementCSV([
      "Date,Narration,Debit,Credit",
      "2026-01-15,HOUSE RENT,600000,",
      "2026-08-10,UPWORK PAYOUT,,400000",
      "2026-12-02,UPWORK PAYOUT,,450000",
    ].join("\n"));
    expect(withEarlyDebit.period).toEqual({ from: "2026-01-15", to: "2026-12-02", months: 12 });
  });
});
