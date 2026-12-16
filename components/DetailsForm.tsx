"use client";

import { ArrowRight, Info, ScanSearch, TriangleAlert } from "lucide-react";
import { useId, useState } from "react";
import { shortDate } from "@/lib/dates";
import { naira, parseTypedAmount } from "@/lib/money";
import { RELIEF_FIELD_LABEL, type FoundGroup, type ReliefField } from "@/lib/reliefs";
import { STATES } from "@/lib/states";
import { rentRelief } from "@/lib/tax";
import type { Details, StatementPeriod } from "@/lib/types";
import { useT, type T } from "./i18n";
import { Button, TopBar } from "./ui";

const FIELD_HINT: Record<ReliefField, string> = {
  annualRent: "Rent for the home you live in. Keep the receipt or tenancy agreement.",
  pensionAnnual: "Contributions to your RSA or micro pension.",
  nhfAnnual: "National Housing Fund contributions.",
  nhisAnnual: "Only contributions under the national health insurance scheme count.",
  lifeInsuranceAnnual: "Premiums on a life insurance or annuity policy.",
  businessExpensesAnnual: "Only if it was wholly and exclusively for your work. Untick anything personal.",
};

function FoundReliefs({ found, off, onToggle, t }: { found: FoundGroup[]; off: string[]; onToggle: (key: string, on: boolean) => void; t: T }) {
  const fields = [...new Set(found.map((g) => g.field))];
  const used = found.filter((g) => !off.includes(g.key)).reduce((s, g) => s + g.annual, 0);
  return (
    <section aria-labelledby="found" className="animate-rise rounded-2xl border-2 border-ink bg-receipt p-4 shadow-[0_4px_0_0_var(--color-ink)]">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-naira-soft text-naira-2">
          <ScanSearch className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 id="found" className="font-display text-lg leading-tight font-bold">
            {t("Found in your money out")}
          </h2>
          <p className="text-sm text-ink-2">
            {t("We read what left your account and filled in these reliefs: {amount} in all. Untick anything that isn't right.", { amount: naira(used) })}
          </p>
        </div>
      </div>
      <div className="mt-3 space-y-3">
        {fields.map((f) => (
          <fieldset key={f}>
            <legend className="font-mono text-xs uppercase tracking-wider text-ink-3">{t(RELIEF_FIELD_LABEL[f])}</legend>
            <p className="text-xs text-ink-3">{t(FIELD_HINT[f])}</p>
            <ul className="mt-1.5 space-y-1.5">
              {found
                .filter((g) => g.field === f)
                .map((g) => {
                  const on = !off.includes(g.key);
                  const dates = g.lines.map((l) => l.date).sort();
                  return (
                    <li key={g.key}>
                      <label
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-2.5 transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-naira ${
                          on ? "border-naira/50 bg-naira-soft/40" : "border-ink/10 bg-paper/60"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={on}
                          onChange={(e) => onToggle(g.key, e.target.checked)}
                          className="mt-0.5 size-5 shrink-0 cursor-pointer accent-naira"
                        />
                        <span className="min-w-0 flex-1">
                          <span className={`block font-mono text-sm break-words ${on ? "" : "text-ink-3 line-through"}`}>{g.label}</span>
                          <span className="block text-xs text-ink-3">
                            {g.lines.length === 1
                              ? t("1 payment · {date}", { date: shortDate(dates[0]) })
                              : t("{n} payments · {from} – {to}", { n: g.lines.length, from: shortDate(dates[0]), to: shortDate(dates[dates.length - 1]) })}
                            {g.projected ? ` · ${t("projected to 12 months")}` : ""}
                          </span>
                        </span>
                        <span className={`shrink-0 font-mono text-sm font-bold tabular-nums ${on ? "" : "text-ink-3"}`}>{naira(g.annual)}</span>
                      </label>
                    </li>
                  );
                })}
            </ul>
          </fieldset>
        ))}
      </div>
    </section>
  );
}

function MoneyField({
  label,
  hint,
  value,
  onChange,
  suffix = "per year",
}: {
  label: string;
  hint?: string;
  value: number;
  onChange: (n: number) => void;
  suffix?: string;
}) {
  const id = useId();
  const [text, setText] = useState(value ? value.toLocaleString("en-NG") : "");
  // Follow changes made elsewhere (a found relief ticked on or off) without fighting the typing.
  const [shown, setShown] = useState(value);
  if (value !== shown) {
    setShown(value);
    if (parseTypedAmount(text) !== value) setText(value ? value.toLocaleString("en-NG") : "");
  }
  return (
    <div>
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      <div className="mt-1.5 flex items-center rounded-xl border-2 border-ink/20 bg-receipt focus-within:border-naira">
        <span className="pl-4 font-mono text-ink-3" aria-hidden>
          ₦
        </span>
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          value={text}
          placeholder="0"
          onChange={(e) => {
            setText(e.target.value);
            onChange(parseTypedAmount(e.target.value));
          }}
          onBlur={() => setText(value ? value.toLocaleString("en-NG") : "")}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className="min-h-12 w-full bg-transparent px-2 font-mono text-lg focus:outline-none"
        />
        <span className="pr-4 text-sm whitespace-nowrap text-ink-3">{suffix}</span>
      </div>
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-ink-3">
          {hint}
        </p>
      )}
    </div>
  );
}

