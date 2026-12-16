"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { accountLabel, applyOwnTransfers, dropOverlap, matchOwnTransfers, sameStatement, tagAccount, type Account, type OwnTransfer } from "@/lib/accounts";
import { suggestLabels } from "@/lib/api";
import { classifyAll } from "@/lib/classify";
import { DEFAULT_DETAILS } from "@/lib/defaults";
import { periodOf } from "@/lib/parse";
import { estimatePaye, salaryLines } from "@/lib/paye";
import { applyFound, defaultOff, detectReliefs } from "@/lib/reliefs";
import { getPersona, type Persona } from "@/lib/samples";
import { clearSession, saveSession, type SavedSession, type SavedSource } from "@/lib/session";
import type { Category, ClassifiedTxn, Details, ParseResult, StatementPeriod } from "@/lib/types";
import AddStatement from "./AddStatement";
import Analyzing, { type AnalysisSummary } from "./Analyzing";
import DetailsForm from "./DetailsForm";
import Home from "./Home";
import { useHtmlLang } from "./i18n";
import Receipt from "./Receipt";
import SortView from "./SortView";

export { DEFAULT_DETAILS };

export type Step = "home" | "add" | "sort" | "details" | "receipt";
/** `sample` marks one of the fictional statement files from public/samples/. */
export type Source = { kind: "sample"; persona: Persona } | { kind: "file"; name: string; sample?: boolean } | { kind: "paste" };
export type AiStatus = "idle" | "loading" | "done" | "error";
export type Loaded = { parsed: ParseResult; src: Source };

interface LoadedAccount extends Account {
  source: Source;
}

function labelFor(src: Source): string {
  if (src.kind === "sample") return `${src.persona.name}'s bank`;
  if (src.kind === "paste") return "Alerts";
  return accountLabel(src.name);
}

/** "GTBank", then "GTBank 2" for a second GTBank statement, so transfers between them still match. */
function uniqueLabel(label: string, taken: string[]): string {
  if (!taken.includes(label)) return label;
  let n = 2;
  while (taken.includes(`${label} ${n}`)) n++;
  return `${label} ${n}`;
}

const toSaved = (s: Source): SavedSource => (s.kind === "sample" ? { kind: "sample", personaId: s.persona.id } : s);
const fromSaved = (s: SavedSource): Source | null => {
  if (s.kind !== "sample") return s;
  const persona = getPersona(s.personaId);
  return persona ? { kind: "sample", persona } : null;
};

/** Earliest start and latest end across the statements, in months. */
function mergedPeriod(accounts: Account[]): StatementPeriod | null {
  return periodOf(accounts.flatMap((a) => a.txns));
}

