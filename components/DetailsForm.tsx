"use client";

import { ArrowRight, Info, TriangleAlert } from "lucide-react";
import { useId, useState } from "react";
import { shortDate } from "@/lib/dates";
import { naira, parseTypedAmount } from "@/lib/money";
import { STATES } from "@/lib/states";
import { rentRelief } from "@/lib/tax";
import type { Details, StatementPeriod } from "@/lib/types";
import { Button, TopBar } from "./ui";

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
  onChange,
  onBack,
  onNext,
}: {
  details: Details;
  period: StatementPeriod | null;
  onChange: (d: Details) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const set = <K extends keyof Details>(k: K, v: Details[K]) => onChange({ ...details, [k]: v });
  const [pensionOn, setPensionOn] = useState(details.pensionAnnual > 0);
  const months = period?.months ?? 12;

  return (
    <div className="animate-rise space-y-6">
      <TopBar onBack={onBack} step={3} title="Rent & reliefs" />

      <fieldset>
        <legend className="font-semibold">Where do you live?</legend>
        <p className="text-sm text-ink-3">You file with the revenue service of your state.</p>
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
              {s.name}
            </label>
          ))}
        </div>
      </fieldset>

      <MoneyField
        label="Rent you pay"
        value={details.annualRent}
        onChange={(n) => set("annualRent", n)}
        hint={`Tenants only (homeowners don't qualify). Rent relief is 20% of rent paid, up to ₦500,000${details.annualRent ? ` → ${naira(rentRelief(details.annualRent))}` : ""}. Keep your receipt or tenancy agreement.`}
      />

      <MoneyField
        label="Work costs (optional)"
        value={details.businessExpensesAnnual}
        onChange={(n) => set("businessExpensesAnnual", n)}
        hint="Only costs spent wholly and exclusively on earning this income: data for work, software, coworking, a work laptop."
      />

      <div className="rounded-2xl bg-receipt p-4">
        <label className="flex cursor-pointer items-center justify-between gap-3">
          <span>
            <span className="block font-semibold">I pay into a pension (RSA)</span>
            <span className="block text-sm text-ink-3">Contributions under the national pension scheme reduce your tax.</span>
          </span>
          <input
            type="checkbox"
            checked={pensionOn}
            onChange={(e) => {
              setPensionOn(e.target.checked);
              if (!e.target.checked) set("pensionAnnual", 0);
            }}
            className="size-6 shrink-0 cursor-pointer accent-naira"
          />
        </label>
        {pensionOn && (
          <div className="mt-4">
            <MoneyField label="Pension contributions" value={details.pensionAnnual} onChange={(n) => set("pensionAnnual", n)} />
          </div>
        )}
      </div>

      <details className="rounded-2xl bg-receipt p-4">
        <summary className="cursor-pointer font-semibold">More reliefs (NHF, NHIS, life insurance, home loan)</summary>
        <div className="mt-4 space-y-4">
          <MoneyField label="National Housing Fund (NHF)" value={details.nhfAnnual} onChange={(n) => set("nhfAnnual", n)} />
          <MoneyField label="Health insurance (NHIS)" value={details.nhisAnnual} onChange={(n) => set("nhisAnnual", n)} />
          <MoneyField
            label="Life insurance or annuity premiums"
            value={details.lifeInsuranceAnnual}
            onChange={(n) => set("lifeInsuranceAnnual", n)}
          />
          <MoneyField
            label="Interest on a loan for the home you live in"
            value={details.mortgageInterestAnnual}
            onChange={(n) => set("mortgageInterestAnnual", n)}
          />
          {details.annualRent > 0 && details.mortgageInterestAnnual > 0 && (
            <p role="note" className="flex gap-2 rounded-xl bg-amber-soft p-3 text-sm text-amber">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                You entered both rent and home-loan interest. Under the Nigeria Tax Act 2025, rent relief is for tenants
                only — keep the one that applies to where you live.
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
              Your statement covers{" "}
              <b>
                {shortDate(period.from, true)} – {shortDate(period.to, true)}
              </b>{" "}
              ({months} {months === 1 ? "month" : "months"}).
            </p>
            {months < 12 && (
              <label className="mt-2 flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={details.projectToFullYear}
                  onChange={(e) => set("projectToFullYear", e.target.checked)}
                  className="size-5 cursor-pointer accent-naira"
                />
                Project it to a full year (× 12 / {months})
              </label>
            )}
          </div>
        </div>
      )}

      <div className="sticky bottom-0 z-10 -mx-4 bg-linear-to-t from-paper from-70% to-transparent px-4 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6">
        <Button className="w-full" onClick={onNext}>
          Print my tax receipt <ArrowRight className="size-5" aria-hidden />
        </Button>
      </div>
    </div>
  );
}
