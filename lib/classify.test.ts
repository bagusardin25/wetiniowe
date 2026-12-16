import { describe, expect, it } from "vitest";
import { classifyByRules, groupBySender, similarKey, sortedBy, totalsOf } from "./classify";
import { redactNarration } from "./redact";

const t = (narration: string, amount = 100_000) => classifyByRules({ id: "x", date: "2026-01-01", narration, amount });

describe("classifyByRules", () => {
  it.each([
    ["PAYONEER/UPWORK PAYOUT", "income", "platform_payout"],
    ["GREY USD CONVERSION - SALARY", "income", "platform_payout"],
    ["TRF FROM ACME LTD PAYMENT FOR LOGO", "income", "client_payment"],
    ["TRF FROM MUMMY UPKEEP", "not_income", "family_support"],
    ["TRF FROM MY OPAY TO GTB", "not_income", "self_transfer"],
    ["PIGGYVEST WITHDRAWAL", "not_income", "self_transfer"],
    ["SAFELOCK MATURITY TO GTB", "not_income", "self_transfer"],
    ["ELEVATE PAY USD PAYOUT", "income", "platform_payout"],
    ["GUMROAD DIGITAL PRODUCT PAYOUT", "income", "creator_payout"],
    ["REVERSAL OF FAILED TRF", "not_income", "refund_reversal"],
    ["FAIRMONEY LOAN DISBURSEMENT", "not_income", "loan"],
    ["AJO CONTRIBUTION PAYOUT", "not_income", "ajo_payout"],
    ["TRF FROM IBRAHIM MUSA", "unsure", "unknown"],
  ])("%s → %s", (narration, category, reason) => {
    const r = t(narration);
    expect(r.category).toBe(category);
    expect(r.reason).toBe(reason);
  });

  it.each(["TRF FROM GIFT OKORO", "NIP/GTB/GIFT ADAMS"])("treats Gift as a first name in %s", (n) => {
    expect(t(n)).toMatchObject({ category: "unsure", reason: "unknown" });
  });

  it("only treats Uber/Bolt as driver earnings when the narration says payout", () => {
    expect(t("UBER BV DRIVER PAYOUT").category).toBe("income");
    expect(t("BOLT OPERATIONS WEEKLY EARNINGS").category).toBe("income");
    expect(t("TRF/TEMI/MY HALF OF THE UBER").category).toBe("unsure");
  });

  it("still reads a family gift as not income", () => {
    expect(t("TRF FROM UNCLE BEN GIFT").category).toBe("not_income");
  });

  it("does not let a business hide a payment behind the word 'gift'", () => {
    const r = t("GIFT FROM BEAUTYHAUS VENTURES");
    expect(r.category).toBe("unsure");
    expect(r.reason).toBe("gift_label_on_business");
  });

  it("handles work support vs family support, POS transfers from family, and school fees accurately", () => {
    expect(t("TRF FROM CHUKWU - IT SUPPORT")).toMatchObject({ category: "income", reason: "client_payment" });
    expect(t("MONTHLY TECH SUPPORT")).toMatchObject({ category: "income", reason: "client_payment" });
    expect(t("CUSTOMER SUPPORT RETAINER")).toMatchObject({ category: "income", reason: "client_payment" });
    expect(t("POS TRANSFER FROM MUMMY UPKEEP")).toMatchObject({ category: "not_income", reason: "family_support" });
    expect(t("PAYMENT FOR SCHOOL FEES")).toMatchObject({ category: "not_income", reason: "family_support" });
    expect(t("PAYMENT FOR WEDDING SHOOT")).toMatchObject({ category: "income", reason: "client_payment" });
    expect(t("TRF FROM DADDY SCHOOL FEES SUPPORT")).toMatchObject({ category: "not_income", reason: "family_support" });
  });

  it.each([
    "TRF FROM EMEKA NWOSU FOR WEBSITE BUILD",
    "NIP CR/MOBILE/AMAKA EZE/PHOTO SHOOT DEPOSIT",
    "NIP FRM TUNDE AKANDE-COPYWRITING",
    "TRF FROM: NNEKA OBI|VIDEO EDIT",
    "thumbnail designs x4",
    "TRF FROM BISI - BRANDING BALANCE",
    "VOICE OVER FOR RADIO JINGLE",
    "SOCIAL MEDIA MGT NOV",
    "TRF FROM KUNLE FOR UI/UX",
  ])("reads the work in %s as income", (n) => {
    expect(t(n)).toMatchObject({ category: "income", reason: "client_payment" });
  });

  it("reads a payment from a production or solutions company as income, but not a family member's", () => {
    expect(t("INTERBANK CREDIT - FROM YEMI ALADE PRODUCTIONS")).toMatchObject({ category: "income", reason: "client_payment" });
    expect(t("TRF FROM BRIGHT SOLUTIONS")).toMatchObject({ category: "income" });
    expect(t("TRF FROM MUMMY FOR LESSONS")).toMatchObject({ category: "not_income", reason: "family_support" });
    expect(t("TRF FROM BOYFRIEND FOR HAIR")).toMatchObject({ category: "not_income", reason: "family_support" });
    expect(t("TRF FROM HUBBY - XMAS SHOPPING")).toMatchObject({ category: "not_income", reason: "family_support" });
  });
});

