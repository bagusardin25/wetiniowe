// Regression tests for the five-tester report (16 Dec 2026): each block names its finding.
import { describe, expect, it } from "vitest";
import { dropOverlap, tagAccount } from "./accounts";
import { classifyAll, classifyByRules, similarKey } from "./classify";
import { DEFAULT_DETAILS } from "./defaults";
import { estimate, MIN_WAGE_ANNUAL } from "./estimate";
import { naira, nairaShort, parseAmount } from "./money";
import { convertToNaira, parseAlerts, parseStatementCSV, splitAlerts } from "./parse";
import { redactNarration } from "./redact";
import { defaultOff, detectReliefs, foundValue, reliefFieldOf } from "./reliefs";
import { stateInfo, STATES } from "./states";
import { paceTimeline } from "./timeline";
import type { Txn } from "./types";

const year = { from: "2026-01-01", to: "2026-12-31", months: 12 };

describe("#1 statements in dollars", () => {
  it("spots USD from a Currency line, a header or $ amounts, and converts at the user's rate", () => {
    const declared = parseStatementCSV(["Account Statement", "Currency: USD", "", "Date,Description,Credit,Debit", "2026-01-05,UPWORK,1500,"].join("\n"));
    expect(declared.currency).toBe("USD");
    const header = parseStatementCSV(["Date,Description,Amount (USD)", "2026-01-05,CLIENT INC,1500"].join("\n"));
    expect(header.currency).toBe("USD");
    const signs = parseStatementCSV(["Date,Description,Credit,Debit", '2026-01-05,CLIENT,"$1,500.00",'].join("\n"));
    expect(signs.currency).toBe("USD");
    expect(signs.txns[0].amount).toBe(1500);
    expect(convertToNaira(signs, 1520).txns[0].amount).toBe(2_280_000);
    expect(parseAmount("$1,500.00")).toBe(1500);
  });

  it("keeps a naira statement that mentions dollars in a narration as naira", () => {
    const r = parseStatementCSV(["Date,Narration,Credit,Debit", '2026-01-05,"GREY USD CONVERSION $1,200","1,850,000.00",'].join("\n"));
    expect(r.currency).toBeUndefined();
  });
});

describe("#2 pasted alerts with blank lines", () => {
  const seven = [
    "Acct:01**89 Amt:NGN25,000.00 CR Desc:CLIENT A Date:01-Mar-2026",
    "Acct:01**89 Amt:NGN30,000.00 CR Desc:CLIENT B Date:02-Mar-2026",
    "",
    "Acct:01**89 Amt:NGN20,500.00 CR Desc:CLIENT C Date:03-Mar-2026",
    "Acct:01**89 Amt:NGN40,000.00 CR Desc:CLIENT D Date:04-Mar-2026",
    "Acct:01**89 Amt:NGN15,000.00 CR Desc:CLIENT E Date:05-Mar-2026",
    "",
    "Acct:01**89 Amt:NGN25,000.00 CR Desc:CLIENT F Date:06-Mar-2026",
    "Acct:01**89 Amt:NGN20,000.00 CR",
    "Desc:CLIENT G (wrapped) Date:07-Mar-2026",
  ].join("\n");

  it("reads every alert whether or not blank lines separate them", () => {
    expect(splitAlerts(seven)).toHaveLength(7);
    const r = parseAlerts(seven);
    expect(r.txns).toHaveLength(7);
    expect(r.txns.reduce((s, t) => s + t.amount, 0)).toBe(175_500);
    expect(r.txns[6].narration).toContain("CLIENT G");
    expect(r.warnings).toEqual([]);
  });

  it("says how many alerts it could not read", () => {
    const r = parseAlerts("Acct:01**89 Amt:NGN25,000.00 CR Desc:CLIENT A\n\nsomething odd 12,000.00 happened");
    expect(r.warnings.some((w) => /read 1 of 2 alerts/.test(w))).toBe(true);
  });
});

