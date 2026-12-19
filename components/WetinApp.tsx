"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { accountLabel, applyOwnTransfers, dropOverlap, matchOwnTransfers, sameStatement, tagAccount, type Account, type OwnTransfer } from "@/lib/accounts";
import { aiAllowed, setAiAllowed } from "@/lib/ai-pref";
import { suggestLabels } from "@/lib/api";
import { applyOwnerNames, classifyAll } from "@/lib/classify";
import { DEFAULT_DETAILS } from "@/lib/defaults";
import { periodOf } from "@/lib/parse";
import { estimatePaye, salaryLines } from "@/lib/paye";
import { applyFound, defaultOff, detectReliefs, syncFoundOnProjection } from "@/lib/reliefs";
import { applySenderRules, clearSenderRules, loadSenderRules, saveSenderRules } from "@/lib/rules-store";
import { getPersona, type Persona } from "@/lib/samples";
import { clearSession, saveSession, type SavedSession, type SavedSource } from "@/lib/session";
import type { Category, ClassifiedTxn, Details, ParseResult, StatementPeriod } from "@/lib/types";
import AddStatement from "./AddStatement";
import Analyzing, { type AnalysisSummary } from "./Analyzing";
import DetailsForm from "./DetailsForm";
import Home, { personaParse } from "./Home";
import { currentLang, useHtmlLang } from "./i18n";
import Receipt from "./Receipt";
import SortView from "./SortView";

export { DEFAULT_DETAILS };

export type Step = "home" | "add" | "sort" | "details" | "receipt";
/** `sample` marks one of the fictional statement files from public/samples/. */
export type Source = { kind: "sample"; persona: Persona } | { kind: "file"; name: string; sample?: boolean } | { kind: "paste" };
const FOREIGN_PAY = /\b(GREY|PAYONEER|DEEL|REMOTE\.?COM|WISE|RAENEST|GEEGPAY|CLEVA|LEMFI|OYSTER|RIVERMATE|USD|GBP|EUR)\b/;

/** "off": the user switched AI off, so unclear lines wait for them. */
export type AiStatus = "idle" | "loading" | "done" | "error" | "off";
export type Loaded = { parsed: ParseResult; src: Source };

interface LoadedAccount extends Account {
  source: Source;
  period?: StatementPeriod | null;
}

const isSampleSrc = (s: Source | null | undefined) => s?.kind === "sample" || (s?.kind === "file" && !!s.sample);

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

