import { readFileSync } from "node:fs";
import * as legacyPdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import { accountLabel, applyOwnTransfers, dropOverlap, matchOwnTransfers, sameStatement, tagAccount } from "./accounts";
import { classifyAll } from "./classify";
import { parseStatementCSV } from "./parse";
import { parseStatementPdf } from "./pdf";
import { detectReliefs } from "./reliefs";
import type { Txn } from "./types";

const t = (id: string, date: string, narration: string, amount: number): Txn => ({ id, date, narration, amount });

describe("accountLabel", () => {
  it.each([
    ["sample-gtbank-style-statement-locked.pdf", "GTBank"],
    ["Kuda_Statement_Jan-Dec.xlsx", "Kuda"],
    ["opay-history.pdf", "OPay"],
    ["statement.csv", "statement"],
  ])("%s → %s", (name, label) => expect(accountLabel(name)).toBe(label));
});

describe("matchOwnTransfers", () => {
  const gtb = tagAccount({ txns: [t("c1", "2026-07-30", "TRF FROM TOLU ADEYEMI", 400_000)], outflows: [t("d1", "2026-01-12", "TO KUDA", 200_000)] }, 0, "GTBank");
  const kuda = tagAccount(
    {
      txns: [t("c1", "2026-01-13", "TOLU ADEYEMI — From GTBank", 200_000), t("c2", "2026-02-15", "CLIENT", 400_000)],
      outflows: [t("d1", "2026-07-29", "TO GTBANK", 400_000)],
    },
    1,
    "Kuda",
  );

  it("pairs a credit with a same-amount debit from another account, up to 3 days earlier", () => {
    const m = matchOwnTransfers([gtb, kuda]);
    expect(m.map((x) => [x.inId, x.outId, x.fromAccount, x.toAccount])).toEqual([
      ["a2-c1", "d1", "GTBank", "Kuda"],
      ["c1", "a2-d1", "Kuda", "GTBank"],
    ]);
  });

  it("never pairs within one account, outside the date window, or twice with one debit", () => {
    const same = tagAccount({ txns: [t("c1", "2026-03-02", "X", 5_000)], outflows: [t("d1", "2026-03-01", "TRANSFER TO KUDA", 5_000)] }, 0, "OPay");
    const late = tagAccount({ txns: [t("c1", "2026-03-09", "X", 5_000), t("c2", "2026-03-02", "X", 5_000), t("c3", "2026-03-03", "X", 5_000)], outflows: [] }, 1, "Kuda");
    const m = matchOwnTransfers([same, late]);
    expect(m).toHaveLength(1);
    expect(m[0].inId).toBe("a2-c2");
  });

  it("stamps matched credits as your own money moved, but never overrides your answer", () => {
    const labelled = classifyAll([...gtb.txns, ...kuda.txns]);
    labelled[0] = { ...labelled[0], category: "income", source: "user" };
    const out = applyOwnTransfers(labelled, matchOwnTransfers([gtb, kuda]));
    expect(out.find((x) => x.id === "c1")).toMatchObject({ category: "income", source: "user" });
    expect(out.find((x) => x.id === "a2-c1")).toMatchObject({ category: "not_income", reason: "self_transfer" });
    expect(out.find((x) => x.id === "a2-c1")!.explanation).toContain("left your GTBank account on 12 Jan");
  });

  it("recognises the same statement added twice", () => {
    expect(sameStatement(gtb, { txns: gtb.txns.map((x) => ({ ...x })) })).toBe(true);
    expect(sameStatement(gtb, kuda)).toBe(false);
  });

  it("never lets a debit on account A cancel a credit with the same narration on account B in dropOverlap", () => {
    const a = tagAccount({ txns: [], outflows: [t("d1", "2026-03-10", "OWN ACCT TRANSFER", 200_000)] }, 0, "GTBank");
    const res = dropOverlap([a], { txns: [t("c1", "2026-03-10", "OWN ACCT TRANSFER", 200_000)], outflows: [] });
    expect(res.dropped).toBe(0);
    expect(res.txns).toHaveLength(1);
  });
});

describe("Tolu's two sample accounts (GTBank-style PDF + Kuda-style CSV)", () => {
  it("finds both transfers between them and the reliefs in both", async () => {
    const pdfjs = legacyPdfjs as unknown as typeof import("pdfjs-dist");
    const gtbParsed = await parseStatementPdf(new Uint8Array(readFileSync("public/samples/sample-gtbank-style-statement-locked.pdf")), {
      pdfjs,
      password: "2026",
    });
    const kudaParsed = parseStatementCSV(readFileSync("public/samples/sample-kuda-style-statement.csv", "utf8"));
    expect(kudaParsed.warnings).toEqual([]);
    expect(kudaParsed.txns).toHaveLength(5);
    expect(kudaParsed.outflows.length).toBeGreaterThanOrEqual(27);

    const gtb = tagAccount(gtbParsed, 0, "GTBank");
    const kuda = tagAccount(kudaParsed, 1, "Kuda");
    const m = matchOwnTransfers([gtb, kuda]);
    expect(m.map((x) => [x.amount, x.fromAccount, x.toAccount])).toEqual([
      [200_000, "Kuda", "GTBank"],
      [400_000, "GTBank", "Kuda"],
    ]);

    const found = detectReliefs([...gtb.outflows, ...kuda.outflows], gtbParsed.period);
    const byField = (f: string) => found.filter((g) => g.field === f).reduce((s, g) => s + g.annual, 0);
    expect(byField("annualRent")).toBe(650_000);
    expect(byField("pensionAnnual")).toBe(240_000);
    expect(byField("businessExpensesAnnual")).toBe(24_600 * 2 + 15_000 * 12 + 54_000);
  });
});