describe("#3 crypto sales and #7 sales", () => {
  it("sends Binance P2P sales to Ask me as a crypto sale, never straight to income", () => {
    expect(classifyByRules({ id: "1", date: "2026-02-01", narration: "BINANCE P2P USDT SALE", amount: 500_000 })).toMatchObject({ category: "unsure", reason: "crypto_sale" });
  });

  it("counts only the gain: what the crypto cost comes off", () => {
    const txns = classifyAll([{ id: "1", date: "2026-02-01", narration: "BINANCE P2P USDT SALE", amount: 2_000_000 }]).map((t) => ({ ...t, category: "income" as const }));
    const e = estimate(txns, { ...DEFAULT_DETAILS, cryptoCostAnnual: 1_800_000 }, year);
    expect(e.cryptoCost).toBe(1_800_000);
    expect(e.grossIncome).toBe(200_000);
    const capped = estimate(txns, { ...DEFAULT_DETAILS, cryptoCostAnnual: 9_000_000 }, year);
    expect(capped.grossIncome).toBe(0);
  });

  it("labels POS takings as sales and bonuses as salary", () => {
    expect(classifyByRules({ id: "1", date: "2026-02-01", narration: "MONIEPOINT POS SETTLEMENT", amount: 80_000 })).toMatchObject({ category: "income", reason: "sales" });
    expect(classifyByRules({ id: "2", date: "2026-02-01", narration: "ACME LTD Q4 BONUS", amount: 80_000 })).toMatchObject({ reason: "salary" });
  });

  it("finds supplier and stock purchases as business costs", () => {
    expect(reliefFieldOf("TRF TO ALABA SUPPLIERS")).toBe("businessExpensesAnnual");
    expect(reliefFieldOf("RESTOCK - BALOGUN WHOLESALE")).toBe("businessExpensesAnnual");
    expect(reliefFieldOf("NEW LAPTOP FROM JUMIA")).toBeNull();
  });
});

describe("#4 overlapping statements", () => {
  it("drops lines already in another statement, but keeps real repeats", () => {
    const t = (id: string, date: string, narration: string, amount: number): Txn => ({ id, date, narration, amount });
    const jan = tagAccount({ txns: [t("c1", "2026-03-01", "CLIENT A", 5_000), t("c2", "2026-03-31", "CLIENT B", 9_000)], outflows: [] }, 0, "GTBank");
    const r = dropOverlap([jan], {
      txns: [t("c1", "2026-03-31", "CLIENT B", 9_000), t("c2", "2026-04-02", "CLIENT C", 7_000), t("c3", "2026-03-01", "CLIENT A", 5_000), t("c4", "2026-03-01", "CLIENT A", 5_000)],
      outflows: [],
    });
    expect(r.dropped).toBe(2);
    expect(r.txns.map((x) => x.narration)).toEqual(["CLIENT C", "CLIENT A"]);
  });
});

describe("#5 PAYE: not sure and estimates", () => {
  const txns = classifyAll([{ id: "1", date: "2026-06-28", narration: "ACME NIGERIA LTD SALARY", amount: 4_800_000 }]);
  it("credits nothing for not sure, but keeps a typed figure for when the answer becomes yes", () => {
    const unsure = estimate(txns, { ...DEFAULT_DETAILS, payeAnswer: "unsure", payeAnnual: 500_000 }, year);
    expect(unsure.paye).toBe(0);
    const yes = estimate(txns, { ...DEFAULT_DETAILS, payeAnswer: "yes", payeAnnual: 500_000 }, year);
    expect(yes.paye).toBe(500_000);
  });

  it("credits withholding tax like PAYE", () => {
    const fees = classifyAll([{ id: "1", date: "2026-06-28", narration: "CLIENT LTD PAYMENT FOR DESIGN", amount: 3_800_000 }]);
    const e = estimate(fees, { ...DEFAULT_DETAILS, whtAnnual: 200_000 }, year);
    expect(e.grossIncome).toBe(4_000_000);
    expect(e.toPay).toBe(e.result.totalTax - 200_000);
  });
});

describe("minimum wage exemption", () => {
  it("charges nothing on a salary at or under ₦70,000 a month", () => {
    const pay = classifyAll(Array.from({ length: 12 }, (_, i) => ({ id: `s${i}`, date: `2026-${String(i + 1).padStart(2, "0")}-25`, narration: "SALARY", amount: 70_000 })));
    const e = estimate(pay, DEFAULT_DETAILS, year);
    expect(e.grossIncome).toBe(MIN_WAGE_ANNUAL);
    expect(e.minWageExempt).toBe(true);
    expect(e.result.totalTax).toBe(0);
  });

  it("does not apply when there is other income", () => {
    const mixed = classifyAll([
      { id: "s", date: "2026-01-25", narration: "SALARY", amount: 700_000 },
      { id: "c", date: "2026-02-01", narration: "PAYONEER PAYOUT", amount: 140_000 },
    ]);
    expect(estimate(mixed, DEFAULT_DETAILS, year).minWageExempt).toBe(false);
  });
});