/** Earliest start and latest end across all statements (credits, outflows, and declared headers). */
function mergedPeriod(accounts: LoadedAccount[]): StatementPeriod | null {
  const synth = accounts.flatMap((a) => [
    ...a.txns,
    ...a.outflows,
    ...(a.period ? [{ id: "p0", date: a.period.from, narration: "", amount: 0 }, { id: "p1", date: a.period.to, narration: "", amount: 0 }] : []),
  ]);
  return periodOf(synth);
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
  const [rememberedApplied, setRememberedApplied] = useState(0);
  const [savedRuleCount, setSavedRuleCount] = useState(0);
  // Pasted alerts survive going back from the next screen.
  const [pasteText, setPasteText] = useState("");
  // The browser refused to keep the session (a very large statement): say so instead of failing quietly.
  const [saveFailed, setSaveFailed] = useState(false);
  const runId = useRef(0);

  const source = accounts[0]?.source ?? null;

  // Money out excluding transfers to your own accounts.
  const nonOwnOutflows = useMemo(() => {
    const ownOut = new Set(ownTransfers.map((m) => m.outId));
    return accounts.flatMap((a) => a.outflows).filter((o) => !ownOut.has(o.id));
  }, [accounts, ownTransfers]);

  // Reliefs found in money out, projected to 12 months only when full-year projection is on.
  const found = useMemo(
    () => detectReliefs(nonOwnOutflows, period, details.projectToFullYear),
    [nonOwnOutflows, period, details.projectToFullYear],
  );

  // Salary that may have had PAYE taken out already, for the question on the reliefs screen.
  // (FOREIGN_PAY: the platforms and words that mean the employer is abroad.)
  const salary = useMemo(() => {
    const lines = salaryLines(txns);
    const total = lines.reduce((s, t) => s + t.amount, 0);
    const months = period?.months ?? 12;
    const factor = details.projectToFullYear && months < 12 ? 12 / months : 1;
    // Salary paid from abroad (through Grey, Payoneer, Deel…) has no Nigerian PAYE taken out.
    const foreign = lines.length > 0 && lines.every((t) => t.reason === "platform_payout" || FOREIGN_PAY.test(t.narration.toUpperCase()));
    return { count: lines.length, total, estimate: estimatePaye(total * factor), foreign };
  }, [txns, period, details.projectToFullYear]);

  // Crypto sales counted as income (including unanswered ones, which count to be safe): ask what they cost.
  const crypto = useMemo(() => {
    const lines = txns.filter((t) => t.reason === "crypto_sale" && t.category !== "not_income");
    const months = period?.months ?? 12;
    const factor = details.projectToFullYear && months < 12 ? 12 / months : 1;
    return { count: lines.length, total: Math.round(lines.reduce((s, t) => s + t.amount, 0) * factor) };
  }, [txns, period, details.projectToFullYear]);

  // Browser back button moves between steps instead of leaving the app.
  useEffect(() => {
    // A link like /?demo=tolu (from the judges' tour) opens straight into that sample; the address is then cleaned.
    history.replaceState({ step: "home" }, "", location.pathname + location.hash);
    const onPop = (e: PopStateEvent) => setStep((e.state?.step as Step) ?? "home");
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Survive a refresh in this tab; keep it on the device only when asked. Saved once typing pauses,
  // not on every key, so a large statement never stalls the form.
  useEffect(() => {
    if (!txns.length) return;
    const id = setTimeout(() => {
      const ok = saveSession({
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
      setSaveFailed(!ok);
    }, 400);
    return () => clearTimeout(id);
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
    // Each batch is applied the moment it lands, so answers already received survive a later failure.
    const apply = (results: { id: string; category: Category; reason: ClassifiedTxn["reason"]; confidence: number; explanation: string }[]) => {
      if (id !== runId.current || !results.length) return;
      const byId = new Map(results.map((r) => [r.id, r]));
      setTxns((prev) =>
        prev.map((t) => {
          const r = byId.get(t.id);
          // Keep the rule's own explanation when the AI can't decide either.
          if (!r || t.source !== "rule" || t.category !== "unsure" || r.category === "unsure") return t;
          // "Gift" written on a business payment keeps that label when the AI agrees it is income,
          // so the same line reads the same in every sample.
          const reason = t.reason === "gift_label_on_business" && r.category === "income" ? t.reason : r.reason;
          return { ...t, category: r.category, reason, confidence: r.confidence, explanation: r.explanation, source: "ai" };
        }),
      );
    };
    try {
      const { failed } = await suggestLabels(unclear, currentLang(), apply);
      if (id === runId.current) setAi(failed ? "error" : "done");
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
        next.push({ ...tagAccount({ txns: fresh.txns, outflows: fresh.outflows }, next.length, label), source: src, period: parsed.period });
      }
      if (next.length === base.length) return "You already added this statement.";

      const known = new Map((mode === "first" ? [] : txns).map((t) => [t.id, t]));
      const added = next.slice(base.length).flatMap((a) => a.txns);
      const matches = matchOwnTransfers(next);
      // Money sent from the account holder's own name (printed above the statement's table) is their own money moving.
      const owners = loads.map((l) => l.parsed.owner).filter((o): o is string => !!o);
      const baseLabelled = applyOwnTransfers([...known.values(), ...applyOwnerNames(classifyAll(added), owners)], matches);
      const allSample = next.every((a) => isSampleSrc(a.source));
      const storedRules = allSample ? {} : loadSenderRules();
      const ruled = allSample ? { txns: baseLabelled, applied: 0 } : applySenderRules(baseLabelled, storedRules);
      const labelled = ruled.txns;
      const merged = mergedPeriod(next);
      const ownOut = new Set(matches.map((m) => m.outId));
      // Stretching one or two months to a year is a guess: leave it to the user.
      const project = mode === "first" ? (preset?.projectToFullYear ?? (merged?.months ?? 12) >= 3) : details.projectToFullYear;
      const foundNow = detectReliefs(
        next.flatMap((a) => a.outflows).filter((o) => !ownOut.has(o.id)),
        merged,
        project,
      );

      // The sorting machine plays while the AI request runs, unless the user asked for less motion.
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!calm) {
        const counts = { income: 0, not_income: 0, unsure: 0 };
        for (const t of labelled) counts[t.category]++;
        const aiLines = labelled.filter((t) => t.category === "unsure" && t.source === "rule" && t.reason !== "crypto_sale").length;
        setAnalysis({
          lines: labelled.length,
          accounts: next.length,
          matched: matches.length,
          income: counts.income,
          notIncome: counts.not_income,
          unsure: counts.unsure,
          aiLines,
          aiOff: !allSample && !aiAllowed(),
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
      setRememberedApplied(ruled.applied);
      setSavedRuleCount(allSample ? 0 : Object.keys(storedRules).length);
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
        setDetails(
          applyFound({ ...DEFAULT_DETAILS, projectToFullYear: project, ...preset, stateConfirmed: !!preset?.state }, foundNow, (k) => !off.includes(k)),
        );
      } else {
        // New "looks like rent" groups start unticked when a payment that says rent exists.
        const seen = new Set(found.map((g) => g.key));
        const off = [...foundOff, ...defaultOff(foundNow).filter((k) => !seen.has(k))];
        setFoundOff(off);
        // A relief you typed yourself stays as you typed it; only fields still holding the found amount follow the new statement.
        setDetails((d) => syncFoundOnProjection(d, found, foundNow, off));
      }
      go("sort");
      // Fictional samples always use the AI; for your own statement it is your choice.
      if (allSample || aiAllowed()) void askAi(labelled);
      else {
        runId.current++;
        setAi("off");
      }
      return null;
    },
    [accounts, txns, details.projectToFullYear, found, foundOff, go, askAi],
  );

  const loadStatement = useCallback(
    (parsed: ParseResult, src: Source, preset?: Partial<Details>) => {
      loadStatements([{ parsed, src }], "first", preset);
    },
    [loadStatements],
  );

  // /?demo=tolu, /?demo=chidi, /?demo=amaka: open that fictional sample at once (read before the address is cleaned).
  // &step=details or &step=receipt jumps straight there, for the judges' tour.
  const demoId = useRef<string | null>(typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("demo"));
  const demoStep = useRef<string | null>(typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("step"));
  useEffect(() => {
    const persona = demoId.current ? getPersona(demoId.current) : null;
    if (!persona) return;
    const id = setTimeout(() => {
      demoId.current = null;
      loadStatement(personaParse(persona), { kind: "sample", persona }, persona.details);
      const jump = demoStep.current;
      if (jump === "details" || jump === "receipt") {
        setAnalysis(null);
        go(jump);
      }
    }, 0);
    return () => clearTimeout(id);
  }, [loadStatement, go]);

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

  const relabel = useCallback(
    (ids: string[], category: Category) => {
      const set = new Set(ids);
      const recordRule = !accounts.every((a) => isSampleSrc(a.source)) && (category === "income" || category === "not_income");
      if (recordRule) {
        const matchedIn = new Set(ownTransfers.map((m) => m.inId));
        const picked = txns.filter((t) => set.has(t.id) && !matchedIn.has(t.id));
        if (picked.length) {
          const updated = saveSenderRules(picked.map((t) => ({ narration: t.narration, category })));
          setSavedRuleCount(Object.keys(updated).length);
        }
      }
      setTxns((prev) => {
        undoSnapshot.current = prev;
        return prev.map((t) => (set.has(t.id) ? { ...t, category, source: "user" } : t));
      });
    },
    [accounts, ownTransfers, txns],
  );

  const forgetSenderRules = useCallback(() => {
    clearSenderRules();
    setSavedRuleCount(0);
    setRememberedApplied(0);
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

  const changeDetails = useCallback(
    (next: Details) => {
      if (next.projectToFullYear !== details.projectToFullYear) {
        const nextFound = detectReliefs(nonOwnOutflows, period, next.projectToFullYear);
        let synced = syncFoundOnProjection(next, found, nextFound, foundOff);
        if (synced.payeAnswer === "yes" && synced.payeEstimated !== false) {
          const months = period?.months ?? 12;
          const factor = synced.projectToFullYear && months < 12 ? 12 / months : 1;
          synced = { ...synced, payeAnnual: estimatePaye(salary.total * factor) };
        }
        setDetails(synced);
        return;
      }
      setDetails(next);
    },
    [details.projectToFullYear, found, foundOff, nonOwnOutflows, period, salary.total],
  );

  const startOver = useCallback(() => {
    runId.current++;
    clearSession();
    // "Delete everything" includes the sender choices remembered on this device.
    clearSenderRules();
    setSavedRuleCount(0);
    setRememberedApplied(0);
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
          onLoaded={(loads, preset) => loadStatements(loads, addMode, preset)}
          onResume={txns.length ? () => go("sort") : undefined}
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
          rememberedApplied={rememberedApplied}
          savedRuleCount={savedRuleCount}
          period={period}
          warnings={warnings}
          ai={ai}
          onBack={back}
          onRelabel={relabel}
          onUndo={undo}
          onForgetRules={forgetSenderRules}
          saveFailed={saveFailed}
          onAskAi={() => {
            setAiAllowed(true);
            void askAi(txns);
          }}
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
          onChange={changeDetails}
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
          mixedSample={accounts.some((a) => isSampleSrc(a.source)) && !accounts.every((a) => isSampleSrc(a.source))}
        />
      )}
    </main>
  );
}
