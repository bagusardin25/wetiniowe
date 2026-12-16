import { describe, expect, it } from "vitest";
import { classifyAll } from "./classify";
import { applySenderRules, REMEMBERED_EXPLANATION, type SenderRuleMap } from "./rules-store";

describe("applySenderRules", () => {
  it("applies remembered sender choices to matching future narrations and skips own-account matches", () => {
    const txns = classifyAll([
      { id: "1", date: "2026-04-02", narration: "TRF FROM IBRAHIM MUSA REF 991", amount: 65_000 },
      { id: "2", date: "2026-04-03", narration: "TRF FROM IBRAHIM MUSA REF 992", amount: 70_000 },
      { id: "3", date: "2026-04-04", narration: "TRF FROM OWN KUDA", amount: 200_000 },
    ]);
    txns[2] = {
      ...txns[2],
      reason: "self_transfer",
      category: "not_income",
      explanation: "Matches the ₦200,000 that left your Kuda account on 04 Apr. Money moved between your own accounts isn't income.",
    };

    const rules: SenderRuleMap = {
      "TRF FROM IBRAHIM MUSA REF #": { category: "income", label: "TRF FROM IBRAHIM MUSA REF", updatedAt: "2026-12-17T00:00:00.000Z" },
      "TRF FROM OWN KUDA": { category: "income", label: "TRF FROM OWN KUDA", updatedAt: "2026-12-17T00:00:00.000Z" },
    };

    const res = applySenderRules(txns, rules);
    expect(res.applied).toBe(2);
    expect(res.txns[0]).toMatchObject({ category: "income", source: "user", explanation: REMEMBERED_EXPLANATION });
    expect(res.txns[1]).toMatchObject({ category: "income", source: "user", explanation: REMEMBERED_EXPLANATION });
    // Own-account matched transfer must stay untouched.
    expect(res.txns[2].category).toBe("not_income");
    expect(res.txns[2].explanation).toContain("Matches the ₦200,000");
  });

  it("returns input unchanged when no rules exist", () => {
    const txns = classifyAll([{ id: "1", date: "2026-04-02", narration: "TRF FROM SOMEONE", amount: 50_000 }]);
    const res = applySenderRules(txns, {});
    expect(res.applied).toBe(0);
    expect(res.txns).toBe(txns);
  });
});
