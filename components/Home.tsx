"use client";

import { ArrowRight, BadgeCheck, CalendarClock, CodeXml, FileUp, History, Lock, ReceiptText, ShieldCheck, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore, type CSSProperties } from "react";
import { classifyAll, totalsOf } from "@/lib/classify";
import { daysUntilDeadline } from "@/lib/dates";
import { nairaShort } from "@/lib/money";
import { PERSONAS, type Persona } from "@/lib/samples";
import { clearSession, savedSessionSnapshot, subscribeSession, type SavedSession } from "@/lib/session";
import type { Details, ParseResult } from "@/lib/types";
import { LangToggle, useT } from "./i18n";
import Myths from "./Myths";
import NarrationTry from "./NarrationTry";
import { Reveal, stagger } from "./Reveal";
import StampDemo from "./StampDemo";
import type { Source } from "./WetinApp";
import { Button, SampleTag } from "./ui";

const noop = () => () => {};

/** City-stamped emblem colours for the three fictional Nigerian personas. */
const CITY_STAMP: Record<string, { code: string; ring: string }> = {
  tolu: { code: "ILR", ring: "border-naira/45 bg-naira-soft text-naira-2" },
  chidi: { code: "LOS", ring: "border-amber/45 bg-marker/45 text-ink" },
  amaka: { code: "ABV", ring: "border-stamp/35 bg-stamp-soft text-stamp" },
};

function useDaysLeft(): number | null {
  return useSyncExternalStore(noop, () => daysUntilDeadline(), () => null);
}

export function personaParse(p: Persona): ParseResult {
  const dates = p.txns.map((t) => t.date).sort();
  return {
    txns: p.txns,
    outflows: p.outflows,
    period: { from: dates[0], to: dates[dates.length - 1], months: 12 },
    skippedDebits: 0,
    warnings: [],
  };
}

function useSavedSession(): SavedSession | null {
  return useSyncExternalStore(subscribeSession, savedSessionSnapshot, () => null);
}

