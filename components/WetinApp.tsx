"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { suggestLabels } from "@/lib/api";
import { classifyAll } from "@/lib/classify";
import type { Persona } from "@/lib/samples";
import type { Category, ClassifiedTxn, Details, ParseResult, StatementPeriod } from "@/lib/types";
import AddStatement from "./AddStatement";
import DetailsForm from "./DetailsForm";
import Home from "./Home";
import Receipt from "./Receipt";
import SortView from "./SortView";

export type Step = "home" | "add" | "sort" | "details" | "receipt";
/** `sample` marks one of the fictional statement files from public/samples/. */
export type Source = { kind: "sample"; persona: Persona } | { kind: "file"; name: string; sample?: boolean } | { kind: "paste" };
export type AiStatus = "idle" | "loading" | "done" | "error";

export const DEFAULT_DETAILS: Details = {
  state: "LA",
  annualRent: 0,
  pensionAnnual: 0,
  nhfAnnual: 0,
  nhisAnnual: 0,
  lifeInsuranceAnnual: 0,
  mortgageInterestAnnual: 0,
  businessExpensesAnnual: 0,
  projectToFullYear: true,
};

export default function WetinApp() {
  const [step, setStep] = useState<Step>("home");
  const [source, setSource] = useState<Source | null>(null);
  const [txns, setTxns] = useState<ClassifiedTxn[]>([]);
  const [period, setPeriod] = useState<StatementPeriod | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [ai, setAi] = useState<AiStatus>("idle");
  const [details, setDetails] = useState<Details>(DEFAULT_DETAILS);
  const runId = useRef(0);

  // Browser back button moves between steps instead of leaving the app.
  useEffect(() => {
    history.replaceState({ step: "home" }, "");
    const onPop = (e: PopStateEvent) => setStep((e.state?.step as Step) ?? "home");
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const go = useCallback((next: Step) => {
    setStep(next);
    history.pushState({ step: next }, "");
    window.scrollTo({ top: 0 });
  }, []);

  const back = useCallback(() => history.back(), []);

  const loadStatement = useCallback(
    async (parsed: ParseResult, src: Source, preset?: Partial<Details>) => {
      const id = ++runId.current;
      const labelled = classifyAll(parsed.txns);
      setSource(src);
      setTxns(labelled);
      setPeriod(parsed.period);
      setWarnings(parsed.warnings);
      setDetails({ ...DEFAULT_DETAILS, ...preset });
      go("sort");

      const unclear = labelled.filter((t) => t.category === "unsure");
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
            if (!r || t.source === "user" || r.category === "unsure") return t;
            return { ...t, category: r.category, reason: r.reason, confidence: r.confidence, explanation: r.explanation, source: "ai" };
          }),
        );
        setAi("done");
      } catch {
        if (id === runId.current) setAi("error");
      }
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

  const startOver = useCallback(() => {
    runId.current++;
    setTxns([]);
    setSource(null);
    setPeriod(null);
    setAi("idle");
    go("home");
  }, [go]);

  // Steps that need a statement fall back to home (e.g. after a refresh).
  const view = txns.length || step === "add" ? step : "home";

  return (
    <main
      className={`mx-auto w-full px-4 pb-16 sm:px-6 ${
        view === "home" ? "max-w-6xl" : view === "sort" || view === "receipt" ? "max-w-5xl" : "max-w-[34rem]"
      }`}
    >
      {view === "home" && <Home onSample={loadStatement} onOwn={() => go("add")} />}
      {view === "add" && <AddStatement onBack={back} onLoaded={loadStatement} />}
      {view === "sort" && (
        <SortView
          txns={txns}
          source={source}
          period={period}
          warnings={warnings}
          ai={ai}
          onBack={back}
          onRelabel={relabel}
          onUndo={undo}
          onNext={() => go("details")}
        />
      )}
      {view === "details" && (
        <DetailsForm details={details} period={period} onChange={setDetails} onBack={back} onNext={() => go("receipt")} />
      )}
      {view === "receipt" && (
        <Receipt txns={txns} details={details} period={period} source={source} onBack={back} onStartOver={startOver} />
      )}
    </main>
  );
}