describe("similarKey / groupBySender", () => {
  it("groups monthly lines that only differ by numbers", () => {
    expect(similarKey("TRF FROM ACME LTD INV-102")).toBe(similarKey("TRF FROM ACME LTD INV-104"));
    expect(similarKey("PAYONEER PAYOUT TO GTB 0123456789")).toBe("PAYONEER PAYOUT TO GTB #");
  });

  it("sorts unsure groups first, then by total", () => {
    const g = groupBySender([t("PAYONEER 1", 900), t("PAYONEER 2", 800), t("TRF FROM ADA", 50), t("UPKEEP FROM MUM", 100)]);
    expect(g.map((x) => x.label)).toEqual(["TRF FROM ADA", "PAYONEER", "UPKEEP FROM MUM"]);
    expect(g[1]).toMatchObject({ total: 1700, category: "income" });
  });
});

describe("totalsOf", () => {
  it("splits inflow into income, not income and unsure", () => {
    const tot = totalsOf([t("PAYONEER", 500), t("UPKEEP FROM MUM", 200), t("TRF FROM ADA", 100)]);
    expect(tot).toMatchObject({ inflow: 800, income: 500, notIncome: 200, unsure: 100 });
  });
});

describe("redactNarration", () => {
  it("removes account numbers, masked accounts, phone numbers, and bank refs without breaking normal words", () => {
    expect(redactNarration("PAYOUT TO GTB 0123456789 CALL 08031234567")).toBe("PAYOUT TO GTB [acct] CALL [phone]");
    expect(redactNarration("ACCT 01******89 +234-803-123-4567 NIP20260314009911 COMMUNICATIONS")).toBe(
      "ACCT [acct] [phone] [ref] COMMUNICATIONS",
    );
  });

  it("keeps work descriptions after '/' intact when the sender precedes the slash", () => {
    expect(redactNarration("TRF FROM ADEKUNLE BOLA / GRAPHICS")).toBe("TRF FROM [NAME] / GRAPHICS");
    expect(redactNarration("TRF FROM OLA / COPYWRITING")).toBe("TRF FROM [NAME] / COPYWRITING");
    expect(redactNarration("TOBI BALOGUN — UI/UX design")).toBe("[NAME] — UI/UX design");
    expect(redactNarration(redactNarration("TRF FROM ADEKUNLE BOLA / GRAPHICS"))).toBe("TRF FROM [NAME] / GRAPHICS");
  });
});

describe("sortedBy", () => {
  it("counts who decided each line, with open questions apart", () => {
    const base = { date: "2026-01-01", amount: 1, reason: "unknown" as const, confidence: 1, explanation: "" };
    const lines = [
      { ...base, id: "a", narration: "a", category: "income" as const, source: "rule" as const },
      { ...base, id: "b", narration: "b", category: "not_income" as const, source: "ai" as const },
      { ...base, id: "c", narration: "c", category: "income" as const, source: "user" as const },
      { ...base, id: "d", narration: "d", category: "unsure" as const, source: "rule" as const },
    ];
    expect(sortedBy(lines)).toEqual({ rule: 1, ai: 1, user: 1, open: 1 });
  });
});