export default function WetinApp() {
  useHtmlLang();
  const [step, setStep] = useState<Step>("home");
  const [accounts, setAccounts] = useState<LoadedAccount[]>([]);
  const [txns, setTxns] = useState<ClassifiedTxn[]>([]);
  const [ownTransfers, setOwnTransfers] = useState<OwnTransfer[]>([]);
  const [period, setPeriod] = useState<StatementPeriod | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [ai, setAi] = useState<AiStatus>("idle");
  const [details, setDetails] = useState<Details>(DEFAULT_DETAILS);
  const [foundOff, setFoundOff] = useState<string[]>([]);
  const [addMode, setAddMode] = useState<"first" | "another">("first");
  const [remember, setRemember] = useState(false);
  const [furthest, setFurthest] = useState<"sort" | "receipt">("sort");
  const [analysis, setAnalysis] = useState<AnalysisSummary | null>(null);
  // Pasted alerts survive going back from the next screen.
  const [pasteText, setPasteText] = useState("");
  const runId = useRef(0);

  const source = accounts[0]?.source ?? null;

  // Reliefs found in money out, leaving out the debits that were transfers to your own accounts.
  const found = useMemo(() => {
    const ownOut = new Set(ownTransfers.map((m) => m.outId));
    return detectReliefs(
      accounts.flatMap((a) => a.outflows).filter((o) => !ownOut.has(o.id)),
      period,
    );
  }, [accounts, ownTransfers, period]);

  // Salary that may have had PAYE taken out already, for the question on the reliefs screen.
  const salary = useMemo(() => {
    const lines = salaryLines(txns);
    const total = lines.reduce((s, t) => s + t.amount, 0);
    const months = period?.months ?? 12;
    const factor = details.projectToFullYear && months < 12 ? 12 / months : 1;
    return { count: lines.length, total, estimate: estimatePaye(total * factor) };
  }, [txns, period, details.projectToFullYear]);

  // Crypto sales the user counted as income: the reliefs screen asks what they cost.
  const crypto = useMemo(() => {
    const lines = txns.filter((t) => t.reason === "crypto_sale" && t.category === "income");
    return { count: lines.length, total: lines.reduce((s, t) => s + t.amount, 0) };
  }, [txns]);

  // Browser back button moves between steps instead of leaving the app.
  useEffect(() => {
    history.replaceState({ step: "home" }, "");
    const onPop = (e: PopStateEvent) => setStep((e.state?.step as Step) ?? "home");
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Survive a refresh in this tab; keep it on the device only when asked.
  useEffect(() => {
    if (!txns.length) return;
    saveSession({
      sources: accounts.map((a) => toSaved(a.source)),
      accounts: accounts.map(({ label, txns: t, outflows }) => ({ label, txns: t, outflows })),
      txns,
      period,
      warnings,
      details,
      foundOff,
      remember,
      step: furthest,
    });
  }, [accounts, txns, period, warnings, details, foundOff, remember, furthest]);

  const go = useCallback((next: Step) => {
    setStep(next);
    if (next === "receipt") setFurthest("receipt");
    history.pushState({ step: next }, "");
    window.scrollTo({ top: 0 });
  }, []);

  const back = useCallback(() => history.back(), []);

  /** Ask the AI about lines the rules left unsure. Your own answers and later loads win. */
  const askAi = useCallback(async (lines: ClassifiedTxn[]) => {
    const id = ++runId.current;
    // Crypto sales stay with the user: only they know what the crypto cost.
    const unclear = lines.filter((t) => t.category === "unsure" && t.source === "rule" && t.reason !== "crypto_sale");
    if (!unclear.length) {
      setAi("done");
      return;
    }
    setAi("loading");
    try {
      const { results } = await suggestLabels(unclear);
      if (id !== runId.current) return;
      const byId = new Map(results.map((r) => [r.id, r]));
      setTxns((prev) =>
        prev.map((t) => {
          const r = byId.get(t.id);
          // Keep the rule's own explanation when the AI can't decide either.
          if (!r || t.source !== "rule" || t.category !== "unsure" || r.category === "unsure") return t;
          return { ...t, category: r.category, reason: r.reason, confidence: r.confidence, explanation: r.explanation, source: "ai" };
        }),
      );
      setAi("done");
    } catch {
      if (id === runId.current) setAi("error");
    }
  }, []);

  /**
   * Load one or more statements. "first" starts over; "another" adds them to what is
   * already sorted, keeps your answers, and matches transfers between the accounts.
   * Returns an error message when nothing new was added.
   */
  const loadStatements = useCallback(
    (loads: Loaded[], mode: "first" | "another", preset?: Partial<Details>): string | null => {
      const base = mode === "first" ? [] : accounts;
      const next: LoadedAccount[] = [...base];
      const notes: string[] = [];
      for (const { parsed, src } of loads) {
        if (next.some((a) => sameStatement(a, tagAccount(parsed, 0, "")))) continue;
        // Two exports of one account with overlapping dates: count the shared lines once.
        const fresh = dropOverlap(next, parsed);
        if (fresh.dropped && !fresh.txns.length && !fresh.outflows.length) continue;
        const label = uniqueLabel(labelFor(src), next.map((a) => a.label));
        if (fresh.dropped) notes.push(`${fresh.dropped} ${fresh.dropped === 1 ? "line was" : "lines were"} already in another statement (the dates overlap), so ${fresh.dropped === 1 ? "it is" : "they are"} counted once.`);
        next.push({ ...tagAccount({ txns: fresh.txns, outflows: fresh.outflows }, next.length, label), source: src });
      }
      if (next.length === base.length) return "You already added this statement.";

      const known = new Map((mode === "first" ? [] : txns).map((t) => [t.id, t]));
      const added = next.slice(base.length).flatMap((a) => a.txns);
      const matches = matchOwnTransfers(next);
      const labelled = applyOwnTransfers([...known.values(), ...classifyAll(added)], matches);
      const merged = mergedPeriod(next);
      const ownOut = new Set(matches.map((m) => m.outId));
      const foundNow = detectReliefs(
        next.flatMap((a) => a.outflows).filter((o) => !ownOut.has(o.id)),
        merged,
      );

      // The sorting machine plays while the AI request runs, unless the user asked for less motion.
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!calm) {
        const counts = { income: 0, not_income: 0, unsure: 0 };
        for (const t of labelled) counts[t.category]++;
        setAnalysis({
          lines: labelled.length,
          accounts: next.length,
          matched: matches.length,
          income: counts.income,
          notIncome: counts.not_income,
          unsure: counts.unsure,
          reliefs: foundNow.length,
          preview: [...labelled]
            .sort((a, b) => a.date.localeCompare(b.date))
            .slice(0, 10)
            .map((t) => ({ narration: t.narration, amount: t.amount, category: t.category })),
        });
      }

      setAccounts(next);
      setOwnTransfers(matches);
      setTxns(labelled);
      setPeriod(merged);
      const noneIn = !labelled.length;
      setWarnings([
        ...loads.flatMap((l) => l.parsed.warnings).filter((w) => !(noneIn && /no money coming in|couldn't find any credit/i.test(w))),
        ...notes,
        ...(noneIn ? ["No money came in on this statement, so there is no income to tax from it. You may still need to file."] : []),
      ]);
      if (mode === "first") {
        const off = defaultOff(foundNow);
        setFoundOff(off);
        setFurthest("sort");
        // Stretching one or two months to a year is a guess: leave it to the user.
        setDetails(
          applyFound({ ...DEFAULT_DETAILS, projectToFullYear: (merged?.months ?? 12) >= 3, ...preset }, foundNow, (k) => !off.includes(k)),
        );
      } else {
        // New "looks like rent" groups start unticked when a payment that says rent exists.
        const seen = new Set(found.map((g) => g.key));
        const off = [...foundOff, ...defaultOff(foundNow).filter((k) => !seen.has(k))];
        setFoundOff(off);
        setDetails((d) => applyFound(d, foundNow, (k) => !off.includes(k)));
      }
      go("sort");
      void askAi(labelled);
      return null;
    },
    [accounts, txns, found, foundOff, go, askAi],
  );

  const loadStatement = useCallback(
    (parsed: ParseResult, src: Source, preset?: Partial<Details>) => {
      loadStatements([{ parsed, src }], "first", preset);
    },
    [loadStatements],
  );

  const restore = useCallback(
    (s: SavedSession) => {
      const restored: LoadedAccount[] = [];
      s.accounts.forEach((a, i) => {
        const src = fromSaved(s.sources[i]);
        if (src) restored.push({ ...a, source: src });
      });
      if (!restored.length) {
        clearSession();
        return;
      }
      runId.current++;
      setAccounts(restored);
      setOwnTransfers(matchOwnTransfers(restored));
      setTxns(s.txns);
      setPeriod(s.period);
      setWarnings(s.warnings);
      setDetails(s.details);
      setFoundOff(s.foundOff);
      setRemember(s.remember);
      setFurthest(s.step);
      setAi("done");
      setAnalysis(null);
      go(s.step);
    },
    [go],
  );

  const undoSnapshot = useRef<ClassifiedTxn[] | null>(null);

  const relabel = useCallback((ids: string[], category: Category) => {
    const set = new Set(ids);
    setTxns((prev) => {
      undoSnapshot.current = prev;
      return prev.map((t) => (set.has(t.id) ? { ...t, category, source: "user" } : t));
    });
  }, []);

  const undo = useCallback(() => {
    if (undoSnapshot.current) setTxns(undoSnapshot.current);
    undoSnapshot.current = null;
  }, []);

  const toggleFound = useCallback(
    (key: string, on: boolean) => {
      const off = on ? foundOff.filter((k) => k !== key) : [...foundOff, key];
      setFoundOff(off);
      setDetails((d) => applyFound(d, found, (k) => !off.includes(k)));
    },
    [found, foundOff],
  );

  const startOver = useCallback(() => {
    runId.current++;
    clearSession();
    setAccounts([]);
    setTxns([]);
    setOwnTransfers([]);
    setPeriod(null);
    setFoundOff([]);
    setRemember(false);
    setAi("idle");
    setAnalysis(null);
    go("home");
  }, [go]);

  // Steps that need a statement fall back to home (e.g. after a refresh).
  const view = accounts.length || step === "add" ? step : "home";

  return (
    <main
      className={`mx-auto w-full px-4 pb-16 sm:px-6 ${
        view === "home" ? "max-w-6xl" : view === "sort" || view === "receipt" ? "max-w-5xl" : "max-w-[34rem]"
      }`}
    >
      {view === "home" && (
        <Home
          onSample={loadStatement}
          onOwn={() => {
            setAddMode("first");
            go("add");
          }}
          onResume={restore}
        />
      )}
      {view === "add" && (
        <AddStatement
          mode={addMode}
          pasteText={pasteText}
          onPasteText={setPasteText}
          accounts={accounts.map((a) => a.label)}
          onBack={back}
          onLoaded={(loads) => loadStatements(loads, addMode)}
        />
      )}
      {view === "sort" && analysis && (
        <Analyzing
          summary={analysis}
          onDone={() => {
            setAnalysis(null);
            window.scrollTo({ top: 0 });
          }}
          onBack={() => {
            setAnalysis(null);
            back();
          }}
        />
      )}
      {view === "sort" && !analysis && (
        <SortView
          txns={txns}
          source={source}
          accounts={accounts.map((a) => a.label)}
          ownTransfers={ownTransfers.length}
          period={period}
          warnings={warnings}
          ai={ai}
          onBack={back}
          onRelabel={relabel}
          onUndo={undo}
          onAddAccount={() => {
            setAddMode("another");
            go("add");
          }}
          onNext={() => go("details")}
        />
      )}
      {view === "details" && (
        <DetailsForm
          details={details}
          period={period}
          found={found}
          foundOff={foundOff}
          salary={salary}
          crypto={crypto}
          onToggleFound={toggleFound}
          onChange={setDetails}
          onBack={back}
          onNext={() => go("receipt")}
        />
      )}
      {view === "receipt" && (
        <Receipt
          txns={txns}
          details={details}
          period={period}
          source={source}
          accounts={accounts.map((a) => a.label)}
          found={found}
          foundOff={foundOff}
          remember={remember}
          onRemember={setRemember}
          onBack={back}
          onStartOver={startOver}
        />
      )}
    </main>
  );
}
