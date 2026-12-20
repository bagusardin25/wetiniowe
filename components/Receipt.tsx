"use client";

import { toPng } from "html-to-image";
import { ArrowDown, CalendarPlus, Check, CheckSquare, ChevronDown, ClipboardCopy, Download, Ellipsis, ExternalLink, FileDown, LoaderCircle, MessageCircle, PencilLine, Printer, RotateCcw, Scale, Share2, Smartphone, Square, TriangleAlert, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { sortedBy } from "@/lib/classify";
import { savingPlan } from "@/lib/dates";
import { estimate, filingSummary } from "@/lib/estimate";
import { deadlineICS, downloadText, taxPackCSV, whatsappShareUrl } from "@/lib/export";
import { naira, nairaShort, percent } from "@/lib/money";
import { salaryLines } from "@/lib/paye";
import type { FoundGroup } from "@/lib/reliefs";
import { stateInfo } from "@/lib/states";
import { TAX_YEAR, type OldLawTaxResult } from "@/lib/tax";
import type { ClassifiedTxn, Details, StatementPeriod } from "@/lib/types";
import BandTimeline from "./BandTimeline";
import ComputationSheet from "./ComputationSheet";
import ListenButton from "./ListenButton";
import TaxBreakdown from "./TaxBreakdown";
import { useT, type T } from "./i18n";
import type { Source } from "./WetinApp";
import WhatIf from "./WhatIf";
import { Reveal, revealRef as revealTitle, useInView } from "./Reveal";
import { useToday } from "./useToday";
import { AnimatedNumber, useReducedMotion } from "./motion";
import { Button, SampleTag, TopBar } from "./ui";

const delayStyle = (ms: number): CSSProperties => ({ "--delay": `${ms}ms` }) as CSSProperties;
const SITE = "wetiniowe.vercel.app";

function Line({ label, value, strong = false, tone }: { label: string; value: string; strong?: boolean; tone?: "minus" }) {
  return (
    <div className={`flex items-baseline gap-2 ${strong ? "font-bold" : ""}`}>
      <span className="min-w-0">{label}</span>
      <span className="leader" aria-hidden />
      <span className={`shrink-0 tabular-nums ${tone === "minus" ? "text-stamp" : ""}`}>{value}</span>
    </div>
  );
}

function MythCost({ mythTax, realTax, cost, who, t }: { mythTax: number; realTax: number; cost: number; who: string; t: T }) {
  const reduced = useReducedMotion();
  const [settled, setSettled] = useState(false);
  // On a phone this card sits below the receipt: play its numbers and bar when it scrolls in.
  const [ref, inView] = useInView<HTMLElement>();

  useEffect(() => {
    if (reduced || !inView) return;
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setSettled(true));
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [reduced, inView]);

  if (mythTax <= 0) return null;
  const realPct = Math.max(2, (realTax / mythTax) * 100);
  const barWidth = reduced || settled ? realPct : 100;

  return (
    <section ref={ref} aria-labelledby="myth-cost" className="rounded-2xl border-2 border-ink bg-receipt p-5 shadow-[0_4px_0_0_var(--color-ink)]">
      <p className="font-mono text-xs uppercase tracking-widest text-ink-3">{t("The \"every transfer is taxed\" myth")}</p>
      {cost > 0 ? (
        <h2 id="myth-cost" className="mt-1 font-display text-2xl leading-tight font-extrabold">
          {who === "you" ? t("Would have cost you") : t("Would have cost {who}", { who })}{" "}
          {/* nowrap: a naira figure never splits, so the highlight cannot leave a stub at a line end */}
          <span className="marker marker-draw whitespace-nowrap" style={delayStyle(340)}>
            <AnimatedNumber value={inView || reduced ? cost : 0} finalValue={cost} from={0} format={naira} duration={680} delay={200} />
          </span>
        </h2>
      ) : (
        <h2 id="myth-cost" className="mt-1 font-display text-2xl leading-tight font-extrabold">
          {t("Everything that came in is income, so the myth changes nothing here.")}
        </h2>
      )}
      <dl className="mt-4 space-y-3 text-sm">
        <div>
          <div className="flex justify-between gap-3">
            <dt>{t("If every naira that came in was taxed")}</dt>
            <dd className="font-mono font-bold text-stamp tabular-nums">{naira(mythTax)}</dd>
          </div>
          <div className="mt-1 h-3 rounded-full bg-stamp" />
        </div>
        <div>
          <div className="flex justify-between gap-3">
            <dt>{t("What the law actually counts")}</dt>
            <dd className="font-mono font-bold text-naira">
              <AnimatedNumber value={inView || reduced ? realTax : mythTax} finalValue={realTax} from={mythTax} format={naira} duration={760} delay={160} />
            </dd>
          </div>
          <div className="mt-1 h-3 overflow-hidden rounded-full bg-paper-2">
            <div
              className="h-3 rounded-full bg-naira transition-[width] duration-[760ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ width: `${barWidth}%` }}
            />
          </div>
        </div>
      </dl>
      <p className="mt-3 text-xs text-ink-3">{t("Same reliefs on both sides. The only difference is sorting income from money that just moved.")}</p>
    </section>
  );
}

/** Every tax word on this page, in one line each. */
const GLOSSARY: [string, string][] = [
  ["Relief", "An amount taken off your income before tax is worked out, like 20% of rent you paid (up to ₦500,000)."],
  ["Band", "A slice of taxable income taxed at one rate. The first ₦800,000 is taxed at 0%, the next slice at 15%, and so on."],
  ["Effective rate", "Your total tax divided by your income: the share of everything you earned that goes to tax."],
  ["Year of assessment", "The year your income is taxed for. Income earned in 2026 is filed by 31 March 2027."],
  ["PAYE", "Pay As You Earn: tax your employer takes from your salary before paying you."],
  ["WHT", "Withholding tax: tax a client took off before paying you, shown on a credit note."],
  ["RSA", "Retirement Savings Account: your pension account with a pension fund administrator (PFA)."],
  ["NHF", "National Housing Fund: 2.5% of salary some employers deduct for housing loans."],
  ["NHIS", "National Health Insurance: health insurance premiums you paid."],
  ["NTA 2025", "Nigeria Tax Act 2025: the law that sets personal income tax from 1 January 2026."],
  ["PITA", "Personal Income Tax Act: the old law, used for income up to the end of 2025."],
  ["CRA", "Consolidated Relief Allowance: the old law's main relief, ₦200,000 or 1% of income plus 20%. It ended in 2026."],
];

function Glossary({ t }: { t: T }) {
  return (
    <details className="rounded-2xl border-2 border-ink/10 bg-receipt p-4 text-sm">
      <summary className="cursor-pointer font-semibold">{t("What the tax words mean")}</summary>
      <dl className="mt-3 space-y-2">
        {GLOSSARY.map(([term, meaning]) => (
          <div key={term}>
            <dt className="inline font-mono font-bold">{term}: </dt>
            <dd className="inline text-ink-2">{t(meaning)}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

function LawCompare({
  oldLaw,
  realTax,
  realRate,
  diff,
  who,
  t,
  headingId = "law-compare",
}: {
  oldLaw: OldLawTaxResult;
  realTax: number;
  realRate: number;
  diff: number;
  who: string;
  t: T;
  headingId?: string;
}) {
  if (oldLaw.grossIncome <= 0) return null;
  const saves = diff > 0;
  const more = diff < 0;
  const delta = naira(Math.abs(diff));
  const headline = saves
    ? who === "you"
      ? t("You pay {amount} less under the 2026 law", { amount: delta })
      : t("{who} pays {amount} less under the 2026 law", { who, amount: delta })
    : more
      ? who === "you"
        ? t("You pay {amount} more under the 2026 law", { amount: delta })
        : t("{who} pays {amount} more under the 2026 law", { who, amount: delta })
      : t("Same tax under the old and new laws");

  return (
    <Reveal as="section" i={1} aria-labelledby={headingId} className="rounded-2xl border-2 border-ink/10 bg-receipt p-5">
      <p className="flex items-center gap-1.5 font-mono text-xs uppercase tracking-widest text-ink-3">
        <Scale className="size-3.5" aria-hidden />
        {t("Old law (PITA) vs 2026 law (NTA 2025)")}
      </p>
      <h2 id={headingId} className="mt-1 font-display text-xl leading-tight font-extrabold">
        {headline}
      </h2>
      <dl className="mt-4 grid grid-cols-2 gap-2.5">
        <div className="min-w-0 rounded-xl border border-ink/10 bg-paper/60 p-3">
          <dt className="text-xs font-semibold text-ink-3">{t("Old law (to 2025)")}</dt>
          <dd className="mt-1 font-mono text-base font-bold tabular-nums sm:text-lg">{naira(oldLaw.totalTax)}</dd>
          <dd className="mt-0.5 text-xs text-ink-3">
            {t("Effective {rate}", { rate: percent(oldLaw.effectiveRate) })} · {t("CRA {amount}", { amount: nairaShort(oldLaw.cra) })}
            {oldLaw.minimumTaxApplied && <> · {t("1% minimum tax")}</>}
          </dd>
        </div>
        <div className={`min-w-0 rounded-xl border-2 p-3 ${saves ? "border-naira/40 bg-naira-soft/50" : more ? "border-amber/40 bg-amber-soft/50" : "border-ink/15 bg-paper/60"}`}>
          <dt className={`text-xs font-semibold ${saves ? "text-naira-2" : more ? "text-amber" : "text-ink-3"}`}>{t("2026 law (NTA 2025)")}</dt>
          <dd className={`mt-1 font-mono text-base font-bold tabular-nums sm:text-lg ${saves ? "text-naira-2" : ""}`}>{naira(realTax)}</dd>
          <dd className="mt-0.5 text-xs text-ink-3">
            {t("Effective {rate}", { rate: percent(realRate) })} · {t("First ₦800k at 0%")}
          </dd>
        </div>
      </dl>
      <p className="mt-3 text-xs text-ink-3">
        {t("Same income and statutory deductions. The 2026 law ended CRA, made the first ₦800k tax-free, and added 20% rent relief (capped at ₦500k).")}
      </p>
    </Reveal>
  );
}

export default function Receipt({
  txns,
  details,
  period,
  source,
  accounts,
  found,
  foundOff,
  remember,
  onRemember,
  onBack,
  onStartOver,
  mixedSample = false,
}: {
  txns: ClassifiedTxn[];
  details: Details;
  period: StatementPeriod | null;
  source: Source | null;
  accounts: string[];
  found: FoundGroup[];
  foundOff: string[];
  remember: boolean;
  onRemember: (on: boolean) => void;
  onBack: () => void;
  onStartOver: () => void;
  /** Some statements are samples and some are the user's own. */
  mixedSample?: boolean;
}) {
  const { t, lang } = useT();
  const e = useMemo(() => estimate(txns, details, period), [txns, details, period]);
  const by = useMemo(() => sortedBy(txns), [txns]);
  const reducedMotion = useReducedMotion();
  const { totals, result: r } = e;
  const state = stateInfo(details.state);
  const owesNothing = e.toPay === 0;
  // Before the browser reports today's date, plan from the start of the tax year.
  const today = useToday() ?? `${TAX_YEAR}-01-01`;
  const plan = savingPlan(e.toPay, today);
  const planText =
    plan.months === 0
      ? t("The deadline has passed: pay it as soon as you can.")
      : plan.months === 1
        ? t("Pay it all this month, before 31 March.")
        : t("Set aside {month} a month for the {n} months left ({from} – {to}).", { month: naira(plan.perMonth), n: plan.months, from: plan.from, to: plan.to });
  const who = source?.kind === "sample" ? source.persona.name : "you";
  // Spoken naira: big inflows rounded ("15.4 million naira"), what you owe exact.
  const sayNaira = (n: number, round = false) =>
    round && n >= 1_000_000 ? `${(Math.round(n / 100_000) / 10).toString()} million naira` : `${Math.round(n).toLocaleString("en-NG")} naira`;
  const spoken = [
    t("Money that came in: {inflow}. Only {income} of it counts as income.", { inflow: sayNaira(totals.inflow, true), income: sayNaira(e.counted, true) }),
    owesNothing
      ? t("You owe nothing for {year}, but you still need to file.", { year: TAX_YEAR })
      : t("Your estimated tax for {year} is {tax}.", { year: TAX_YEAR, tax: sayNaira(e.toPay) }),
    !owesNothing && plan.months > 1 ? t("Set aside {month} a month until 31 March 2027.", { month: sayNaira(plan.perMonth) }) : "",
    t("File your return with {irs} by 31 March 2027, even if you owe nothing. This is an estimate, not tax advice.", { irs: state.irs }),
  ]
    .filter(Boolean)
    .join(" ");

  const [hideAmounts, setHideAmounts] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [cardPreview, setCardPreview] = useState<string | null>(null);
  const [showSheet, setShowSheet] = useState(false);
  const [moreActions, setMoreActions] = useState(false);
  const [moreYear, setMoreYear] = useState(false);
  const [copied, setCopied] = useState(false);
  const [done, setDone] = useState<Record<number, boolean>>({});
  // Starting over deletes the sorting: ask once, inline.
  const [confirmReset, setConfirmReset] = useState(false);
  // Downloads happen quietly in some browsers: say what was saved.
  const [saved, setSaved] = useState<string | null>(null);
  const credits = e.paye + e.wht;
  const isSample = mixedSample || source?.kind === "sample" || (source?.kind === "file" && !!source.sample);
  const salaryOnly = e.paye > 0 && e.counted > 0 && salaryLines(txns).reduce((s, x) => s + x.amount, 0) >= e.counted;
  const cardRef = useRef<HTMLDivElement>(null);

  const renderCardPng = useCallback(async () => {
    if (!cardRef.current) return null;
    return toPng(cardRef.current, { cacheBust: true, pixelRatio: 1, width: 1200, height: 675 });
  }, []);

  async function openSharePreview() {
    setSharing(true);
    try {
      const dataUrl = await renderCardPng();
      if (dataUrl) setCardPreview(dataUrl);
    } catch {
      // Image rendering failed; keep page usable.
    } finally {
      setSharing(false);
    }
  }

  // Re-render the preview live when "Hide my amounts" toggles inside the modal.
  useEffect(() => {
    if (!cardPreview) return;
    let cancelled = false;
    const raf = requestAnimationFrame(() => {
      void renderCardPng().then((url) => {
        if (!cancelled && url) setCardPreview(url);
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
    // Only re-render when hideAmounts toggles while open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hideAmounts]);

  useEffect(() => {
    if (!cardPreview) return;
    const onKey = (ev: KeyboardEvent) => ev.key === "Escape" && setCardPreview(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cardPreview]);

  async function downloadOrShareCard() {
    if (!cardPreview) return;
    setSharing(true);
    try {
      const blob = await (await fetch(cardPreview)).blob();
      const file = new File([blob], "wetiniowe-2026.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: `My inflow no be my income. Check yours before 31 March 2027: https://${SITE}` });
      } else {
        const a = document.createElement("a");
        a.href = cardPreview;
        a.download = "wetiniowe-2026.png";
        a.click();
        setSaved(t("Saved {file} to your downloads.", { file: "wetiniowe-2026.png" }));
      }
      setCardPreview(null);
    } catch {
      // User cancelled the share sheet; keep preview open.
    } finally {
      setSharing(false);
    }
  }

  function whatsapp() {
    window.open(whatsappShareUrl({ countsShare: e.countsShare, mythCost: e.mythCost, hideAmounts, site: SITE, pidgin: lang === "pcm" }), "_blank", "noopener,noreferrer");
  }

  function calendar() {
    downloadText("wetiniowe-file-2026-tax.ics", deadlineICS({ irs: state.irs, taxDue: e.toPay, setAside: plan.perMonth }), "text/calendar");
    setSaved(t("Saved {file}: open it to add the 31 March reminder to your calendar.", { file: "wetiniowe-file-2026-tax.ics" }));
  }

  function taxPack() {
    downloadText(
      "wetiniowe-2026-tax-pack.csv",
      taxPackCSV(e, txns, found, (k) => !foundOff.includes(k), state.name),
      "text/csv;charset=utf-8",
    );
    setSaved(t("Saved {file} to your downloads.", { file: "wetiniowe-2026-tax-pack.csv" }));
  }

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(filingSummary(e, details, state.name, state.irs, naira, state.portalUrl));
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  const steps = [
    t("Confirm your Tax ID with {irs}.", { irs: state.irs }),
    t("Keep proof: rent receipt or tenancy agreement, pension statements, invoices and platform payout reports."),
    // Whether PAYE-only employees must file themselves is read differently by different sources.
    salaryOnly
      ? t("If PAYE from one employer was your only income, ask {irs} whether you must file yourself. With any other income, file by 31 March 2027.", { irs: state.irs })
      : t("File your {year} self-assessment return with {irs} by 31 March 2027, even if you owe ₦0 (NTAA 2025, s. 13). Filing late costs ₦100,000, then ₦50,000 for every month after (s. 101).", { year: TAX_YEAR, irs: state.irs }),
    owesNothing
      ? t("Nothing to pay this year. Check again if your income grows.")
      : `${t("Pay {tax} by 31 March 2027.", { tax: naira(e.toPay) })} ${planText}`,
  ];

  return (
    <div className="animate-page">
      <TopBar onBack={onBack} step={4} title={t("Your tax receipt")} />

      {mixedSample ? (
        <p className="mb-3 flex items-center gap-2 text-sm text-ink-2">
          <SampleTag /> {t("Some of these statements are samples made up for this demo.")}
        </p>
      ) : (source?.kind === "sample" || (source?.kind === "file" && source.sample)) && (
        <p className="mb-3 flex items-center gap-2 text-sm text-ink-2">
          <SampleTag />{" "}
          {source.kind === "sample"
            ? t("{name}'s statement is made up for this demo.", { name: source.persona.name })
            : accounts.length > 1
              ? t("These statements are made up for this demo.")
              : t("This statement is made up for this demo.")}
        </p>
      )}

      {/* The answer first, before the receipt prints, on phones and laptops. A button, not a #link: a hash
          change would count as a step in the app's history and send the user back home. */}
      <button
        type="button"
        onClick={() => document.getElementById("todo")?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start", inline: "nearest" })}
        className="mb-4 flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border-2 border-ink bg-receipt px-4 py-3 text-left shadow-[0_4px_0_0_var(--color-ink)] lg:mb-6 lg:px-6 lg:py-4"
      >
        <span className="min-w-0">
          <span className="block font-mono text-xs leading-snug tracking-wide text-ink-3 uppercase sm:tracking-widest sm:whitespace-nowrap">
            {credits > 0 ? t("Estimated left to pay for {year}", { year: TAX_YEAR }) : t("Estimated tax for {year}", { year: TAX_YEAR })}
          </span>
          <span className="block font-display text-2xl font-extrabold tabular-nums lg:text-3xl">{naira(e.toPay)}</span>
        </span>
        <span className="shrink-0 text-right text-sm text-ink-2">
          {t("File by 31 Mar 2027")}
          <span className="flex items-center justify-end gap-1 font-semibold text-naira-2">
            {t("What to do")} <ArrowDown className="size-4" aria-hidden />
          </span>
        </span>
      </button>

      <div className="lg:grid lg:grid-cols-[minmax(0,30rem)_minmax(0,1fr)] lg:items-start lg:gap-10">
        <div>
          <div className="receipt-slot relative z-10 mx-3" aria-hidden />
          <div className="receipt-shadow -mt-2">
            <article aria-label="Tax receipt" className="receipt animate-print relative px-5 pt-9 pb-9 font-mono text-[0.82rem] leading-relaxed sm:px-7">
              <header className="receipt-line text-center" style={delayStyle(80)}>
                <div aria-hidden className="ng-flag-bar mx-auto mb-2.5 h-1.5 w-14 rounded-full border border-ink/15" />
                <p className="font-display text-2xl font-extrabold tracking-tight">WetinIOwe</p>
                <p className="text-xs uppercase tracking-widest">{t("Personal income tax · estimate")}</p>
                <p className="text-xs text-ink-2">{t("Year of assessment {year} · Nigeria Tax Act 2025", { year: TAX_YEAR })}</p>
                {accounts.length > 1 && <p className="mt-1 text-xs text-ink-2">{accounts.join(" + ")}</p>}
              </header>
              <hr className="dashed-rule my-4" />

              <div className="receipt-line space-y-1" style={delayStyle(160)}>
                <Line label={t("Money that came in")} value={naira(totals.inflow)} />
                <Line
                  label={t("Not income")}
                  value={totals.notIncome > 0 ? `−${naira(totals.notIncome)}` : naira(0)}
                  tone={totals.notIncome > 0 ? "minus" : undefined}
                />
                <Line label={t("Counts as income")} value={naira(e.counted)} strong />
                {totals.unsure > 0 && (
                  <p className="text-xs text-amber">{t("incl. {amount} you didn't confirm, counted to be safe", { amount: naira(totals.unsure) })}</p>
                )}
                <p className="text-xs text-ink-3">{t("Sorted by: {rule} rules · {ai} AI · {user} you", { rule: by.rule, ai: by.ai, user: by.user })}</p>
                {e.factor !== 1 && (
                  <Line label={t("Projected to 12 months (×{x})", { x: (12 / e.months).toFixed(2) })} value={naira(Math.round(e.counted * e.factor))} />
                )}
                {credits > 0 && <Line label={t("Tax already taken, added back")} value={`+${naira(credits)}`} />}
                {e.cryptoCost > 0 && <Line label={t("Crypto: what you paid for it")} value={`−${naira(e.cryptoCost)}`} tone="minus" />}
                {(e.factor !== 1 || credits > 0 || e.cryptoCost > 0) && <Line label={t("Gross income")} value={naira(e.grossIncome)} strong />}
                {e.factor === 1 && e.months < 12 && (
                  <p className="text-xs text-amber">{t("Only {n} of 12 months, not projected: tick it on Edit reliefs for a full-year figure.", { n: e.months })}</p>
                )}
              </div>

              {r.reliefs.businessExpenses > 0 && (
                <>
                  <hr className="dashed-rule my-4" />
                  <div className="receipt-line space-y-1" style={delayStyle(200)}>
                    <Line label={t("Business and work costs")} value={`−${naira(r.reliefs.businessExpenses)}`} tone="minus" />
                    <Line label={t("Income after costs")} value={naira(Math.max(0, e.grossIncome - r.reliefs.businessExpenses))} strong />
                  </div>
                </>
              )}

              <hr className="dashed-rule my-4" />
              <div className="receipt-line" style={delayStyle(240)}>
                <p className="text-xs uppercase tracking-widest text-ink-2">{t("Reliefs")}</p>
                <div className="mt-1 space-y-1">
                  {r.reliefs.rentRelief > 0 && <Line label={t("Rent relief (20%)")} value={`−${naira(r.reliefs.rentRelief)}`} tone="minus" />}
                  {r.reliefs.pension > 0 && <Line label={t("Pension")} value={`−${naira(r.reliefs.pension)}`} tone="minus" />}
                  {r.reliefs.nhf + r.reliefs.nhis + r.reliefs.lifeInsurance + r.reliefs.mortgageInterest > 0 && (
                    <Line
                      label={t("NHF, NHIS, insurance, home loan")}
                      value={`−${naira(r.reliefs.nhf + r.reliefs.nhis + r.reliefs.lifeInsurance + r.reliefs.mortgageInterest)}`}
                      tone="minus"
                    />
                  )}
                  {r.reliefs.total - r.reliefs.businessExpenses === 0 && <p className="text-ink-2">{t("None added")}</p>}
                  <Line label={t("Taxable income")} value={naira(r.taxableIncome)} strong />
                </div>
              </div>

              <hr className="dashed-rule my-4" />
              <div className="receipt-line space-y-1" style={delayStyle(320)}>
                {r.bands
                  .filter((b, i) => b.amountInBand > 0 || i === 0)
                  .map((b) => (
                    <div key={b.label} className="grid grid-cols-[1fr_auto_auto] gap-x-3">
                      <span>{t(b.label)}</span>
                      <span className="text-ink-2">@{Math.round(b.rate * 100)}%</span>
                      <span className="min-w-[6.5rem] text-right tabular-nums">{naira(b.tax)}</span>
                    </div>
                  ))}
              </div>

              <hr className="dashed-rule my-4" />
              <div className="receipt-line text-center" style={delayStyle(400)}>
                {credits > 0 && (
                  <div className="mb-3 space-y-1 text-left">
                    <Line label={t("Tax for {year}", { year: TAX_YEAR })} value={naira(r.totalTax)} />
                    {e.paye > 0 && <Line label={t("Already taken as PAYE")} value={`−${naira(e.paye)}`} tone="minus" />}
                    {e.wht > 0 && <Line label={t("Withholding tax credit")} value={`−${naira(e.wht)}`} tone="minus" />}
                  </div>
                )}
                <p className="text-xs uppercase tracking-widest">
                  {credits > 0 ? t("Estimated left to pay for {year}", { year: TAX_YEAR }) : t("Estimated tax for {year}", { year: TAX_YEAR })}
                </p>
                <p className="mt-1 font-display text-5xl font-extrabold tracking-tight">
                  <span className="marker marker-draw" style={delayStyle(480)}>
                    <AnimatedNumber value={e.toPay} from={0} format={naira} duration={640} delay={240} />
                  </span>
                </p>
                {owesNothing ? (
                  <p className="mt-2 font-sans text-base font-semibold text-naira">
                    {e.minWageExempt
                      ? t("Minimum-wage pay is exempt: ₦0 tax. Keep your payslips.")
                      : e.overpaid > 0
                        ? details.payeEstimated !== false && e.wht === 0
                          ? t("Tax already taken covers it. Our PAYE figure is an estimate, so check your payslips before you expect a refund.")
                          : t("Tax already taken covers it, with {amount} to spare: ask {irs} about a refund when you file.", { amount: naira(e.overpaid), irs: state.irs })
                        : credits > 0
                          ? t("Tax already taken covers it. You still need to file.")
                          : t("You owe ₦0, but you still need to file.")}
                  </p>
                ) : (
                  <>
                    <p className="mt-2">{t("Effective rate {rate}", { rate: percent(r.effectiveRate) })}</p>
                    <p className="mt-1 font-sans text-sm">
                      {plan.months > 1 ? (
                        <>
                          {t("Set aside")} <b className="tabular-nums">{naira(plan.perMonth)}</b>
                          {t("/month")} · {t("{n} months to 31 Mar", { n: plan.months })}
                        </>
                      ) : (
                        planText
                      )}
                    </p>
                  </>
                )}
                <ListenButton text={spoken} label={t("Hear it")} stopLabel={t("Stop")} />
              </div>

              <hr className="dashed-rule my-4" />
              <div className="receipt-line" style={delayStyle(480)}>
                <p className="text-center font-sans text-base">
                  {e.countsShare >= 0.995 ? (
                    t("All of what came in counts as income.")
                  ) : (
                    <>
                      {t("Your inflow no be your income: only")} <b>{percent(e.countsShare, 0)}</b> {t("of what came in counts.")}
                    </>
                  )}
                </p>
                <div className="barcode mx-auto mt-5 w-3/4" aria-hidden />
                {/* Once printed, the receipt gets its rubber stamp. */}
                <span aria-hidden className="pointer-events-none absolute right-3 bottom-12 sm:right-5">
                  <span className="stamp stamp-in text-[0.95rem] text-naira opacity-90" style={delayStyle(1250)}>
                    <Check className="size-4" strokeWidth={3} /> {t("Sorted")}
                  </span>
                </span>
                <p className="mt-3 text-center text-sm font-semibold text-ink-2">{t("Estimate · not tax advice")}</p>
              </div>
            </article>
          </div>

          {details.payeAnswer === "unsure" && (
            <p role="note" className="mt-4 flex gap-2 rounded-xl bg-amber-soft p-3 text-sm text-amber">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              {t("You weren't sure whether your employer took PAYE. If they did, you owe less than this: check a payslip and answer Yes on Edit reliefs.")}
            </p>
          )}

          {/* The working behind the number, right under the receipt: judges and users see why, not just what. */}
          <div className="mt-6">
            <TaxBreakdown e={e} details={details} found={found} foundOff={foundOff} t={t} />
          </div>
          {/* Under The working, whose words it explains; on laptops LawCompare also balances both columns. */}
          <div className="mt-6">
            <Glossary t={t} />
          </div>
          <div className="mt-6 hidden lg:block">
            <LawCompare oldLaw={e.oldLaw} realTax={r.totalTax} realRate={r.effectiveRate} diff={e.lawDiff} who={who} t={t} headingId="law-compare-desktop" />
          </div>
        </div>

        <div className="mt-6 space-y-6 lg:mt-0">
          <Reveal i={1} className="space-y-3">
            <Button className="w-full" onClick={() => setShowSheet(true)} title={t("Formal A4 computation schedule with Nigeria Tax Act 2025 citations")}>
              <Printer className="size-5" aria-hidden />
              {t("Print filing computation sheet")}
            </Button>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" className="px-3 text-sm lg:col-span-2" onClick={openSharePreview} disabled={sharing}>
                {sharing ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : <Share2 className="size-5" aria-hidden />}
                {sharing ? t("Making your card…") : t("Share my card")}
              </Button>
              <Button
                variant="secondary"
                className="px-3 text-sm lg:hidden"
                aria-expanded={moreActions}
                aria-controls="more-actions"
                onClick={() => setMoreActions((v) => !v)}
              >
                <Ellipsis className="size-5" aria-hidden />
                {moreActions ? t("Fewer options") : t("More options")}
              </Button>
            </div>
            {/* Phones show the everyday two; the rest open on demand. Desktop has room for all. */}
            <div id="more-actions" className={moreActions ? "space-y-3" : "hidden space-y-3 lg:block"}>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="secondary" className="px-3 text-sm" onClick={whatsapp}>
                  <MessageCircle className="size-5" aria-hidden />
                  {t("WhatsApp")}
                </Button>
                <Button variant="secondary" className="px-3 text-sm" onClick={copySummary} title={t("Copy the figures your tax form asks for")}>
                  {copied ? <Check className="animate-pop size-5 text-naira" aria-hidden /> : <ClipboardCopy className="size-5" aria-hidden />}
                  {copied ? t("Copied") : t("Copy figures")}
                </Button>
                <Button variant="secondary" className="px-3 text-sm" onClick={calendar} title={t("Add 31 March 2027 to your calendar, with reminders")}>
                  <CalendarPlus className="size-5" aria-hidden />
                  {t("Remind me")}
                </Button>
                <Button variant="secondary" className="px-3 text-sm" onClick={taxPack} title={t("Every line with its label and reason, as a spreadsheet")}>
                  <FileDown className="size-5" aria-hidden />
                  {t("Tax pack")}
                </Button>
              </div>
              <label className="flex cursor-pointer items-center justify-center gap-2 text-sm text-ink-2">
                <input type="checkbox" checked={hideAmounts} onChange={(ev) => setHideAmounts(ev.target.checked)} className="size-5 accent-naira" />
                {t("Hide my amounts on the card")}
              </label>
            </div>
            <p role="status" className={saved ? "rounded-xl bg-naira-soft px-3 py-2 text-center text-sm text-naira-2" : "sr-only"}>
              {copied ? t("Figures copied") : (saved ?? "")}
            </p>
          </Reveal>
          <section aria-labelledby="todo">
            <h2 id="todo" ref={revealTitle} className="reveal scroll-mt-4 font-display text-2xl font-bold">
              {t("Before 31 March 2027")}
            </h2>
            {state.portalUrl && (
              <a
                href={state.portalUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-3 flex items-center justify-between gap-3 rounded-2xl border-2 border-naira/40 bg-naira-soft/50 px-4 py-3 text-sm transition-colors hover:bg-naira-soft"
              >
                <span className="min-w-0">
                  <span className="block font-semibold text-naira-2">{t("Open {portal}", { portal: state.portalName ?? state.irs })}</span>
                  <span className="block truncate font-mono text-xs text-ink-2">{state.portalUrl.replace(/^https?:\/\//, "")}</span>
                </span>
                <ExternalLink className="size-4 shrink-0 text-naira-2" aria-hidden />
              </a>
            )}
            <ul className="mt-4 space-y-2">
              {steps.map((s, i) => (
                <Reveal as="li" key={s} i={i} step={70}>
                  <button
                    type="button"
                    aria-pressed={!!done[i]}
                    onClick={() => setDone((d) => ({ ...d, [i]: !d[i] }))}
                    className="flex w-full cursor-pointer items-start gap-3 rounded-2xl bg-receipt p-4 text-left transition-colors duration-200 hover:bg-paper-2/60"
                  >
                    {done[i] ? (
                      <CheckSquare className="animate-pop size-6 shrink-0 text-naira" aria-hidden />
                    ) : (
                      <Square className="size-6 shrink-0 text-ink-3" aria-hidden />
                    )}
                    <span className={`transition-colors duration-200 ${done[i] ? "text-ink-3 line-through" : ""}`}>{s}</span>
                  </button>
                </Reveal>
              ))}
            </ul>
          </section>
          {/* The deeper story of the year: open on desktop, one tap away on a phone. */}
          <section aria-labelledby="more-year" className="space-y-6">
            <button
              type="button"
              aria-expanded={moreYear}
              aria-controls="more-year-body"
              onClick={() => setMoreYear((v) => !v)}
              className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border-2 border-ink/15 bg-receipt px-4 py-3 text-left lg:hidden"
            >
              <span>
                <span id="more-year" className="block font-display text-lg font-bold">
                  {t("More about your year")}
                </span>
                <span className="block text-sm text-ink-2">{t("The transfer myth, when tax started, what if you earn more, old law vs 2026")}</span>
              </span>
              <ChevronDown className={`size-5 shrink-0 transition-transform ${moreYear ? "rotate-180" : ""}`} aria-hidden />
            </button>
            <div id="more-year-body" className={moreYear ? "space-y-6" : "hidden space-y-6 lg:block"}>
              <MythCost mythTax={e.mythTax} realTax={r.totalTax} cost={e.mythCost} who={who} t={t} />
              <BandTimeline
                txns={txns}
                reliefs={r.reliefs.total}
                projectedFrom={e.factor !== 1 ? e.months : null}
                yearTotal={e.grossIncome}
                adjust={{ paye: e.paye, wht: e.wht, cryptoCost: e.cryptoCost }}
                who={who}
                t={t}
              />
              <WhatIf details={details} grossIncome={e.grossIncome} tax={r.totalTax} credits={credits} today={today} t={t} />
              <div className="lg:hidden">
                <LawCompare oldLaw={e.oldLaw} realTax={r.totalTax} realRate={r.effectiveRate} diff={e.lawDiff} who={who} t={t} />
              </div>
            </div>
          </section>
          <Reveal as="div" i={2}>
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-ink/10 bg-receipt p-4 text-sm">
              <input type="checkbox" checked={remember} onChange={(ev) => onRemember(ev.target.checked)} className="mt-0.5 size-5 shrink-0 cursor-pointer accent-naira" />
              <span>
                <span className="flex items-center gap-1.5 font-semibold">
                  <Smartphone className="size-4" aria-hidden /> {t("Keep my sorting on this device")}
                </span>
                <span className="block text-ink-3">
                  {t("Saved in this browser only, never uploaded. Come back before 31 March and carry on. Start over to delete it.")}
                </span>
              </span>
            </label>
          </Reveal>

          <section className="space-y-2 text-sm text-ink-3">
            <p>
              {t(
                "Paid in USD/GBP? Earnings still sitting in Payoneer, Grey, or Wise wallets count too (converted at the official CBN rate on the date received). Add that wallet's statement as another account, and the withdrawals to your bank are matched instead of counted twice.",
              )}
            </p>
            <p>
              {t("Estimate only, not tax advice. Bands and reliefs from")}{" "}
              <a className="underline" href="https://taxsummaries.pwc.com/nigeria/individual/taxes-on-personal-income" target="_blank" rel="noreferrer">
                PwC Worldwide Tax Summaries, Nigeria
              </a>{" "}
              {t("(reviewed 29 May 2026). The government has said a finance law will correct errors in the new acts, so check again before you file.")}
            </p>
            {confirmReset ? (
              <span role="group" aria-label={t("Delete everything and start over?")} className="flex flex-wrap items-center gap-2 rounded-xl bg-stamp-soft p-3 text-ink">
                <span className="w-full text-sm font-semibold">{t("Delete everything and start over? Your sorting can't be brought back.")}</span>
                <Button variant="secondary" className="min-h-10 border-stamp px-3 text-sm text-stamp" onClick={onStartOver}>
                  <RotateCcw className="size-4" aria-hidden /> {t("Yes, start over")}
                </Button>
                <Button variant="ghost" className="min-h-10 text-sm" onClick={() => setConfirmReset(false)}>
                  {t("Keep it")}
                </Button>
              </span>
            ) : (
              <Button variant="ghost" onClick={() => setConfirmReset(true)}>
                <RotateCcw className="size-4" aria-hidden /> {t("Start over")}
              </Button>
            )}
            <Button variant="ghost" onClick={onBack}>
              <PencilLine className="size-4" aria-hidden /> {t("Edit reliefs")}
            </Button>
          </section>
        </div>
      </div>

      {showSheet && (
        <ComputationSheet
          e={e}
          details={details}
          period={period}
          state={state}
          accounts={accounts}
          sample={isSample}
          today={today}
          t={t}
          pidgin={lang === "pcm"}
          onClose={() => setShowSheet(false)}
        />
      )}

      {cardPreview &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="share-preview-title"
            onClick={(ev) => ev.target === ev.currentTarget && setCardPreview(null)}
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/60 p-4 backdrop-blur-xs"
          >
            <div className="animate-rise my-auto w-full max-w-xl space-y-4 rounded-2xl border-2 border-ink bg-paper p-5 shadow-[0_16px_40px_rgb(22_19_15/0.35)]">
              <div className="flex items-center justify-between gap-3">
                <h2 id="share-preview-title" className="font-display text-xl font-bold">
                  {t("Preview your share card")}
                </h2>
                <button
                  type="button"
                  aria-label={t("Close")}
                  onClick={() => setCardPreview(null)}
                  className="grid size-10 cursor-pointer place-items-center rounded-lg hover:bg-paper-2"
                >
                  <X className="size-5" aria-hidden />
                </button>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={cardPreview}
                alt="Preview of your shareable WetinIOwe tax summary card"
                className="aspect-video w-full rounded-xl border-2 border-ink/15 bg-paper object-contain"
              />
              <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-2">
                <input type="checkbox" checked={hideAmounts} onChange={(ev) => setHideAmounts(ev.target.checked)} className="size-5 accent-naira" />
                {t("Hide my amounts on the card")}
              </label>
              <div className="flex flex-wrap gap-2">
                <Button className="flex-1" onClick={downloadOrShareCard} disabled={sharing}>
                  <Download className="size-5" aria-hidden />
                  {t("Save card PNG")}
                </Button>
                <Button variant="secondary" onClick={() => setCardPreview(null)}>
                  {t("Close")}
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Off-screen share card, rendered to PNG on demand. */}
      <div aria-hidden className="pointer-events-none fixed top-0 -left-[10000px]">
        <div ref={cardRef} className="flex h-[675px] w-[1200px] items-stretch gap-10 bg-paper p-14 text-ink">
          <div className="flex flex-1 flex-col justify-between">
            <div>
              <div className="flex items-center gap-4">
                <p className="font-display text-3xl font-extrabold">WetinIOwe</p>
                {isSample && (
                  <span className="rounded-full bg-amber-soft px-4 py-1 font-mono text-lg font-bold uppercase tracking-wider text-amber">
                    {t("Sample data · fictional")}
                  </span>
                )}
              </div>
              <p className="mt-8 font-display text-7xl leading-[0.95] font-extrabold tracking-tight">
                My inflow no be my <span className="marker">income.</span>
              </p>
              {!hideAmounts && e.mythCost > 0 && (
                <p className="mt-8 text-3xl text-ink-2">
                  {t("The \"every transfer is taxed\" myth would have cost me")} <b className="text-stamp">{nairaShort(e.mythCost)}</b>.
                </p>
              )}
            </div>
            <p className="font-mono text-2xl text-ink-2">
              {t("Check yours at")} <b className="text-ink">{SITE}</b>
              <br />
              {t("before 31 March 2027")}
            </p>
          </div>
          <div className="receipt flex w-[430px] flex-col justify-center px-9 py-12 font-mono text-2xl">
            <p className="text-center text-lg uppercase tracking-widest">{t("My {year} tax check", { year: TAX_YEAR })}</p>
            {e.factor !== 1 && <p className="text-center text-base text-ink-2">{t("{n} months of statements · tax for the year", { n: e.months })}</p>}
            <hr className="dashed-rule my-6" />
            {hideAmounts ? (
              <>
                <p>{t("Counts as income")}</p>
                <p className="font-display text-7xl font-extrabold">{percent(e.countsShare, 0)}</p>
                <p className="mt-2 text-xl text-ink-2">{t("of what came in")}</p>
              </>
            ) : (
              <>
                <Line label={t("Came in")} value={nairaShort(totals.inflow)} />
                <Line label={t("Income")} value={nairaShort(e.counted)} />
                <hr className="dashed-rule my-6" />
                <p className="text-lg uppercase tracking-widest">{credits > 0 ? t("Left to pay") : t("Tax owed")}</p>
                <p className="font-display text-6xl font-extrabold">
                  <span className="marker">{nairaShort(e.toPay)}</span>
                </p>
              </>
            )}
            <div className="barcode mt-8" />
          </div>
        </div>
      </div>
    </div>
  );
}
