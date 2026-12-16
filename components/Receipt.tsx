"use client";

import { toPng } from "html-to-image";
import { CalendarPlus, Check, TriangleAlert, CheckSquare, ClipboardCopy, FileDown, LoaderCircle, MessageCircle, PencilLine, RotateCcw, Share2, Smartphone, Square } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { savingPlan } from "@/lib/dates";
import { estimate, filingSummary } from "@/lib/estimate";
import { deadlineICS, downloadText, taxPackCSV, whatsappShareUrl } from "@/lib/export";
import { naira, nairaShort, percent } from "@/lib/money";
import type { FoundGroup } from "@/lib/reliefs";
import { stateInfo } from "@/lib/states";
import { TAX_YEAR } from "@/lib/tax";
import type { ClassifiedTxn, Details, StatementPeriod } from "@/lib/types";
import BandTimeline from "./BandTimeline";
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
          <span className="marker marker-draw" style={delayStyle(340)}>
            <AnimatedNumber value={inView || reduced ? cost : 0} from={0} format={naira} duration={680} delay={200} />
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
              <AnimatedNumber value={inView || reduced ? realTax : mythTax} from={mythTax} format={naira} duration={760} delay={160} />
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
}) {
  const { t, lang } = useT();
  const e = useMemo(() => estimate(txns, details, period), [txns, details, period]);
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

  const [hideAmounts, setHideAmounts] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [done, setDone] = useState<Record<number, boolean>>({});
  // Starting over deletes the sorting: ask once, inline.
  const [confirmReset, setConfirmReset] = useState(false);
  // Downloads happen quietly in some browsers: say what was saved.
  const [saved, setSaved] = useState<string | null>(null);
  const credits = e.paye + e.wht;
  const salaryOnly = e.paye > 0 && txns.every((x) => x.category === "not_income" || x.reason === "salary");
  const cardRef = useRef<HTMLDivElement>(null);

  async function share() {
    if (!cardRef.current) return;
    setSharing(true);
    try {
      const dataUrl = await toPng(cardRef.current, { cacheBust: true, pixelRatio: 1, width: 1200, height: 675 });
      const blob = await (await fetch(dataUrl)).blob();
      const file = new File([blob], "wetiniowe-2026.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: `My inflow no be my income. Check yours before 31 March 2027: https://${SITE} #zurahack` });
      } else {
        const a = document.createElement("a");
        a.href = dataUrl;
        a.download = "wetiniowe-2026.png";
        a.click();
      }
    } catch {
      // User cancelled the share sheet, or the image failed; nothing to undo.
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
      await navigator.clipboard.writeText(filingSummary(e, details, state.name, state.irs, naira));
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
      : t("File your {year} self-assessment return with {irs} by 31 March 2027, even if you owe ₦0. Filing late attracts penalties.", { year: TAX_YEAR, irs: state.irs }),
    owesNothing
      ? t("Nothing to pay this year. Check again if your income grows.")
      : `${t("Pay {tax} by 31 March 2027.", { tax: naira(e.toPay) })} ${planText}`,
  ];

  return (
    <div className="animate-page">
      <TopBar onBack={onBack} step={4} title={t("Your tax receipt")} />

      {(source?.kind === "sample" || (source?.kind === "file" && source.sample)) && (
        <p className="mb-3 flex items-center gap-2 text-sm text-ink-2">
          <SampleTag />{" "}
          {source.kind === "sample"
            ? t("{name}'s statement is made up for this demo.", { name: source.persona.name })
            : accounts.length > 1
              ? t("These statements are made up for this demo.")
              : t("This statement is made up for this demo.")}
        </p>
      )}

      <div className="lg:grid lg:grid-cols-[minmax(0,30rem)_minmax(0,1fr)] lg:items-start lg:gap-10">
        <div>
          <div className="receipt-slot relative z-10 mx-3" aria-hidden />
          <div className="receipt-shadow -mt-2">
            <article aria-label="Tax receipt" className="receipt animate-print relative px-5 pt-9 pb-9 font-mono text-[0.82rem] leading-relaxed sm:px-7">
              <header className="receipt-line text-center" style={delayStyle(80)}>
                <p className="font-display text-2xl font-extrabold tracking-tight">WetinIOwe</p>
                <p className="text-xs uppercase tracking-widest">{t("Personal income tax · estimate")}</p>
                <p className="text-xs text-ink-2">{t("Year of assessment {year} · Nigeria Tax Act 2025", { year: TAX_YEAR })}</p>
                {accounts.length > 1 && <p className="mt-1 text-xs text-ink-2">{accounts.join(" + ")}</p>}
              </header>
              <hr className="dashed-rule my-4" />

              <div className="receipt-line space-y-1" style={delayStyle(160)}>
                <Line label={t("Money that came in")} value={naira(totals.inflow)} />
                <Line label={t("Not income")} value={`−${naira(totals.notIncome)}`} tone="minus" />
                <Line label={t("Counts as income")} value={naira(e.counted)} strong />
                {totals.unsure > 0 && (
                  <p className="text-xs text-amber">{t("incl. {amount} you didn't confirm, counted to be safe", { amount: naira(totals.unsure) })}</p>
                )}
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
                  {credits > 0 ? t("Left to pay for {year}", { year: TAX_YEAR }) : t("Total tax for {year}", { year: TAX_YEAR })}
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
              </div>

              <hr className="dashed-rule my-4" />
              <div className="receipt-line" style={delayStyle(480)}>
                <p className="text-center font-sans text-base">
                  {t("Your inflow no be your income: only")} <b>{percent(e.countsShare, 0)}</b> {t("of what came in counts.")}
                </p>
                <div className="barcode mx-auto mt-5 w-3/4" aria-hidden />
                {/* Once printed, the receipt gets its rubber stamp. */}
                <span aria-hidden className="pointer-events-none absolute right-3 bottom-12 sm:right-5">
                  <span className="stamp stamp-in text-[0.95rem] text-naira opacity-90" style={delayStyle(1250)}>
                    <Check className="size-4" strokeWidth={3} /> {t("Sorted")}
                  </span>
                </span>
                <p className="mt-2 text-center text-[0.68rem] uppercase tracking-widest text-ink-3">{t("Estimate · not tax advice")}</p>
              </div>
            </article>
          </div>

          {details.payeAnswer === "unsure" && (
            <p role="note" className="mt-4 flex gap-2 rounded-xl bg-amber-soft p-3 text-sm text-amber">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              {t("You weren't sure whether your employer took PAYE. If they did, you owe less than this: check a payslip and answer Yes on Edit reliefs.")}
            </p>
          )}

          <div className="mt-6 space-y-6">
            <BandTimeline
              txns={txns}
              reliefs={r.reliefs.total}
              projectedFrom={e.factor !== 1 ? e.months : null}
              yearTotal={e.grossIncome}
              who={who}
              t={t}
            />
            <WhatIf details={details} grossIncome={e.grossIncome} tax={r.totalTax} paye={e.paye} today={today} t={t} />
          </div>
        </div>

        <div className="mt-6 space-y-6 lg:mt-0">
          <MythCost mythTax={e.mythTax} realTax={r.totalTax} cost={e.mythCost} who={who} t={t} />

          <Reveal i={1} className="space-y-3">
            <Button className="w-full" onClick={share} disabled={sharing}>
              {sharing ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : <Share2 className="size-5" aria-hidden />}
              {sharing ? t("Making your card…") : t("Share my card")}
            </Button>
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
            <p role="status" className={saved ? "rounded-xl bg-naira-soft px-3 py-2 text-center text-sm text-naira-2" : "sr-only"}>
              {copied ? t("Figures copied") : (saved ?? "")}
            </p>
          </Reveal>

          <Reveal as="div" i={2}>
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-ink/10 bg-receipt p-4 text-sm">
              <input type="checkbox" checked={remember} onChange={(ev) => onRemember(ev.target.checked)} className="mt-0.5 size-5 shrink-0 cursor-pointer accent-naira" />
              <span>
                <span className="flex items-center gap-1.5 font-semibold">
                  <Smartphone className="size-4" aria-hidden /> {t("Keep my sorting on this phone")}
                </span>
                <span className="block text-ink-3">
                  {t("Saved in this browser only, never uploaded. Come back before 31 March and carry on. Start over to delete it.")}
                </span>
              </span>
            </label>
          </Reveal>

          <section aria-labelledby="todo">
            <h2 id="todo" ref={revealTitle} className="reveal font-display text-2xl font-bold">
              {t("Before 31 March 2027")}
            </h2>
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

      {/* Off-screen share card, rendered to PNG on demand. */}
      <div aria-hidden className="pointer-events-none fixed top-0 -left-[10000px]">
        <div ref={cardRef} className="flex h-[675px] w-[1200px] items-stretch gap-10 bg-paper p-14 text-ink">
          <div className="flex flex-1 flex-col justify-between">
            <div>
              <p className="font-display text-3xl font-extrabold">WetinIOwe</p>
              <p className="mt-8 font-display text-7xl leading-[0.95] font-extrabold tracking-tight">
                My inflow no be my <span className="marker">income.</span>
              </p>
              {!hideAmounts && e.mythCost > 0 && (
                <p className="mt-8 text-3xl text-ink-2">
                  The &quot;every transfer is taxed&quot; myth would have cost me <b className="text-stamp">{nairaShort(e.mythCost)}</b>.
                </p>
              )}
            </div>
            <p className="font-mono text-2xl text-ink-2">
              Check yours at <b className="text-ink">{SITE}</b>
              <br />
              before 31 March 2027
            </p>
          </div>
          <div className="receipt flex w-[430px] flex-col justify-center px-9 py-12 font-mono text-2xl">
            <p className="text-center text-lg uppercase tracking-widest">My {TAX_YEAR} tax check</p>
            {e.factor !== 1 && <p className="text-center text-base text-ink-2">{e.months} months of statements · tax for the year</p>}
            <hr className="dashed-rule my-6" />
            {hideAmounts ? (
              <>
                <p>Counts as income</p>
                <p className="font-display text-7xl font-extrabold">{percent(e.countsShare, 0)}</p>
                <p className="mt-2 text-xl text-ink-2">of what came in</p>
              </>
            ) : (
              <>
                <Line label="Came in" value={nairaShort(totals.inflow)} />
                <Line label="Income" value={nairaShort(e.counted)} />
                <hr className="dashed-rule my-6" />
                <p className="text-lg uppercase tracking-widest">{credits > 0 ? "Left to pay" : "Tax owed"}</p>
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
