"use client";

import { ArrowRight, ChevronDown, Download, LoaderCircle, Rows3, Sparkles, TriangleAlert, Users, X } from "lucide-react";
import { useMemo, useState } from "react";
import { USE_MOCK } from "@/lib/api";
import { groupBySender, groupLabel, REASON_LABEL, similarKey, totalsOf, type Totals } from "@/lib/classify";
import { shortDate } from "@/lib/dates";
import { naira, nairaShort } from "@/lib/money";
import { personaCSV } from "@/lib/samples";
import type { Category, ClassifiedTxn, StatementPeriod } from "@/lib/types";
import type { AiStatus, Source } from "./WetinApp";
import { AnimatedNumber } from "./motion";
import { Button, SampleTag, Stamp, TopBar } from "./ui";

type Filter = "all" | Category;
type Toast = { text: string; similarIds: string[]; category: Category; applied: boolean };

const CATEGORY_WORD: Record<Category, string> = { income: "income", not_income: "not income", unsure: "unsure" };

function downloadSample(source: Extract<Source, { kind: "sample" }>) {
  const blob = new Blob([personaCSV(source.persona)], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `sample-statement-${source.persona.id}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function Summary({ t, live }: { t: Totals; live?: boolean }) {
  const pct = (n: number) => (t.inflow ? (n / t.inflow) * 100 : 0);
  return (
    <div aria-live={live ? "polite" : undefined} className="rounded-2xl border-2 border-ink bg-receipt p-4 shadow-[0_4px_0_0_var(--color-ink)]">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-sm text-ink-2">Came in</p>
          <p className="font-mono text-xl font-bold tabular-nums">{nairaShort(t.inflow)}</p>
        </div>
        <ArrowRight className="mb-1.5 size-5 text-ink-3" aria-hidden />
        <div className="text-right">
          <p className="text-sm text-ink-2">Counts as income</p>
          <p className="font-mono text-2xl font-bold text-naira">
            <span className="marker">
              <AnimatedNumber value={t.income + t.unsure} format={nairaShort} duration={300} />
            </span>
          </p>
        </div>
      </div>
      <div
        className="mt-3 flex h-3 overflow-hidden rounded-full bg-paper-2"
        role="img"
        aria-label={`Income ${Math.round(pct(t.income))}%, unsure ${Math.round(pct(t.unsure))}%, not income ${Math.round(pct(t.notIncome))}%`}
      >
        <span className="bg-naira transition-[width] duration-500 ease-out" style={{ width: `${pct(t.income)}%` }} />
        <span className="bg-amber transition-[width] duration-500 ease-out" style={{ width: `${pct(t.unsure)}%` }} />
        <span className="bg-stamp transition-[width] duration-500 ease-out" style={{ width: `${pct(t.notIncome)}%` }} />
      </div>
      <p className="mt-2 font-mono text-xs text-ink-2">
        <span className="text-stamp">
          <AnimatedNumber value={t.notIncome} format={nairaShort} duration={300} /> not income
        </span>
        {t.counts.unsure > 0 ? (
          <>
            {" · "}
            <span className="text-amber tabular-nums">
              {t.counts.unsure} to confirm ({nairaShort(t.unsure)})
            </span>
          </>
        ) : (
          <span className="text-naira"> · all sorted</span>
        )}
      </p>
    </div>
  );
}

function ChoiceButtons({ current, onPick, labels = ["It's income", "Not income"] }: { current: Category | "mixed"; onPick: (c: Category) => void; labels?: [string, string] }) {
  return (
    <div className="grid grid-cols-2 gap-2" role="group" aria-label="Is this income?">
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
  period,
  warnings,
  ai,
  onBack,
  onRelabel,
  onUndo,
  onNext,
}: {
  txns: ClassifiedTxn[];
  source: Source | null;
  period: StatementPeriod | null;
  warnings: string[];
  ai: AiStatus;
  onBack: () => void;
  onRelabel: (ids: string[], c: Category) => void;
  onUndo: () => void;
  onNext: () => void;
}) {
  const [view, setView] = useState<"lines" | "senders">("lines");
  const [filter, setFilter] = useState<Filter>("all");
  const [open, setOpen] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const t = useMemo(() => totalsOf(txns), [txns]);
  const groups = useMemo(() => groupBySender(txns), [txns]);

  const rows = useMemo(() => {
    const list = filter === "all" ? txns : txns.filter((x) => x.category === filter);
    // Lines the rules couldn't decide stay pinned on top, even after you answer
    // them, so a tap changes the stamp in place instead of moving the row away.
    const pinned = (x: ClassifiedTxn) =>
      x.category === "unsure" || x.source === "ai" || x.reason === "unknown" || x.reason === "gift_label_on_business";
    return [...list].sort(
      (a, b) =>
        Number(b.category === "unsure") - Number(a.category === "unsure") ||
        Number(pinned(b)) - Number(pinned(a)) ||
        a.date.localeCompare(b.date),
    );
  }, [txns, filter]);

  function relabelOne(x: ClassifiedTxn, c: Category) {
    if (x.category === c) return;
    onRelabel([x.id], c);
    const key = similarKey(x.narration);
    const similarIds = txns.filter((o) => o.id !== x.id && o.category !== c && similarKey(o.narration) === key).map((o) => o.id);
    setToast({ text: `Marked as ${CATEGORY_WORD[c]}.`, similarIds, category: c, applied: false });
  }

  function relabelGroup(ids: string[], label: string, c: Category) {
    onRelabel(ids, c);
    setToast({ text: `${ids.length} ${ids.length === 1 ? "line" : "lines"} from ${label} marked as ${CATEGORY_WORD[c]}.`, similarIds: [], category: c, applied: true });
  }

  const chips: [Filter, string, number][] = [
    ["all", "All", txns.length],
    ["unsure", "Ask me", t.counts.unsure],
    ["income", "Income", t.counts.income],
    ["not_income", "Not income", t.counts.not_income],
  ];

  const footer = (
    <div className="space-y-2">
      {toast && (
        <div role="status" className="animate-rise flex flex-wrap items-center gap-2 rounded-2xl bg-ink p-3 text-sm text-receipt shadow-lg">
          <p className="min-w-[10rem] flex-1">{toast.text}</p>
          {!toast.applied && toast.similarIds.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onRelabel(toast.similarIds, toast.category);
                setToast({ ...toast, text: `Applied to ${toast.similarIds.length} similar ${toast.similarIds.length === 1 ? "line" : "lines"}.`, applied: true });
              }}
              className="min-h-10 shrink-0 cursor-pointer rounded-lg bg-marker px-3 font-semibold text-ink"
            >
              Apply to {toast.similarIds.length} similar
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
            Undo
          </button>
          <button type="button" aria-label="Dismiss" onClick={() => setToast(null)} className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg hover:bg-white/10">
            <X className="size-4" aria-hidden />
          </button>
        </div>
      )}
      {t.counts.unsure > 0 && (
        <p className="text-center text-sm text-amber">
          {t.counts.unsure} unanswered {t.counts.unsure === 1 ? "line counts" : "lines count"} as income to be safe.
        </p>
      )}
      <Button className="w-full" onClick={onNext}>
        Next: rent &amp; reliefs <ArrowRight className="size-5" aria-hidden />
      </Button>
    </div>
  );

  return (
    <div className="animate-rise">
      <TopBar onBack={onBack} step="Step 2 of 4" title="Sort what came in" />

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
        ) : (
          <span>{source?.kind === "file" ? source.name : "Pasted alerts"}</span>
        )}
        {period && (
          <span className="font-mono text-xs text-ink-3">
            {shortDate(period.from, true)} – {shortDate(period.to, true)}
          </span>
        )}
      </div>

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start lg:gap-8">
        <div className="min-w-0">
          {/* Mobile: the summary sticks to the top while you scroll. */}
          <section className="sticky top-0 z-10 -mx-4 bg-paper/95 px-4 pt-2 pb-3 backdrop-blur sm:-mx-6 sm:px-6 lg:hidden">
            <Summary t={t} live />
          </section>

          {ai === "loading" && (
            <p className="mt-3 flex items-center gap-2 rounded-xl bg-amber-soft px-3 py-2 text-sm text-amber lg:mt-0">
              <LoaderCircle className="size-4 animate-spin" aria-hidden />
              Asking AI about the unclear lines…
            </p>
          )}
          {ai === "error" && (
            <p className="mt-3 flex items-center gap-2 rounded-xl bg-stamp-soft px-3 py-2 text-sm text-stamp lg:mt-0">
              <TriangleAlert className="size-4" aria-hidden />
              AI suggestions are unavailable right now. Please answer the &quot;Ask me&quot; lines yourself.
            </p>
          )}
          {warnings.map((w) => (
            <p key={w} className="mt-3 rounded-xl bg-amber-soft px-3 py-2 text-sm text-amber">
              {w}
            </p>
          ))}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <div role="tablist" aria-label="Group the list" className="inline-flex rounded-xl bg-paper-2 p-1">
              {(
                [
                  ["lines", "Each line", Rows3],
                  ["senders", "By sender", Users],
                ] as const
              ).map(([key, label, Icon]) => (
                <button
                  key={key}
                  role="tab"
                  type="button"
                  aria-selected={view === key}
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
            {view === "senders" && <p className="text-sm text-ink-3">{groups.length} senders · change a whole group at once</p>}
          </div>

          {view === "lines" ? (
            <>
              <div role="tablist" aria-label="Filter inflows" className="mt-3 flex flex-wrap gap-1.5">
                {chips.map(([key, label, count]) => (
                  <button
                    key={key}
                    role="tab"
                    type="button"
                    aria-selected={filter === key}
                    onClick={() => setFilter(key)}
                    className={`min-h-10 shrink-0 cursor-pointer rounded-full border-2 px-3 text-sm font-semibold transition-colors ${
                      filter === key ? "border-ink bg-ink text-receipt" : "border-ink/20 bg-receipt text-ink hover:border-ink"
                    }`}
                  >
                    {label} <span className="font-mono">{count}</span>
                  </button>
                ))}
              </div>

              <p className="mt-2.5 text-xs text-ink-3">Tap any line to see why or change its stamp.</p>

              <ul className="mt-2 space-y-2">
                {rows.length === 0 && (
                  <li className="rounded-2xl bg-receipt p-6 text-center text-ink-2">
                    {filter === "unsure" ? "All sorted. Nothing left to confirm." : "Nothing here."}
                  </li>
                )}
                {rows.map((x) => {
                  const expanded = open === x.id || x.category === "unsure";
                  return (
                    <li key={x.id} className={`rounded-2xl border-2 bg-receipt ${x.category === "unsure" ? "border-amber/50" : "border-transparent"}`}>
                      <button
                        type="button"
                        aria-expanded={expanded}
                        onClick={() => setOpen(open === x.id ? null : x.id)}
                        className="flex w-full cursor-pointer items-start gap-3 p-3 text-left"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block font-mono text-[0.7rem] uppercase tracking-wide text-ink-3">
                            {shortDate(x.date)} · {x.source === "user" && x.reason === "unknown" ? "Your call" : REASON_LABEL[x.reason]}
                          </span>
                          <span className="mt-0.5 line-clamp-2 block font-mono text-sm break-words">{x.narration}</span>
                        </span>
                        <span className="flex shrink-0 flex-col items-end gap-1.5">
                          <span className="font-mono text-sm font-bold">{naira(x.amount)}</span>
                          <span className="inline-flex items-center gap-1.5">
                            <Stamp category={x.category} animate={x.source !== "rule"} />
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
                            {x.source === "ai" && (
                              <span className="mr-1.5 inline-flex items-center gap-1 rounded-full bg-paper-2 px-2 py-0.5 font-mono text-[0.65rem] font-semibold uppercase text-ink-2">
                                <Sparkles className="size-3" aria-hidden />
                                AI suggestion{USE_MOCK ? " · demo" : ""}
                              </span>
                            )}
                            {x.source === "user" ? "You decided this one." : x.explanation}
                          </p>
                          <ChoiceButtons current={x.category} onPick={(c) => relabelOne(x, c)} />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <ul className="mt-3 space-y-2">
              {groups.map((g) => {
                const expanded = open === g.key;
                return (
                  <li key={g.key} className={`rounded-2xl border-2 bg-receipt ${g.category === "unsure" ? "border-amber/50" : "border-transparent"}`}>
                    <div className="flex items-start gap-3 p-3">
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 font-mono text-sm font-semibold break-words">{g.label}</p>
                        <p className="mt-0.5 font-mono text-xs text-ink-3">
                          {g.lines.length} {g.lines.length === 1 ? "line" : "lines"} · {naira(g.total)}
                        </p>
                      </div>
                      {g.category === "mixed" ? (
                        <span className="stamp text-ink-3">Mixed</span>
                      ) : (
                        <Stamp category={g.category} animate={g.lines.some((l) => l.source !== "rule")} />
                      )}
                    </div>
                    <div className="px-3 pb-3">
                      <ChoiceButtons
                        current={g.category}
                        labels={g.lines.length > 1 ? ["All income", "All not income"] : ["It's income", "Not income"]}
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
                          {expanded ? "Hide lines" : "Show lines"}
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
            </ul>
          )}

          <div className="sticky bottom-0 -mx-4 mt-6 bg-linear-to-t from-paper from-75% to-transparent px-4 pt-8 pb-4 sm:-mx-6 sm:px-6 lg:hidden">
            {footer}
          </div>
        </div>

        {/* Desktop: summary and next step stay beside the list. */}
        <aside className="hidden lg:sticky lg:top-6 lg:block lg:space-y-4">
          <Summary t={t} live />
          <p className="text-sm text-ink-2">
            Only money you <b>earned</b> is income. Family support, money moved between your own accounts, refunds, loans and ajo
            payouts are not.
          </p>
          {footer}
        </aside>
      </div>
    </div>
  );
}