export default function DetailsForm({
  details,
  period,
  found,
  foundOff,
  onToggleFound,
  onChange,
  onBack,
  onNext,
}: {
  details: Details;
  period: StatementPeriod | null;
  found: FoundGroup[];
  foundOff: string[];
  onToggleFound: (key: string, on: boolean) => void;
  onChange: (d: Details) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const { t } = useT();
  const set = <K extends keyof Details>(k: K, v: Details[K]) => onChange({ ...details, [k]: v });
  const [pensionChoice, setPensionChoice] = useState<boolean | null>(null);
  const pensionOn = pensionChoice ?? details.pensionAnnual > 0;
  const months = period?.months ?? 12;
  const moreFound = found.some((g) => ["nhfAnnual", "nhisAnnual", "lifeInsuranceAnnual"].includes(g.field));

  return (
    <div className="animate-rise space-y-6">
      <TopBar onBack={onBack} step={3} title={t("Rent & reliefs")} />

      {found.length > 0 && <FoundReliefs found={found} off={foundOff} onToggle={onToggleFound} t={t} />}

      <fieldset>
        <legend className="font-semibold">{t("Where do you live?")}</legend>
        <p className="text-sm text-ink-3">{t("You file with the revenue service of your state.")}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {STATES.map((s) => (
            <label
              key={s.code}
              className={`min-h-10 cursor-pointer rounded-full border-2 px-4 py-2 text-sm font-semibold transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-naira ${
                details.state === s.code ? "border-ink bg-ink text-receipt" : "border-ink/20 bg-receipt hover:border-ink"
              }`}
            >
              <input
                type="radio"
                name="state"
                value={s.code}
                checked={details.state === s.code}
                onChange={() => set("state", s.code)}
                className="sr-only"
              />
              {s.code === "OTHER" ? t(s.name) : s.name}
            </label>
          ))}
        </div>
      </fieldset>

      <MoneyField
        label={t("Rent you pay")}
        value={details.annualRent}
        onChange={(n) => set("annualRent", n)}
        suffix={t("per year")}
        hint={`${t("Tenants only (homeowners don't qualify). Rent relief is 20% of rent paid, up to ₦500,000")}${details.annualRent ? ` → ${naira(rentRelief(details.annualRent))}` : ""}. ${t("Keep your receipt or tenancy agreement.")}`}
      />

      <MoneyField
        label={t("Work costs (optional)")}
        value={details.businessExpensesAnnual}
        onChange={(n) => set("businessExpensesAnnual", n)}
        suffix={t("per year")}
        hint={t("Only costs spent wholly and exclusively on earning this income: data for work, software, coworking, a work laptop.")}
      />

      <div className="rounded-2xl bg-receipt p-4">
        <label className="flex cursor-pointer items-center justify-between gap-3">
          <span>
            <span className="block font-semibold">{t("I pay into a pension (RSA)")}</span>
            <span className="block text-sm text-ink-3">{t("Contributions under the national pension scheme reduce your tax.")}</span>
          </span>
          <input
            type="checkbox"
            checked={pensionOn}
            onChange={(e) => {
              setPensionChoice(e.target.checked);
              if (!e.target.checked) set("pensionAnnual", 0);
            }}
            className="size-6 shrink-0 cursor-pointer accent-naira"
          />
        </label>
        {pensionOn && (
          <div className="mt-4">
            <MoneyField label={t("Pension contributions")} suffix={t("per year")} value={details.pensionAnnual} onChange={(n) => set("pensionAnnual", n)} />
          </div>
        )}
      </div>

      <details className="rounded-2xl bg-receipt p-4" open={moreFound || undefined}>
        <summary className="cursor-pointer font-semibold">{t("More reliefs (NHF, NHIS, life insurance, home loan)")}</summary>
        <div className="mt-4 space-y-4">
          <MoneyField label={t("National Housing Fund (NHF)")} suffix={t("per year")} value={details.nhfAnnual} onChange={(n) => set("nhfAnnual", n)} />
          <MoneyField label={t("Health insurance (NHIS)")} suffix={t("per year")} value={details.nhisAnnual} onChange={(n) => set("nhisAnnual", n)} />
          <MoneyField
            label={t("Life insurance or annuity premiums")}
            suffix={t("per year")}
            value={details.lifeInsuranceAnnual}
            onChange={(n) => set("lifeInsuranceAnnual", n)}
          />
          <MoneyField
            label={t("Interest on a loan for the home you live in")}
            suffix={t("per year")}
            value={details.mortgageInterestAnnual}
            onChange={(n) => set("mortgageInterestAnnual", n)}
          />
          {details.annualRent > 0 && details.mortgageInterestAnnual > 0 && (
            <p role="note" className="flex gap-2 rounded-xl bg-amber-soft p-3 text-sm text-amber">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                {t(
                  "You entered both rent and home-loan interest. Under the Nigeria Tax Act 2025, rent relief is for tenants only — keep the one that applies to where you live.",
                )}
              </span>
            </p>
          )}
        </div>
      </details>

      {period && (
        <div className="flex gap-3 rounded-2xl border-2 border-ink/10 bg-receipt p-4 text-sm">
          <Info className="mt-0.5 size-5 shrink-0 text-naira" aria-hidden />
          <div>
            <p>
              {t("Your statement covers")}{" "}
              <b>
                {shortDate(period.from, true)} – {shortDate(period.to, true)}
              </b>{" "}
              ({months === 1 ? t("1 month") : t("{n} months", { n: months })}).
            </p>
            {months < 12 && (
              <label className="mt-2 flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={details.projectToFullYear}
                  onChange={(e) => set("projectToFullYear", e.target.checked)}
                  className="size-5 cursor-pointer accent-naira"
                />
                {t("Project it to a full year (× 12 / {months})", { months })}
              </label>
            )}
          </div>
        </div>
      )}

      <div className="sticky bottom-0 z-10 -mx-4 bg-linear-to-t from-paper from-70% to-transparent px-4 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6">
        <Button className="w-full" onClick={onNext}>
          {t("Print my tax receipt")} <ArrowRight className="size-5" aria-hidden />
        </Button>
      </div>
    </div>
  );
}
