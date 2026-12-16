// End-to-end accuracy check on the demo statements in demo-files/:
// parse (CSV, Excel, PDF, alerts) → rules → Claude for unclear lines → compare
// with the hand-written expected labels in ground-truth.ts.
//
// Run: npm run eval:demo   (needs the dev server with ANTHROPIC_API_KEY, or EVAL_URL)
// Each run sends only the lines the rules could not decide; cost is a fraction of a cent.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import * as legacyPdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { expect, it } from "vitest";
import { classifyAll } from "../lib/classify";
import { parseAlerts, parseStatementCSV, parseStatementSpreadsheet } from "../lib/parse";
import { parseStatementPdf } from "../lib/pdf";
import { redactNarration } from "../lib/redact";
import type { Category, ClassifiedTxn, ClassifyResponse, ParseResult } from "../lib/types";
import { isCorrect, truthFor, type Truth } from "./ground-truth";

const pdfjs = legacyPdfjs as unknown as typeof import("pdfjs-dist");
const DIR = "demo-files";
const URL_ = process.env.EVAL_URL ?? "http://localhost:3210/api/classify";
const RUNS = Number(process.env.EVAL_RUNS ?? 3);
const OUT = process.env.EVAL_OUT ?? "evidence/ai-accuracy";

type EvalFile = { file: string; kind: "csv" | "xlsx" | "pdf" | "alerts"; password?: string };

// EVAL_SET=public runs the fictional sample PDFs shipped in public/samples/ instead.
const PUBLIC: EvalFile[] = [
  { file: "public/samples/sample-opay-style-statement.pdf", kind: "pdf" },
  { file: "public/samples/sample-gtbank-style-statement-locked.pdf", kind: "pdf", password: "2026" },
  { file: "public/samples/sample-access-style-statement.pdf", kind: "pdf" },
];

const DEMO: EvalFile[] = [
  { file: "demo-gtbank-freelancer-2026.csv", kind: "csv" },
  { file: "demo-access-under-800k-2026.csv", kind: "csv" },
  { file: "demo-kuda-creator-2026.xlsx", kind: "xlsx" },
  { file: "demo-gtbank-statement-2026.pdf", kind: "pdf" },
  { file: "demo-opay-statement-2026.pdf", kind: "pdf" },
  { file: "demo-opay-alerts-2026.txt", kind: "alerts" },
];

const FILES = process.env.EVAL_SET === "public" ? PUBLIC : DEMO;
const pathOf = (f: EvalFile) => (f.file.includes("/") ? f.file : `${DIR}/${f.file}`);

async function parse(f: EvalFile): Promise<ParseResult> {
  const path = pathOf(f);
  if (f.kind === "csv") return parseStatementCSV(readFileSync(path, "utf8"));
  if (f.kind === "alerts") return parseAlerts(readFileSync(path, "utf8"));
  const buf = readFileSync(path);
  if (f.kind === "xlsx") return parseStatementSpreadsheet(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  return parseStatementPdf(new Uint8Array(buf), { pdfjs, password: f.password });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function askAi(lines: ClassifiedTxn[]): Promise<{ res: ClassifyResponse; ms: number }> {
  const t0 = Date.now();
  const results: ClassifyResponse["results"] = [];
  for (let i = 0; i < lines.length; i += 40) {
    const items = lines.slice(i, i + 40).map((l) => ({ id: l.id, narration: redactNarration(l.narration), amount: l.amount }));
    const r = await fetch(URL_, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items }) });
    if (!r.ok) throw new Error(`classify ${r.status}: ${await r.text()}`);
    results.push(...((await r.json()) as ClassifyResponse).results);
  }
  return { res: { results }, ms: Date.now() - t0 };
}

interface Row {
  file: string;
  date: string;
  narration: string;
  amount: number;
  rule: Category;
  ai: (Category | null)[]; // per run; null when the rules decided
  final: Category[]; // per run
  truth?: Truth;
}

const pct = (n: number, d: number) => (d ? `${((n / d) * 100).toFixed(1)}%` : "n/a");
const naira = (n: number) => `₦${Math.round(n).toLocaleString("en-NG")}`;