describe("#6 privacy before the AI", () => {
  it.each([
    ["CALL 803.123.4567", "CALL [phone]"],
    ["8031234567 OKAY", "[phone] OKAY"],
    ["+234 803 123 4567", "[phone]"],
    ["ACCT 0123-456-789", "ACCT [acct]"],
    ["CARD 5399 **** **** 1234", "CARD [card]"],
    ["TRF FROM IBRAHIM MUSA", "TRF FROM [NAME]"],
    ["NIP/ZENITH/BELLO AISHA/LOGO WORK", "NIP/ZENITH/[NAME]/LOGO WORK"],
    ["TRF/OLA/THANKS FOR THE FLYER", "TRF/[NAME]/THANKS FOR THE FLYER"],
    ["MOB/UNCLE MIKE/XMAS", "MOB/UNCLE [NAME]/XMAS"],
    ["TRF FROM GIFT OKORO", "TRF FROM [NAME]"],
  ])("%s → %s", (raw, out) => expect(redactNarration(raw)).toBe(out));

  it("gives the same result when run twice (browser, then server)", () => {
    for (const n of ["NIP/GTB/BOLA/POWERPOINT SLIDES", "TOBI BALOGUN — Voiceover clip", "TRF FROM IBRAHIM MUSA", "MOB/UNCLE MIKE/XMAS", "OYINDA BAKES"]) {
      expect(redactNarration(redactNarration(n))).toBe(redactNarration(n));
    }
    expect(redactNarration("NIP/GTB/BOLA/POWERPOINT SLIDES")).toBe("NIP/GTB/[NAME]/POWERPOINT SLIDES");
    expect(redactNarration("TOBI BALOGUN — Voiceover clip")).toBe("[NAME] — Voiceover clip");
  });

  it.each(["GIFT FROM BEAUTYHAUS VENTURES", "KWARA HUB LTD PAYMENT FOR BRAND DESIGN INV-102", "2 BAGS OF RICE", "FROM DADDY SCHOOL FEES SUPPORT", "PAYONEER/UPWORK PAYOUT"])(
    "keeps %s readable",
    (raw) => expect(redactNarration(raw)).toBe(raw),
  );
});

describe("#8 relief value, #17 number formats, #12 states, grouping", () => {
  it("shows what reliefs take off, not what was paid: rent counts at 20%", () => {
    const found = detectReliefs(
      [
        { id: "r", date: "2026-02-02", narration: "HOUSE RENT TO LANDLORD", amount: 1_500_000 },
        { id: "c", date: "2026-02-05", narration: "CANVA PRO", amount: 40_000 },
      ],
      year,
    );
    expect(foundValue(found, () => true)).toEqual({ paid: 1_540_000, relief: 340_000 });
  });

  it("starts phone data unticked: it is mostly personal", () => {
    const found = detectReliefs(
      [
        { id: "d", date: "2026-02-02", narration: "MTN DATA BUNDLE", amount: 5_000 },
        { id: "s", date: "2026-02-05", narration: "SPECTRANET 4G", amount: 15_000 },
      ],
      year,
    );
    expect(defaultOff(found)).toEqual([found.find((g) => g.label.includes("MTN"))!.key]);
  });

  it("formats small, big and in-between amounts without losing them", () => {
    expect(nairaShort(9_950_000)).toBe("₦9.95m");
    expect(nairaShort(15_400_000)).toBe("₦15.4m");
    expect(nairaShort(100_000_000)).toBe("₦100m");
    expect(nairaShort(9_500_000_000)).toBe("₦9.5bn");
    expect(naira(0.01)).toBe("₦0.01");
    expect(naira(1_234_567)).toBe("₦1,234,567");
  });

  it("lists all 36 states and the FCT", () => {
    expect(STATES).toHaveLength(37);
    expect(stateInfo("AN").name).toBe("Anambra");
    expect(stateInfo("LA").irs).toContain("LIRS");
  });

  it("groups monthly lines from the same sender, whatever the month", () => {
    expect(similarKey("ACME LTD SALARY JANUARY")).toBe(similarKey("ACME LTD SALARY FEB"));
  });
});

describe("#9 one figure for receipt and chart", () => {
  it("spreads the projected year evenly, so the chart and the receipt agree", () => {
    const tl = paceTimeline(1_800_000, 0, 2026);
    expect(tl.total).toBe(1_800_000);
    expect(tl.points.at(-1)).toEqual({ date: "2026-12-31", total: 1_800_000 });
    // ₦800k of ₦1.8m is 44% of the year: mid-June.
    expect(tl.crossings[0].date.slice(0, 7)).toBe("2026-06");
  });
});

describe("#10 statements with no money in", () => {
  it("keep the months they cover, from the money out", () => {
    const r = parseStatementCSV(["Date,Narration,Debit,Credit", "2026-03-01,RENT,500000,", "2026-05-02,DATA,5000,"].join("\n"));
    expect(r.txns).toHaveLength(0);
    expect(r.period).toMatchObject({ from: "2026-03-01", to: "2026-05-02" });
  });
});