function ResumeBanner({ saved, onResume }: { saved: SavedSession; onResume: (s: SavedSession) => void }) {
  const { t } = useT();
  const [confirm, setConfirm] = useState(false);
  const first = saved.sources[0];
  const what =
    first?.kind === "sample"
      ? t("{name}'s sample statement", { name: PERSONAS.find((p) => p.id === first.personaId)?.name ?? "A" })
      : saved.accounts.length > 1
        ? t("{n} statements", { n: saved.accounts.length })
        : first?.kind === "file"
          ? first.name
          : t("Your pasted alerts");
  return (
    <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border-2 border-naira/40 bg-naira-soft/60 p-3 text-sm">
      <History className="size-5 shrink-0 text-naira" aria-hidden />
      <p className="min-w-0 flex-1">
        <b>{t("Pick up where you stopped")}</b>
        <span className="block truncate text-ink-2">
          {what} · {t("{n} lines sorted", { n: saved.txns.length })}
          {saved.remember ? ` · ${t("kept on this device")}` : ""}
        </span>
      </p>
      {confirm ? (
        <div className="flex w-full flex-wrap items-center gap-2">
          <span className="flex-1 font-semibold">{t("Delete your saved sorting?")}</span>
          <Button variant="secondary" className="min-h-10 border-stamp px-3 text-sm text-stamp" onClick={clearSession}>
            {t("Delete")}
          </Button>
          <Button variant="ghost" className="min-h-10 text-sm" onClick={() => setConfirm(false)}>
            {t("Keep it")}
          </Button>
        </div>
      ) : (
        <div className="flex items-center gap-1">
          <Button className="min-h-10 px-4 text-sm" onClick={() => onResume(saved)}>
            {t("Continue")}
          </Button>
          <button
            type="button"
            onClick={() => setConfirm(true)}
            aria-label={t("Forget it")}
            title={t("Forget it")}
            className="grid size-10 cursor-pointer place-items-center rounded-lg text-ink-2 hover:bg-paper-2 hover:text-ink"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}

export default function Home({
  onSample,
  onOwn,
  onResume,
}: {
  onSample: (parsed: ParseResult, src: Source, preset?: Partial<Details>) => void;
  onOwn: () => void;
  onResume: (s: SavedSession) => void;
}) {
  const days = useDaysLeft();
  const saved = useSavedSession();
  const { t } = useT();

  return (
    <div>
      <header className="drop-in flex items-center justify-between gap-3 py-5">
        <div className="flex items-center gap-2">
          <span className="relative grid size-9 place-items-center overflow-hidden rounded-lg bg-ink text-receipt">
            <ReceiptText className="size-5 -translate-y-0.5" aria-hidden />
            <span aria-hidden className="ng-flag-bar absolute inset-x-0 bottom-0 h-1" />
          </span>
          <span className="font-display text-xl font-extrabold tracking-tight">WetinIOwe</span>
        </div>
        <nav aria-label="Page" className="flex items-center gap-1 text-sm font-semibold">
          <a href="#how" className="hidden rounded-lg px-3 py-2 text-ink-2 hover:bg-paper-2 hover:text-ink md:inline-block">
            {t("How it works")}
          </a>
          <a href="#myths" className="hidden rounded-lg px-3 py-2 text-ink-2 hover:bg-paper-2 hover:text-ink md:inline-block">
            {t("Myths")}
          </a>
          <Link href="/judges" className="hidden rounded-lg px-3 py-2 text-ink-2 hover:bg-paper-2 hover:text-ink md:inline-block">
            {t("Judges' tour")}
          </Link>
          <span className="hidden rounded-full border-2 border-ink/15 bg-receipt px-3 py-1 font-mono text-xs uppercase tracking-wider text-ink-2 lg:inline-block">
            {t("2026 tax · free")}
          </span>
          <LangToggle />
        </nav>
      </header>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-x-14 lg:gap-y-10 lg:pt-6">
      <section className="pt-4 lg:col-start-1 lg:row-start-1 lg:pt-0">
        {saved && (
          <div className="enter" style={stagger(0, 40)}>
            <ResumeBanner saved={saved} onResume={onResume} />
          </div>
        )}
        <p className="enter inline-flex items-center gap-2 rounded-full border-2 border-ink bg-marker px-3 py-1 text-sm font-semibold" style={stagger(0, 90)}>
          <CalendarClock className="size-4" aria-hidden />
          {days === null ? (
            t("File your 2026 tax by 31 March 2027")
          ) : (
            <>
              {t("{days} days left to file your 2026 tax", { days })}
              <span className="hidden sm:inline">&nbsp;· 31 Mar 2027</span>
            </>
          )}
        </p>
        <h1 className="mt-5 font-display text-[2.7rem] leading-[0.98] font-extrabold tracking-tight sm:text-6xl lg:text-7xl">
          {/* Word by word, then the highlighter swipes under "income." */}
          {["Your", "inflow", "no", "be", "your"].map((w, i) => (
            <span key={i}>
              <span className="word">
                <span style={stagger(i, 120)}>{w}</span>
              </span>{" "}
            </span>
          ))}
          <span className="word">
            <span style={stagger(5, 120)}>
              <span className="marker marker-draw" style={{ "--delay": "720ms" } as CSSProperties}>
                income.
              </span>
            </span>
          </span>
        </h1>
        <p className="enter mt-4 text-lg leading-relaxed text-ink-2" style={stagger(0, 560)}>
          {t(
            "Since January, people dey fear say every transfer go get tax. It won't. Drop your bank statement and see which money Nigeria's new tax law actually counts, and what you owe for 2026.",
          )}
        </p>
        {/* Laptops with short screens: a way in before the fold (phones reach the samples right below). */}
        <div className="enter mt-5 hidden flex-wrap gap-3 lg:flex" style={stagger(1, 600)}>
          <Button onClick={() => onSample(personaParse(PERSONAS[0]), { kind: "sample", persona: PERSONAS[0] }, PERSONAS[0].details)}>
            {t("Try {name}'s statement", { name: PERSONAS[0].name })} <ArrowRight className="size-5" aria-hidden />
          </Button>
          <Button variant="secondary" onClick={onOwn}>
            {t("Use my own statement")}
          </Button>
        </div>
        <dl className="mt-6 grid grid-cols-3 gap-2 text-center">
          {[
            ["1 Jan 2026", "new tax law in force"],
            ["₦800,000", "first slice taxed at 0%"],
            ["31 Mar 2027", "first returns due"],
          ].map(([v, k], i) => (
            <div key={k} className="enter rounded-xl border-2 border-ink/10 bg-receipt px-2 py-3" style={stagger(i, 660, 80)}>
              <dt className="sr-only">{t(k)}</dt>
              <dd className="font-mono text-sm font-bold sm:text-base">{v}</dd>
              <dd className="mt-0.5 text-xs leading-snug text-ink-3">{t(k)}</dd>
            </div>
          ))}
        </dl>
      </section>

      <Reveal base={240} className="order-3 lg:order-none lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center">
        <StampDemo />
      </Reveal>

      <section aria-labelledby="try" className="space-y-3 lg:col-start-1 lg:row-start-2">
        <div className="enter flex flex-wrap items-center justify-between gap-2" style={stagger(0, 760)}>
          <h2 id="try" className="font-display text-lg font-bold whitespace-nowrap">
            {t("Try a sample statement")}
          </h2>
          <SampleTag>{t("Fictional people")}</SampleTag>
        </div>
        <ul className="space-y-3">
          {PERSONAS.map((p, i) => {
            const totals = totalsOf(classifyAll(p.txns));
            return (
              <li key={p.id} className="enter" style={stagger(i, 840, 90)}>
                <button
                  type="button"
                  onClick={() => onSample(personaParse(p), { kind: "sample", persona: p }, p.details)}
                  className="group flex w-full cursor-pointer items-center gap-4 rounded-2xl border-2 border-ink bg-receipt p-4 text-left shadow-[0_4px_0_0_var(--color-ink)] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-1 active:shadow-none"
                >
                  <span
                    className={`flex size-12 shrink-0 flex-col items-center justify-center rounded-full border-2 border-dashed leading-none ${
                      CITY_STAMP[p.id]?.ring ?? "border-naira/45 bg-naira-soft text-naira-2"
                    }`}
                  >
                    <span className="font-display text-lg font-extrabold">{p.name[0]}</span>
                    <span className="mt-0.5 font-mono text-[9px] font-bold tracking-wider uppercase opacity-80">
                      {CITY_STAMP[p.id]?.code ?? "NG"}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">
                      {p.name} · {p.city}
                    </span>
                    <span className="block text-sm text-ink-2">{t(p.role)}</span>
                    <span className="mt-1 block font-mono text-xs text-ink-3">
                      {t("{amount} came in · {n} inflows", { amount: nairaShort(totals.inflow), n: p.txns.length })}
                    </span>
                  </span>
                  <ArrowRight
                    className={`size-5 shrink-0 transition-transform group-hover:translate-x-1 ${i === 0 ? "nudge" : ""}`}
                    aria-hidden
                  />
                </button>
              </li>
            );
          })}
        </ul>

        <div className="enter pt-2" style={stagger(0, 1120)}>
          <Button variant="secondary" className="w-full" onClick={onOwn}>
            <FileUp className="size-5" aria-hidden />
            {t("Use my own statement")}
          </Button>
          <ul aria-label="Why you can trust it" className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm text-ink-2">
            <li className="inline-flex items-center gap-1.5">
              <Lock className="size-4 text-naira" aria-hidden />
              {t("Stays in your browser")}
            </li>
            <li className="inline-flex items-center gap-1.5">
              <BadgeCheck className="size-4 text-naira" aria-hidden />
              {t("No signup")}
            </li>
            <li className="inline-flex items-center gap-1.5">
              <ShieldCheck className="size-4 text-naira" aria-hidden />
              {t("Sources cited")}
            </li>
          </ul>
        </div>
      </section>
      </div>

      <NarrationTry />

      <section aria-labelledby="how" className="mt-12">
        <Reveal>
          <h2 id="how" className="scroll-mt-6 font-display text-2xl font-bold">
            {t("How it works")}
          </h2>
        </Reveal>
        <ol className="mt-4 grid gap-3 lg:grid-cols-3">
          {[
            ["Add your statements", "Upload the PDF, Excel or CSV statement from each bank app, or paste your alerts. Transfers between your own accounts are matched."],
            ["Sort what came in", "Rules stamp each inflow as income or not income; AI suggests the unclear ones. Tap to change any stamp."],
            ["Get your tax receipt", "Rent, pension and work costs are found in your money out. 2026 bands applied, plus what to set aside and how to file."],
          ].map(([title, body], i) => (
            <Reveal as="li" key={title} i={i} base={80} className="flex gap-4 rounded-2xl border-2 border-ink/10 bg-receipt p-4">
              <span className="stamp-in inline-block font-mono text-2xl font-bold text-naira" style={{ "--delay": `${300 + i * 120}ms` } as CSSProperties}>
                {String(i + 1).padStart(2, "0")}
              </span>
              <span>
                <span className="block font-semibold">{t(title)}</span>
                <span className="block text-ink-2">{t(body)}</span>
              </span>
            </Reveal>
          ))}
        </ol>
      </section>

      <Myths />

      <Reveal as="footer" className="mt-14 border-t-2 border-dashed border-line pt-8 pb-4 text-sm text-ink-3">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-md space-y-2">
            <p className="flex items-center gap-2 font-display text-base font-extrabold text-ink">
              <ReceiptText className="size-4" aria-hidden /> WetinIOwe
            </p>
            <p>
              {t("An estimate, not tax advice. Bands and reliefs from the Nigeria Tax Act 2025, as summarised by")}{" "}
              <a className="underline hover:text-ink" href="https://taxsummaries.pwc.com/nigeria/individual/taxes-on-personal-income" target="_blank" rel="noreferrer">
                PwC Worldwide Tax Summaries
              </a>{" "}
              {t("(reviewed 29 May 2026).")}
            </p>
          </div>
          <ul className="space-y-2">
            <li className="flex items-center gap-2">
              <Lock className="size-4" aria-hidden /> {t("Your statement is read in this browser, never uploaded")}
            </li>
            <li className="flex items-center gap-2">
              <Sparkles className="size-4" aria-hidden /> {t("AI sees only unclear lines: narration and amount, names and numbers removed. You can switch it off.")}
            </li>
            <li>
              <Link className="inline-flex items-center gap-2 underline hover:text-ink" href="/judges">
                <BadgeCheck className="size-4" aria-hidden /> {t("For judges: the 2-minute tour")}
              </Link>
            </li>
            <li>
              <Link className="inline-flex items-center gap-2 underline hover:text-ink" href="/privacy">
                <ShieldCheck className="size-4" aria-hidden /> {t("Privacy: what happens to your statement")}
              </Link>
            </li>
            <li>
              <a className="inline-flex items-center gap-2 underline hover:text-ink" href="https://github.com/bagusardin25/wetiniowe" target="_blank" rel="noreferrer">
                <CodeXml className="size-4" aria-hidden /> {t("Open source on GitHub")}
              </a>
            </li>
          </ul>
        </div>
        <p className="mt-6 flex items-center gap-2.5 font-mono text-xs uppercase tracking-wider">
          <span aria-hidden className="ng-flag-bar inline-block h-2 w-6 rounded-xs border border-ink/15" />
          {t("Built for Zura Hack: Beta Edition")}
        </p>
      </Reveal>
    </div>
  );
}