it(
  "demo statements: parsing, rules and AI accuracy",
  async () => {
    if (!FILES.some((f) => existsSync(pathOf(f)))) {
      console.warn("no eval files found, skipping");
      return;
    }
    const rows: Row[] = [];
    const fileStats: { file: string; kind: string; credits: number; debits: number; method?: string; warnings: string[] }[] = [];
    const latencies: number[] = [];

    for (const f of FILES) {
      if (!existsSync(pathOf(f))) continue;
      const parsed = await parse(f);
      fileStats.push({
        file: f.file,
        kind: f.kind,
        credits: parsed.txns.length,
        debits: parsed.skippedDebits,
        method: "method" in parsed ? String((parsed as { method?: string }).method) : undefined,
        warnings: parsed.warnings,
      });
      const labelled = classifyAll(parsed.txns);
      const unclear = labelled.filter((t) => t.category === "unsure");
      const perRun: Map<string, Category>[] = [];
      for (let run = 0; run < RUNS; run++) {
        const m = new Map<string, Category>();
        if (unclear.length) {
          const { res, ms } = await askAi(unclear);
          latencies.push(ms);
          for (const r of res.results) m.set(r.id, r.category);
          await sleep(3500); // stay under the route's 20 requests/minute limit
        }
        perRun.push(m);
      }
      for (const t of labelled) {
        const ai = perRun.map((m) => (t.category === "unsure" ? (m.get(t.id) ?? "unsure") : null));
        rows.push({
          file: f.file,
          date: t.date,
          narration: t.narration,
          amount: t.amount,
          rule: t.category,
          ai,
          final: ai.map((a) => (t.category === "unsure" ? (a === "unsure" || a == null ? "unsure" : a) : t.category)),
          truth: truthFor(t.narration),
        });
      }
    }

    const judged = rows.filter((r) => r.truth);
    const unjudged = rows.filter((r) => !r.truth);
    const byRules = judged.filter((r) => r.rule !== "unsure");
    const toAi = judged.filter((r) => r.rule === "unsure");

    const ruleCorrect = byRules.filter((r) => isCorrect(r.truth!, r.rule)).length;
    const aiCorrectPerRun = Array.from({ length: RUNS }, (_, k) => toAi.filter((r) => isCorrect(r.truth!, r.ai[k] ?? "unsure")).length);
    const finalCorrectPerRun = Array.from({ length: RUNS }, (_, k) => judged.filter((r) => isCorrect(r.truth!, r.final[k])).length);
    const moneyTotal = judged.reduce((s, r) => s + r.amount, 0);
    const moneyCorrectPerRun = Array.from({ length: RUNS }, (_, k) =>
      judged.filter((r) => isCorrect(r.truth!, r.final[k])).reduce((s, r) => s + r.amount, 0),
    );
    const consistent = toAi.filter((r) => new Set(r.ai).size === 1).length;
    // Tax-relevant mistakes: real income marked not income (under-reports tax) and the reverse.
    const missedIncome = (k: number) => judged.filter((r) => r.truth!.expected === "income" && r.final[k] === "not_income");
    const falseIncome = (k: number) => judged.filter((r) => r.truth!.expected === "not_income" && r.final[k] === "income");

    const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / (xs.length || 1);
    const summary = {
      date: new Date().toISOString(),
      endpoint: URL_,
      model: "claude-haiku-5-5",
      runs: RUNS,
      files: fileStats,
      lines: rows.length,
      judged: judged.length,
      unjudged: unjudged.map((r) => `${r.file}: ${r.narration}`),
      rules: { decided: byRules.length, correct: ruleCorrect, precision: pct(ruleCorrect, byRules.length), leftForAi: toAi.length },
      ai: {
        linesPerRun: toAi.length,
        correctPerRun: aiCorrectPerRun,
        accuracyMean: pct(mean(aiCorrectPerRun), toAi.length),
        consistentAcrossRuns: `${consistent}/${toAi.length}`,
        latencyMsMean: Math.round(mean(latencies)),
        latencyMsMax: Math.max(0, ...latencies),
      },
      endToEnd: {
        correctPerRun: finalCorrectPerRun,
        accuracyMean: pct(mean(finalCorrectPerRun), judged.length),
        moneyWeightedMean: pct(mean(moneyCorrectPerRun), moneyTotal),
        missedIncomePerRun: Array.from({ length: RUNS }, (_, k) => missedIncome(k).length),
        falseIncomePerRun: Array.from({ length: RUNS }, (_, k) => falseIncome(k).length),
      },
      mistakes: judged
        .filter((r) => r.final.some((c) => !isCorrect(r.truth!, c)))
        .map((r) => ({
          file: r.file,
          narration: r.narration,
          amount: r.amount,
          expected: r.truth!.expected,
          rule: r.rule,
          final: r.final,
          why: r.truth!.why,
        })),
      aiDecisions: toAi.map((r) => ({ file: r.file, narration: r.narration, expected: r.truth!.expected, ai: r.ai })),
    };

    mkdirSync("evidence", { recursive: true });
    writeFileSync(`${OUT}.json`, JSON.stringify(summary, null, 2) + "\n");

    const md: string[] = [
      `# AI accuracy on the demo statements`,
      ``,
      `${summary.date} · ${summary.model} via \`${URL_}\` · ${RUNS} runs · expected labels written by hand in \`evals/ground-truth.ts\` before reading any AI output.`,
      ``,
      `## Parsing`,
      ``,
      `| File | Format | Credits read | Debits skipped | Notes |`,
      `|---|---|---|---|---|`,
      ...fileStats.map((s) => `| ${s.file} | ${s.kind}${s.method ? ` (${s.method})` : ""} | ${s.credits} | ${s.debits} | ${s.warnings.join(" ") || "—"} |`),
      ``,
      `## Labels`,
      ``,
      `| Stage | Lines | Correct | Accuracy |`,
      `|---|---|---|---|`,
      `| Rules (decided on their own) | ${byRules.length} | ${ruleCorrect} | ${summary.rules.precision} |`,
      `| Claude Haiku 5.5 (lines the rules left unclear), mean of ${RUNS} runs | ${toAi.length} | ${aiCorrectPerRun.join(" / ")} | ${summary.ai.accuracyMean} |`,
      `| End to end (every inflow) | ${judged.length} | ${finalCorrectPerRun.join(" / ")} | ${summary.endToEnd.accuracyMean} |`,
      `| End to end, weighted by naira | ${naira(moneyTotal)} | — | ${summary.endToEnd.moneyWeightedMean} |`,
      ``,
      `- AI gave the same label in all ${RUNS} runs for ${summary.ai.consistentAcrossRuns} lines.`,
      `- AI latency per statement: mean ${summary.ai.latencyMsMean} ms, max ${summary.ai.latencyMsMax} ms.`,
      `- Real income marked "not income" (would under-report tax), per run: ${summary.endToEnd.missedIncomePerRun.join(" / ")}.`,
      `- Non-income marked "income" (would over-report tax), per run: ${summary.endToEnd.falseIncomePerRun.join(" / ")}.`,
      unjudged.length ? `- Lines without an expected label (not scored): ${unjudged.length}.` : `- Every inflow had an expected label.`,
      ``,
      `## What the AI decided`,
      ``,
      `| File | Narration | Expected | AI (per run) |`,
      `|---|---|---|---|`,
      ...summary.aiDecisions.map((d) => `| ${d.file} | ${d.narration} | ${d.expected} | ${d.ai.join(", ")} |`),
      ``,
      `## Mistakes`,
      ``,
      ...(summary.mistakes.length
        ? [
            `| File | Narration | Amount | Expected | Got (per run) |`,
            `|---|---|---|---|---|`,
            ...summary.mistakes.map((m) => `| ${m.file} | ${m.narration} | ${naira(m.amount)} | ${m.expected} | ${m.final.join(", ")} |`),
          ]
        : ["None."]),
      ``,
    ];
    writeFileSync(`${OUT}.md`, md.join("\n"));
    console.log(md.join("\n"));
    expect(judged.length).toBeGreaterThan(0);
  },
  600_000,
);
