// Generalisation check: held-out narrations through rules + Claude, 3 runs.
// Run: npm run eval:demo (runs every *.eval.ts)

import { mkdirSync, writeFileSync } from "node:fs";
import { expect, it } from "vitest";
import { classifyAll } from "../lib/classify";
import { redactNarration } from "../lib/redact";
import type { Category, ClassifyResponse } from "../lib/types";
import { HELD_OUT, HELD_OUT_V2, type HeldOut } from "./heldout";

const URL_ = process.env.EVAL_URL ?? "http://localhost:3210/api/classify";
const RUNS = Number(process.env.EVAL_RUNS ?? 3);

const ok = (expected: string, alsoOk: Category[] | undefined, got: Category) =>
  got === (expected === "ask" ? "unsure" : expected) || (alsoOk ?? []).includes(got);

async function runSet(SET: HeldOut[], title: string, outFile: string) {
    const txns = SET.map((h, i) => ({ id: `h${i}`, date: "2026-06-01", narration: h.narration, amount: h.amount }));
    const ruled = classifyAll(txns);
    const unclear = ruled.filter((t) => t.category === "unsure");
    const runs: Map<string, { category: Category; explanation: string }>[] = [];
    const latencies: number[] = [];
    for (let k = 0; k < RUNS; k++) {
      const t0 = Date.now();
      const r = await fetch(URL_, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: unclear.map((t) => ({ id: t.id, narration: redactNarration(t.narration), amount: t.amount })) }),
      });
      if (!r.ok) throw new Error(`classify ${r.status}: ${await r.text()}`);
      latencies.push(Date.now() - t0);
      const res = (await r.json()) as ClassifyResponse;
      runs.push(new Map(res.results.map((x) => [x.id, { category: x.category, explanation: x.explanation }])));
      await new Promise((s) => setTimeout(s, 3500));
    }

    const rows = SET.map((h, i) => {
      const rule = ruled[i];
      const final = runs.map((m) => (rule.category === "unsure" ? (m.get(rule.id)?.category ?? "unsure") : rule.category));
      return { ...h, byRules: rule.category !== "unsure", rule: rule.category, final, explanation: runs[0].get(rule.id)?.explanation ?? rule.explanation };
    });
    const rulesRows = rows.filter((r) => r.byRules);
    const aiRows = rows.filter((r) => !r.byRules);
    const count = (rs: typeof rows, k: number) => rs.filter((r) => ok(r.expected, r.alsoOk, r.final[k])).length;
    const perRun = (rs: typeof rows) => Array.from({ length: RUNS }, (_, k) => count(rs, k));
    const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / (xs.length || 1);
    const pct = (n: number, d: number) => (d ? `${((n / d) * 100).toFixed(1)}%` : "n/a");
    const strict = (rs: typeof rows, k: number) => rs.filter((r) => r.final[k] === (r.expected === "ask" ? "unsure" : r.expected)).length;
    const consistent = aiRows.filter((r) => new Set(r.final).size === 1).length;

    const md = [
      `# ${title}`,
      ``,
      `${new Date().toISOString()} · ${RUNS} runs · ${SET.length} narrations, labels written before running (\`evals/heldout.ts\`).`,
      ``,
      `| Stage | Lines | Correct per run | Accuracy | Strict (first-choice label only) |`,
      `|---|---|---|---|---|`,
      `| Rules | ${rulesRows.length} | ${perRun(rulesRows).join(" / ")} | ${pct(mean(perRun(rulesRows)), rulesRows.length)} | ${pct(mean(Array.from({ length: RUNS }, (_, k) => strict(rulesRows, k))), rulesRows.length)} |`,
      `| Claude Haiku 5.5 | ${aiRows.length} | ${perRun(aiRows).join(" / ")} | ${pct(mean(perRun(aiRows)), aiRows.length)} | ${pct(mean(Array.from({ length: RUNS }, (_, k) => strict(aiRows, k))), aiRows.length)} |`,
      `| End to end | ${rows.length} | ${perRun(rows).join(" / ")} | ${pct(mean(perRun(rows)), rows.length)} | ${pct(mean(Array.from({ length: RUNS }, (_, k) => strict(rows, k))), rows.length)} |`,
      ``,
      `- Same AI label in all ${RUNS} runs: ${consistent}/${aiRows.length}. Latency per request: mean ${Math.round(mean(latencies))} ms.`,
      `- "Accuracy" accepts a second answer where a careful person could also give it (e.g. asking about a flatmate's rent share); "Strict" counts only the first-choice label.`,
      ``,
      `| Narration | Expected | Also OK | Decided by | Got (per run) | Explanation shown (run 1) |`,
      `|---|---|---|---|---|---|`,
      ...rows.map(
        (r) =>
          `| ${r.narration} | ${r.expected} | ${(r.alsoOk ?? []).join(", ") || "—"} | ${r.byRules ? "rules" : "AI"} | ${r.final.join(", ")}${r.final.every((f) => ok(r.expected, r.alsoOk, f)) ? "" : " ❌"} | ${r.explanation.replace(/\|/g, "/")} |`,
      ),
      ``,
    ].join("\n");
    mkdirSync("evidence", { recursive: true });
    writeFileSync(outFile, md);
    writeFileSync(
      outFile.replace(/\.md$/, ".json"),
      JSON.stringify(
        {
          title,
          date: new Date().toISOString(),
          runs: RUNS,
          rules: { lines: rulesRows.length, correctPerRun: perRun(rulesRows) },
          ai: { lines: aiRows.length, correctPerRun: perRun(aiRows), consistent: consistent, latencyMsMean: Math.round(mean(latencies)) },
          endToEnd: { lines: rows.length, correctPerRun: perRun(rows), strictPerRun: Array.from({ length: RUNS }, (_, k) => strict(rows, k)) },
          rows: rows.map((r) => ({ narration: r.narration, expected: r.expected, alsoOk: r.alsoOk ?? [], decidedBy: r.byRules ? "rules" : "ai", got: r.final })),
        },
        null,
        2,
      ) + "\n",
    );
    console.log(md);
    expect(rows.length).toBe(SET.length);
}

it("held-out v1: rules + AI accuracy", () => runSet(HELD_OUT, "Held-out narrations v1: rules + Claude Haiku 5.5", "evidence/ai-accuracy-heldout-v1.md"), 600_000);
it("held-out v2: rules + AI accuracy", () => runSet(HELD_OUT_V2, "Held-out narrations v2 (fresh, after fixes): rules + Claude Haiku 5.5", "evidence/ai-accuracy-heldout-v2.md"), 600_000);
