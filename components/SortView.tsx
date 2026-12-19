"use client";

import { ArrowLeftRight, ArrowRight, BookmarkCheck, Check, ChevronDown, Download, LoaderCircle, Plus, Rows3, Sparkles, TriangleAlert, Users, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { USE_MOCK } from "@/lib/api";
import { groupBySender, groupLabel, similarKey, sortedBy, totalsOf, type Totals } from "@/lib/classify";
import { shortDate } from "@/lib/dates";
import { naira, nairaShort } from "@/lib/money";
import { personaCSV } from "@/lib/samples";
import type { Category, ClassifiedTxn, StatementPeriod } from "@/lib/types";
import { useT, type T } from "./i18n";
import { warningFor } from "@/lib/warnings";
import { explainFor, reasonLabel } from "./explain";
import type { AiStatus, Source } from "./WetinApp";
import { AnimatedNumber } from "./motion";
import { Button, SampleTag, Stamp, TopBar } from "./ui";

type Filter = "all" | Category | "ai";
/** Rows shown at first, and added per "Show more": a 20,000-line statement must not render 20,000 cards. */
const PAGE = 60;
type Toast = { text: string; similarIds: string[]; category: Category; applied: boolean };

const CATEGORY_WORD: Record<Category, string> = { income: "income", not_income: "not income", unsure: "unsure" };
// A plain confirmation goes quickly; one that offers "Apply to N similar" stays long enough to use.
const TOAST_MS = 6000;
const TOAST_OFFER_MS = 10000;

/**
 * Row order: lines that still need an answer first, then the ones the rules couldn't
 * decide alone, then by date. It is computed once per AI result, not on every tap, so
 * answering a line changes its stamp in place and the next line never jumps under
 * the same finger.
 */
function rankOf(txns: ClassifiedTxn[]): Map<string, number> {
  const pinned = (x: ClassifiedTxn) =>
    x.category === "unsure" || x.source === "ai" || x.reason === "unknown" || x.reason === "gift_label_on_business";
  const sorted = [...txns].sort(
    (a, b) =>
      Number(b.category === "unsure") - Number(a.category === "unsure") ||
      Number(pinned(b)) - Number(pinned(a)) ||
      a.date.localeCompare(b.date),
  );
  return new Map(sorted.map((x, i) => [x.id, i]));
}

function downloadSample(source: Extract<Source, { kind: "sample" }>) {
  const blob = new Blob([personaCSV(source.persona)], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `sample-statement-${source.persona.id}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function Summary({ t, live, tr }: { t: Totals; live?: boolean; tr: T }) {
  const pct = (n: number) => (t.inflow ? (n / t.inflow) * 100 : 0);
  return (
    <div aria-live={live ? "polite" : undefined} className="rounded-2xl border-2 border-ink bg-receipt p-3 shadow-[0_4px_0_0_var(--color-ink)] sm:p-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-sm text-ink-2">{tr("Came in")}</p>
          <p className="font-mono text-xl font-bold tabular-nums">{nairaShort(t.inflow)}</p>
        </div>
        <ArrowRight className="mb-1.5 size-5 text-ink-3" aria-hidden />
        <div className="text-right">
          <p className="text-sm text-ink-2">{tr("Counts as income")}</p>
          <p className="font-mono text-2xl font-bold text-naira">
            <span className="marker">
              <AnimatedNumber value={t.income + t.unsure} format={nairaShort} duration={350} />
            </span>
          </p>
        </div>
      </div>
      <div
        className="grow-x mt-3 flex h-3 overflow-hidden rounded-full bg-paper-2"
        role="img"
        aria-label={`Income ${Math.round(pct(t.income))}%, unsure ${Math.round(pct(t.unsure))}%, not income ${Math.round(pct(t.notIncome))}%`}
      >
        <span className="bg-naira transition-[width] duration-500 ease-out" style={{ width: `${pct(t.income)}%` }} />
        <span className="bg-amber transition-[width] duration-500 ease-out" style={{ width: `${pct(t.unsure)}%` }} />
        <span className="bg-stamp transition-[width] duration-500 ease-out" style={{ width: `${pct(t.notIncome)}%` }} />
      </div>
      <p className="mt-2 font-mono text-xs text-ink-2">
        <span className="text-stamp">
          <AnimatedNumber value={t.notIncome} format={nairaShort} duration={300} /> {tr("not income")}
        </span>
        {t.counts.unsure > 0 ? (
          <>
            {" · "}
            <span className="text-amber tabular-nums">
              {tr("{n} to confirm ({amount})", { n: t.counts.unsure, amount: nairaShort(t.unsure) })}
            </span>
          </>
        ) : (
          <span className="text-naira"> · {tr("all sorted")}</span>
        )}
      </p>
    </div>
  );
}

/** One line for phones once the full summary has scrolled away: the numbers stay in view, the list gets the room. */
function SummaryStrip({ t, tr }: { t: Totals; tr: T }) {
  const pct = (n: number) => (t.inflow ? (n / t.inflow) * 100 : 0);
  return (
    <div className="border-b-2 border-ink/10 bg-paper px-4 pt-2 pb-2 shadow-[0_6px_12px_-8px_rgb(22_19_15/0.25)] sm:px-6">
      <p className="flex items-baseline justify-between gap-2 font-mono text-sm whitespace-nowrap">
        <span className="min-w-0 truncate tabular-nums">
          {nairaShort(t.inflow)} <span className="text-ink-3">→</span>{" "}
          <b className="text-naira">{nairaShort(t.income + t.unsure)}</b> <span className="font-sans text-xs text-ink-2">{tr("income")}</span>
        </span>
        {t.counts.unsure > 0 ? (
          <span className="shrink-0 text-xs text-amber tabular-nums">{tr("{n} to confirm", { n: t.counts.unsure })}</span>
        ) : (
          <span className="text-xs text-naira">{tr("all sorted")}</span>
        )}
      </p>
      <div className="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-paper-2" aria-hidden>
        <span className="bg-naira transition-[width] duration-500 ease-out" style={{ width: `${pct(t.income)}%` }} />
        <span className="bg-amber transition-[width] duration-500 ease-out" style={{ width: `${pct(t.unsure)}%` }} />
        <span className="bg-stamp transition-[width] duration-500 ease-out" style={{ width: `${pct(t.notIncome)}%` }} />
      </div>
    </div>
  );
}

function ChoiceButtons({ current, onPick, labels }: { current: Category | "mixed"; onPick: (c: Category) => void; labels: [string, string] }) {
  const { t } = useT();
  return (
    <div className="grid grid-cols-2 gap-2" role="group" aria-label={t("Is this income?")}>
      <button
        type="button"
        aria-pressed={current === "income"}
        onClick={() => onPick("income")}
        className={`min-h-11 cursor-pointer rounded-xl border-2 text-sm font-semibold transition-[background-color,transform] duration-150 active:scale-[0.98] ${
          current === "income" ? "border-naira bg-naira text-white" : "border-naira/40 text-naira hover:bg-naira-soft"
        }`}
      >
        {labels[0]}
      </button>
      <button
        type="button"
        aria-pressed={current === "not_income"}
        onClick={() => onPick("not_income")}
        className={`min-h-11 cursor-pointer rounded-xl border-2 text-sm font-semibold transition-[background-color,transform] duration-150 active:scale-[0.98] ${
          current === "not_income" ? "border-stamp bg-stamp text-white" : "border-stamp/40 text-stamp hover:bg-stamp-soft"
        }`}
      >
        {labels[1]}
      </button>
    </div>
  );
}

export default function SortView({
  txns,
  source,
  accounts,
  ownTransfers,
  rememberedApplied = 0,
  savedRuleCount = 0,
  period,
  warnings,
  ai,
  onBack,
  onRelabel,
  onUndo,
  onForgetRules,
  onAddAccount,
  onNext,
  saveFailed = false,
  onAskAi,
}: {
  txns: ClassifiedTxn[];
  source: Source | null;
  accounts: string[];
  ownTransfers: number;
  rememberedApplied?: number;
  savedRuleCount?: number;
  period: StatementPeriod | null;
  warnings: string[];
  ai: AiStatus;
  onBack: () => void;
  onRelabel: (ids: string[], c: Category) => void;
  onUndo: () => void;
  onForgetRules?: () => void;
  onAddAccount: () => void;
  onNext: () => void;
  saveFailed?: boolean;
  onAskAi?: () => void;
}) {
  const { t: tr } = useT();
  const multi = accounts.length > 1;
  const choice: [string, string] = [tr("It's income"), tr("Not income")];
  const [view, setView] = useState<"lines" | "senders">("lines");
  const [filter, setFilter] = useState<Filter>("all");
  const [open, setOpen] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [shown, setShown] = useState(PAGE);
  const by = useMemo(() => sortedBy(txns), [txns]);
  // Phones: swap the big summary for a one-line strip once it has scrolled off the top.
  const summaryRef = useRef<HTMLElement>(null);
  const [pinned, setPinned] = useState(false);
  useEffect(() => {
    const el = summaryRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setPinned(!entry.isIntersecting && entry.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  // Answered lines stay open, so the card keeps its height and nothing shifts under your thumb.
  const [kept, setKept] = useState<ReadonlySet<string>>(() => new Set());
  // For the first moments on screen, rows rise in one after another and their stamps land in a cascade.
  const [intro, setIntro] = useState(true);
  useEffect(() => {
    const id = setTimeout(() => setIntro(false), 1800);
    return () => clearTimeout(id);
  }, []);
  const t = useMemo(() => totalsOf(txns), [txns]);
  const rawGroups = useMemo(() => groupBySender(txns), [txns]);

  // Lock row & sender order while the user is tapping (even when AI finishes or a group is answered),
  // appending any newly added statements at the end so nothing ever jumps under the user's thumb.
  const [rank, setRank] = useState<Map<string, number>>(() => rankOf(txns));
  const [groupRank, setGroupRank] = useState<Map<string, number>>(() => new Map(rawGroups.map((g, i) => [g.key, i])));
  if (txns.some((x) => !rank.has(x.id))) {
    const next = new Map(rank);
    let max = next.size;
    for (const [id] of rankOf(txns)) {
      if (!next.has(id)) next.set(id, max++);
    }
    setRank(next);
  }
  if (rawGroups.some((g) => !groupRank.has(g.key))) {
    const next = new Map(groupRank);
    let max = next.size;
    for (const g of rawGroups) {
      if (!next.has(g.key)) next.set(g.key, max++);
    }
    setGroupRank(next);
  }

  const groups = useMemo(
    () => [...rawGroups].sort((a, b) => (groupRank.get(a.key) ?? 0) - (groupRank.get(b.key) ?? 0)),
    [rawGroups, groupRank],
  );

  const rows = useMemo(() => {
    // Keep lines the user just answered visible inside "Ask me" until they switch filter,
    // so the next card and sticky footer never jump up under their thumb.
    const list =
      filter === "all"
        ? txns
        : filter === "unsure"
          ? txns.filter((x) => x.category === "unsure" || kept.has(x.id))
          : filter === "ai"
            ? txns.filter((x) => x.source === "ai" || kept.has(x.id))
            : txns.filter((x) => x.category === filter);
    return [...list].sort((a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0));
  }, [txns, filter, rank, kept]);

  // The toast waits while a finger or pointer is on it, so Undo is never snatched away.
  const [holdToast, setHoldToast] = useState(false);
  useEffect(() => {
    if (!toast || holdToast) return;
    // Laptops: the toast sits under Next and waits for you. Phones: it floats over the list, so it leaves on its own.
    if (window.matchMedia("(min-width: 1024px)").matches) return;
    const offer = !toast.applied && toast.similarIds.length > 0;
    const id = setTimeout(() => setToast(null), offer ? TOAST_OFFER_MS : TOAST_MS);
    return () => clearTimeout(id);
  }, [toast, holdToast]);

  function toggleRow(id: string) {
    if (kept.has(id)) {
      setKept((k) => {
        const next = new Set(k);
        next.delete(id);
        return next;
      });
      if (open === id) setOpen(null);
      return;
    }
    setOpen(open === id ? null : id);
  }

  function relabelOne(x: ClassifiedTxn, c: Category) {
    if (x.category === c) return;
    setKept((k) => new Set(k).add(x.id));
    onRelabel([x.id], c);
    const key = similarKey(x.narration);
    const similarIds = txns.filter((o) => o.id !== x.id && o.category !== c && similarKey(o.narration) === key).map((o) => o.id);
    setToast({ text: tr("Marked as {label}.", { label: tr(CATEGORY_WORD[c]) }), similarIds, category: c, applied: false });
  }

  function relabelGroup(ids: string[], label: string, c: Category) {
    if (!ids.length) return;
    onRelabel(ids, c);
    setToast({
      text: tr(ids.length === 1 ? "1 line from {label} marked as {category}." : "{n} lines from {label} marked as {category}.", { n: ids.length, label, category: tr(CATEGORY_WORD[c]) }),
      similarIds: [],
      category: c,
      applied: true,
    });
  }

  const chips: [Filter, string, number][] = [
    ["all", tr("All"), txns.length],
    ["unsure", tr("Ask me"), t.counts.unsure],
    ["income", tr("Income"), t.counts.income],
    ["not_income", tr("Not income"), t.counts.not_income],
    // The AI's picks in one place, to check them quickly.
    ...(by.ai > 0 ? ([["ai", tr("AI picks"), by.ai]] as [Filter, string, number][]) : []),
  ];
  const visible = rows.slice(0, shown);

  const toastCard = toast && (
        <div
          key={toast.text}
          onPointerEnter={() => setHoldToast(true)}
          onPointerLeave={() => setHoldToast(false)}
          onFocus={() => setHoldToast(true)}
          onBlur={() => setHoldToast(false)}
          className="on-ink animate-rise pointer-events-auto flex w-full max-w-md flex-wrap items-center gap-2 rounded-2xl bg-ink p-3 text-sm text-receipt shadow-[0_12px_32px_rgb(22_19_15/0.28)]"
        >
          <p className="min-w-[10rem] flex-1">{toast.text}</p>
          {!toast.applied && toast.similarIds.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onRelabel(toast.similarIds, toast.category);
                setToast({ ...toast, text: tr(toast.similarIds.length === 1 ? "Applied to 1 similar line." : "Applied to {n} similar lines.", { n: toast.similarIds.length }), applied: true });
              }}
              className="min-h-10 shrink-0 cursor-pointer rounded-lg bg-marker px-3 font-semibold text-ink"
            >
              {tr("Apply to {n} similar", { n: toast.similarIds.length })}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onUndo();
              setToast(null);
            }}
            className="min-h-10 shrink-0 cursor-pointer rounded-lg px-2 font-semibold underline underline-offset-2"
          >
            {tr("Undo")}
          </button>
          <button type="button" aria-label={tr("Dismiss")} onClick={() => setToast(null)} className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg hover:bg-white/10">
            <X className="size-4" aria-hidden />
          </button>
        </div>
  );
  // Phones: fixed near the top, below the back button, step title and language switch, clear of the sticky Next button.
  // Desktop: over the summary in the sticky sidebar, so it never sits on the list or on a button.
  const toastBar = (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+4.5rem)] z-40 flex justify-center px-4 lg:hidden"
    >
      {toastCard}
    </div>
  );

  const footer = (
    <div className="space-y-2">
      {t.counts.unsure > 0 ? (
        <p className="text-center text-xs text-amber sm:text-sm">{tr(t.counts.unsure === 1 ? "1 unanswered line counts as income to be safe." : "{n} unanswered lines count as income to be safe.", { n: t.counts.unsure })}</p>
      ) : (
        <p className="flex items-center justify-center gap-1.5 text-sm font-semibold text-naira">
          <Check className="size-4" aria-hidden /> {tr("All sorted. Next, your reliefs.")}
        </p>
      )}
      <Button className="w-full" onClick={onNext}>
        {tr("Next: rent & reliefs")} <ArrowRight className="size-5" aria-hidden />
      </Button>
    </div>
  );

  const addAccount = (
    <button
      type="button"
      onClick={onAddAccount}
      className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border-2 border-dashed border-ink/30 bg-receipt/60 p-3 text-left text-sm transition-colors hover:border-naira"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-naira-soft text-naira-2">
        <Plus className="size-4" aria-hidden />
      </span>
      <span>
        <span className="block font-semibold">{tr("Add another account")}</span>
        <span className="block text-ink-2">{tr("Got paid into OPay, Kuda or Grey too? Add it. Transfers between your accounts get matched.")}</span>
      </span>
    </button>
  );

  return (
    <div className="animate-page">
      <TopBar onBack={onBack} step={2} title={tr("Sort what came in")} />

      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm text-ink-2">
        {source?.kind === "sample" ? (
          <>
            <SampleTag />
            <span>
              {source.persona.name}, {source.persona.city}
            </span>
            <button
              type="button"
              onClick={() => downloadSample(source)}
              className="inline-flex cursor-pointer items-center gap-1 underline decoration-2 underline-offset-2 hover:text-naira"
            >
              <Download className="size-3.5" aria-hidden /> CSV
            </button>
          </>
        ) : multi ? (
          <>
            {source?.kind === "file" && source.sample && <SampleTag />}
            <span className="min-w-0 truncate font-semibold text-ink">{accounts.join(" + ")}</span>
          </>
        ) : (
          <>
            {source?.kind === "file" && source.sample && <SampleTag />}
            <span className="min-w-0 truncate">{source?.kind === "file" ? source.name : tr("Pasted alerts")}</span>
          </>
        )}
        {period && (
          <span className="font-mono text-xs text-ink-3">
            {shortDate(period.from, true)} – {shortDate(period.to, true)}
          </span>
        )}
      </div>

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start lg:gap-8">
        <div className="min-w-0">
          {/* Mobile: the full summary sits at the top; once it scrolls away a one-line strip takes its place. */}
          <section ref={summaryRef} className="pt-2 lg:hidden">
            <Summary t={t} tr={tr} />
          </section>
          <div className="sticky top-0 z-10 -mx-4 h-0 sm:-mx-6 lg:hidden">
            {pinned && (
              <div className="animate-rise absolute inset-x-0 top-0">
                <SummaryStrip t={t} tr={tr} />
              </div>
            )}
          </div>

          {ownTransfers > 0 && (
            <p className="enter mt-3 flex items-start gap-2 rounded-xl bg-naira-soft px-3 py-2 text-sm text-naira-2 lg:mt-0" style={{ "--base": "200ms" } as CSSProperties}>
              <ArrowLeftRight className="mt-0.5 size-4 shrink-0" aria-hidden />
              {tr(ownTransfers === 1 ? "1 transfer between your own accounts matched and stamped not income, so it isn't counted twice." : "{n} transfers between your own accounts matched and stamped not income, so they aren't counted twice.", { n: ownTransfers })}
            </p>
          )}

          {(rememberedApplied > 0 || savedRuleCount > 0) && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-naira/25 bg-naira-soft/45 px-3 py-2 text-sm text-naira-2 lg:mt-2">
              <span className="flex items-start gap-2">
                <BookmarkCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>
                  {rememberedApplied > 0
                    ? tr(
                        rememberedApplied === 1
                          ? "1 line sorted automatically from your saved sender rules on this device."
                          : "{n} lines sorted automatically from your saved sender rules on this device.",
                        { n: rememberedApplied },
                      )
                    : tr(
                        savedRuleCount === 1
                          ? "1 sender choice remembered on this device for future uploads."
                          : "{n} sender choices remembered on this device for future uploads.",
                        { n: savedRuleCount },
                      )}
                </span>
              </span>
              {onForgetRules && (
                <button
                  type="button"
                  onClick={onForgetRules}
                  className="cursor-pointer text-xs font-semibold underline underline-offset-2 hover:text-ink"
                >
                  {tr("Forget saved rules")}
                </button>
              )}
            </div>
          )}

          {ai === "loading" && (
            <p className="mt-3 flex items-center gap-2 rounded-xl bg-amber-soft px-3 py-2 text-sm text-amber lg:mt-0">
              <LoaderCircle className="size-4 animate-spin" aria-hidden />
              {tr("Asking AI about the unclear lines…")}
            </p>
          )}
          {ai === "error" && (
            <p className="mt-3 flex items-center gap-2 rounded-xl bg-stamp-soft px-3 py-2 text-sm text-stamp lg:mt-0">
              <TriangleAlert className="size-4" aria-hidden />
              {tr("AI suggestions are unavailable right now. Please answer the \"Ask me\" lines yourself.")}
            </p>
          )}
          {ai === "off" && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-paper-2 px-3 py-2 text-sm text-ink-2 lg:mt-0">
              <span className="flex items-start gap-2">
                <Sparkles className="mt-0.5 size-4 shrink-0" aria-hidden />
                {tr("AI is off: nothing was sent. The \"Ask me\" lines wait for you.")}
              </span>
              {onAskAi && t.counts.unsure > 0 && (
                <button type="button" onClick={onAskAi} className="min-h-10 cursor-pointer rounded-lg px-2 font-semibold text-naira-2 underline underline-offset-2">
                  {tr("Ask AI about {n} unclear lines", { n: t.counts.unsure })}
                </button>
              )}
            </div>
          )}
          {saveFailed && (
            <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-soft px-3 py-2 text-sm text-amber lg:mt-2">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              {tr("This statement is too big for the browser to keep through a refresh. Finish in this tab before you close it.")}
            </p>
          )}
          {ai !== "loading" && (
            <p className="mt-3 flex flex-wrap items-center gap-x-1.5 font-mono text-xs text-ink-2 lg:mt-2">
              <Sparkles className="size-3.5 shrink-0 text-naira" aria-hidden />
              {tr("Sorted so far: {rule} by rules · {ai} by AI · {user} by you", by)}
            </p>
          )}
          {warnings.map((w) => (
            <p key={w} className="mt-3 rounded-xl bg-amber-soft px-3 py-2 text-sm text-amber">
              {warningFor(w, tr)}
            </p>
          ))}

          <div className="mt-4 flex scroll-mt-44 flex-wrap items-center justify-between gap-2">
            <div role="group" aria-label={tr("Group the list")} className="inline-flex rounded-xl bg-paper-2 p-1">
              {(
                [
                  ["lines", tr("Each line"), Rows3],
                  ["senders", tr("By sender"), Users],
                ] as const
              ).map(([key, label, Icon]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={view === key}
                  onClick={() => setView(key)}
                  className={`flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-sm font-semibold ${
                    view === key ? "bg-receipt shadow-sm" : "text-ink-2 hover:text-ink"
                  }`}
                >
                  <Icon className="size-4" aria-hidden />
                  {label}
                </button>
              ))}
            </div>
            {view === "senders" && <p className="text-sm text-ink-3">{tr("{n} senders · change a whole group at once", { n: groups.length })}</p>}
          </div>

          {view === "lines" ? (
            <>
              <div role="group" aria-label={tr("Filter inflows")} className="mt-3 flex flex-wrap gap-1.5">
                {chips.map(([key, label, count]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={filter === key}
                    onClick={() => {
                      setFilter(key);
                      setKept(new Set());
                      setShown(PAGE);
                    }}
                    className={`min-h-10 shrink-0 cursor-pointer rounded-full border-2 px-3 text-sm font-semibold transition-colors ${
                      filter === key ? "border-ink bg-ink text-receipt" : "border-ink/50 bg-receipt text-ink hover:border-ink"
                    }`}
                  >
                    {label} <span className="font-mono">{count}</span>
                  </button>
                ))}
              </div>

              <p className="mt-2.5 text-xs text-ink-3">{tr("Tap any line to see why or change its stamp.")}</p>

              <ul className="mt-2 space-y-2">
                {rows.length === 0 && (
                  <li className="rounded-2xl bg-receipt p-6 text-center text-ink-2">
                    {filter === "unsure" ? tr("All sorted. Nothing left to confirm.") : tr("Nothing here.")}
                  </li>
                )}
                {visible.map((x, idx) => {
                  const cascade = intro && idx < 14;
                  const expanded = open === x.id || x.category === "unsure" || kept.has(x.id);
                  const checking = ai === "loading" && x.category === "unsure" && x.source !== "user" && idx < 20;
                  return (
                    <li
                      key={x.id}
                      className={`${idx < 20 ? "enter" : ""} rounded-2xl border-2 bg-receipt ${x.category === "unsure" ? "border-amber/50" : "border-transparent"} ${checking ? "ai-scan" : ""} ${
                        idx > 20 ? "[contain-intrinsic-size:auto_84px] [content-visibility:auto]" : ""
                      }`}
                      style={{ "--i": Math.min(idx, 14), "--step": "45ms", "--base": "80ms" } as CSSProperties}
                    >
                      <button
                        type="button"
                        aria-expanded={expanded}
                        onClick={() => toggleRow(x.id)}
                        className="flex w-full cursor-pointer items-start gap-3 p-3 text-left"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block font-mono text-xs uppercase tracking-wide text-ink-3">
                            {shortDate(x.date)}
                            {multi && x.account ? ` · ${x.account}` : ""} ·{" "}
                            {x.source === "user" && x.reason === "unknown" ? tr("Your call") : reasonLabel(x.reason, tr)}
                            {/* Visible without opening the line: the AI made this call, not a rule. */}
                            {x.source === "ai" && (
                              <span className="ml-1.5 inline-flex items-center gap-0.5 rounded-full bg-paper-2 px-1.5 align-[1px] text-ink-2 normal-case">
                                <Sparkles className="size-3" aria-hidden />
                                AI
                              </span>
                            )}
                          </span>
                          <span className="mt-0.5 line-clamp-2 block font-mono text-sm break-words">{x.narration}</span>
                        </span>
                        <span className="flex shrink-0 flex-col items-end gap-1.5">
                          <span className="font-mono text-sm font-bold">{naira(x.amount)}</span>
                          <span className="inline-flex items-center gap-1.5">
                            <Stamp category={x.category} animate delay={cascade ? 320 + idx * 55 : undefined} />
                            {x.category !== "unsure" && (
                              <ChevronDown
                                className={`size-4 text-ink-3 transition-transform ${expanded ? "rotate-180" : ""}`}
                                aria-hidden
                              />
                            )}
                          </span>
                        </span>
                      </button>
                      {expanded && (
                        <div className="border-t-2 border-dashed border-line px-3 pt-2 pb-3">
                          <p className="mb-2 text-sm text-ink-2">
                            {checking && (
                              <span className="mr-1.5 inline-flex items-center gap-1 rounded-full bg-amber-soft px-2 py-0.5 font-mono text-xs font-semibold uppercase text-amber">
                                <LoaderCircle className="size-3 animate-spin" aria-hidden />
                                {tr("AI checking")}
                              </span>
                            )}
                            {x.source === "ai" && (
                              <span className="mr-1.5 inline-flex items-center gap-1 rounded-full bg-paper-2 px-2 py-0.5 font-mono text-xs font-semibold uppercase text-ink-2">
                                <Sparkles className="size-3" aria-hidden />
                                {tr("AI suggestion")}
                                {USE_MOCK ? " · demo" : ""}
                              </span>
                            )}
                            {/* Same text before and after you answer, so the card never changes height under your thumb. */}
                            {explainFor(x, tr)}
                          </p>
                          <ChoiceButtons current={x.category} labels={choice} onPick={(c) => relabelOne(x, c)} />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
              {rows.length > shown && (
                <button
                  type="button"
                  onClick={() => setShown((n) => n + PAGE * 4)}
                  className="mt-3 min-h-11 w-full cursor-pointer rounded-xl border-2 border-ink/20 bg-receipt text-sm font-semibold hover:border-ink"
                >
                  {tr("Show more ({n} of {total})", { n: shown, total: rows.length })}
                </button>
              )}
            </>
          ) : (
            <ul className="mt-3 space-y-2">
              {groups.slice(0, shown).map((g, gi) => {
                const expanded = open === g.key;
                return (
                  <li
                    key={g.key}
                    className={`${gi < 20 ? "enter" : ""} rounded-2xl border-2 bg-receipt ${g.category === "unsure" ? "border-amber/50" : "border-transparent"}`}
                    style={{ "--i": Math.min(gi, 12), "--step": "45ms" } as CSSProperties}
                  >
                    <div className="flex items-start gap-3 p-3">
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 font-mono text-sm font-semibold break-words">{g.label}</p>
                        <p className="mt-0.5 font-mono text-xs text-ink-3">
                          {tr(g.lines.length === 1 ? "1 line" : "{n} lines", { n: g.lines.length })} · {naira(g.total)}
                        </p>
                      </div>
                      {g.category === "mixed" ? (
                        <span className="stamp text-ink-3">{tr("Mixed")}</span>
                      ) : (
                        <Stamp category={g.category} animate={g.lines.some((l) => l.source !== "rule")} />
                      )}
                    </div>
                    <div className="px-3 pb-3">
                      <ChoiceButtons
                        current={g.category}
                        labels={g.lines.length > 1 ? [tr("All income"), tr("All not income")] : choice}
                        onPick={(c) => relabelGroup(g.lines.filter((l) => l.category !== c).map((l) => l.id), groupLabel(g.lines[0].narration), c)}
                      />
                      {g.lines.length > 1 && (
                        <button
                          type="button"
                          aria-expanded={expanded}
                          onClick={() => setOpen(expanded ? null : g.key)}
                          className="mt-2 inline-flex min-h-9 cursor-pointer items-center gap-1 text-sm text-ink-2 hover:text-ink"
                        >
                          <ChevronDown className={`size-4 transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden />
                          {expanded ? tr("Hide lines") : tr("Show lines")}
                        </button>
                      )}
                      {expanded && (
                        <ul className="mt-2 divide-y-2 divide-dashed divide-line border-t-2 border-dashed border-line">
                          {g.lines.map((l) => (
                            <li key={l.id} className="flex items-center justify-between gap-3 py-2 font-mono text-xs">
                              <span className="text-ink-3">{shortDate(l.date)}</span>
                              <span className="flex-1 text-right font-bold">{naira(l.amount)}</span>
                              <Stamp category={l.category} />
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </li>
                );
              })}
              {groups.length > shown && (
                <li>
                  <button
                    type="button"
                    onClick={() => setShown((n) => n + PAGE * 4)}
                    className="min-h-11 w-full cursor-pointer rounded-xl border-2 border-ink/20 bg-receipt text-sm font-semibold hover:border-ink"
                  >
                    {tr("Show more ({n} of {total})", { n: shown, total: groups.length })}
                  </button>
                </li>
              )}
            </ul>
          )}

          <div className="mt-6 lg:hidden">{addAccount}</div>

          <div className="sticky bottom-0 z-10 -mx-4 mt-2 bg-linear-to-t from-paper from-80% to-transparent px-4 pt-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6 lg:hidden">
            {footer}
          </div>
        </div>

        {/* Desktop: summary and next step stay beside the list. */}
        <aside className="hidden lg:sticky lg:top-6 lg:block lg:space-y-4">
          <Summary t={t} tr={tr} />
          <p className="text-sm text-ink-2">
            {tr(
              "Only money you earned is income. Family support, money moved between your own accounts, refunds, loans and ajo payouts are not.",
            )}
          </p>
          {addAccount}
          {footer}
          {/* Under Next, never over the figures. It stays until you act on it or dismiss it, so Undo can't run away. */}
          <div role="status" aria-live="polite">
            {toastCard}
          </div>
        </aside>
      </div>
      {/* Portalled: the page's entrance animation would otherwise anchor `fixed` to the page, not the screen. */}
      {typeof document !== "undefined" && createPortal(toastBar, document.body)}
    </div>
  );
}
