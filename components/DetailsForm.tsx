"use client";

import { ArrowRight, BriefcaseBusiness, Info, ScanSearch, TriangleAlert } from "lucide-react";
import { useId, useState, type CSSProperties } from "react";
import { shortDate } from "@/lib/dates";
import { naira, parseTypedAmount, readTypedAmount } from "@/lib/money";
import { foundValue, RELIEF_FIELD_LABEL, type FoundGroup, type ReliefField } from "@/lib/reliefs";
import { STATES } from "@/lib/states";
import { computeTax, rentForOneYear, rentRelief, rentYearsOf } from "@/lib/tax";
import type { Details, StatementPeriod } from "@/lib/types";
import { useT, type T } from "./i18n";
import { AnimatedNumber } from "./motion";
import { Button, TopBar } from "./ui";

const FIELD_HINT: Record<ReliefField, string> = {
  annualRent: "Rent for the home you live in. Keep the receipt or tenancy agreement.",
  pensionAnnual: "Contributions to your RSA or micro pension.",
  nhfAnnual: "National Housing Fund contributions.",
  nhisAnnual: "Only contributions under the national health insurance scheme count.",
  lifeInsuranceAnnual: "Premiums on a life insurance or annuity policy.",
  businessExpensesAnnual: "Only if it was wholly and exclusively for your work or business. Untick anything personal.",
};

const NO_RELIEFS = { annualRent: 0, pensionAnnual: 0, nhfAnnual: 0, nhisAnnual: 0, lifeInsuranceAnnual: 0, mortgageInterestAnnual: 0, businessExpensesAnnual: 0 };

function FoundReliefs({ found, off, onToggle, t, rentYears }: { found: FoundGroup[]; off: string[]; onToggle: (key: string, on: boolean) => void; t: T; rentYears?: number }) {
  const fields = [...new Set(found.map((g) => g.field))];
  const value = foundValue(found, (k) => !off.includes(k), rentYears);
  const order = new Map(found.map((g, i) => [g.key, i]));
  return (
    <section
      aria-labelledby="found"
      className="enter rounded-2xl border-2 border-ink bg-receipt p-4 shadow-[0_4px_0_0_var(--color-ink)]"
      style={{ "--base": "80ms" } as CSSProperties}
    >
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-naira-soft text-naira-2">
          <ScanSearch className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 id="found" className="font-display text-lg leading-tight font-bold">
            {t("Found in your money out")}
          </h2>
          <p className="text-sm text-ink-2">{t("We read what left your account and filled in these reliefs. Untick anything that isn't right.")}</p>
          {/* What comes off taxable income (rent at 20%), not the money paid out. */}
          <p className="mt-1.5 font-mono text-sm">
            <span className="marker font-bold">
              <AnimatedNumber value={value.relief} format={naira} duration={320} />
            </span>{" "}
            <span className="text-ink-3">{t("off your taxable income")}</span>
          </p>
          <p className="text-xs text-ink-3">{t("from {amount} you paid out", { amount: naira(value.paid) })}</p>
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
                    <li key={g.key} className="enter" style={{ "--i": order.get(g.key) ?? 0, "--base": "260ms", "--step": "70ms" } as CSSProperties}>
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
                          {g.likely && (
                            <span className="mb-0.5 inline-block rounded-full bg-amber-soft px-2 py-0.5 font-mono text-xs font-semibold uppercase text-amber">
                              {t("Looks like rent — is it?")}
                            </span>
                          )}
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
  filled = false,
}: {
  label: string;
  hint?: string;
  value: number;
  onChange: (n: number) => void;
  suffix?: string;
  /** The app filled this in (from the statement): flash it like a highlighter when it shows. */
  filled?: boolean;
}) {
  const id = useId();
  const { t } = useT();
  const [text, setText] = useState(value ? value.toLocaleString("en-NG") : "");
  // Text we can't read keeps the last good figure and says so, instead of quietly becoming ₦0.
  const [bad, setBad] = useState(false);
  const [flash, setFlash] = useState(filled && value > 0 ? 1 : 0);
  // Follow changes made elsewhere (a found relief ticked on or off) without fighting the typing.
  const [shown, setShown] = useState(value);
  if (value !== shown) {
    setShown(value);
    if (parseTypedAmount(text) !== value) {
      setText(value ? value.toLocaleString("en-NG") : "");
      setFlash(flash + 1);
    }
  }
  return (
    <div>
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      <div className={`relative mt-1.5 flex items-center rounded-xl border-2 bg-receipt focus-within:border-naira ${bad ? "border-stamp" : "border-ink/50"}`}>
        {flash > 0 && <span key={flash} className="fill-flash pointer-events-none absolute inset-0 rounded-[10px]" aria-hidden />}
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
            const n = readTypedAmount(e.target.value);
            setBad(n == null);
            if (n != null) onChange(n);
          }}
          onBlur={() => {
            setText(value ? value.toLocaleString("en-NG") : "");
            setBad(false);
          }}
          aria-invalid={bad || undefined}
          aria-describedby={[bad ? `${id}-err` : "", hint ? `${id}-hint` : ""].filter(Boolean).join(" ") || undefined}
          className="min-h-12 w-full bg-transparent px-2 font-mono text-lg focus:outline-none"
        />
        <span className="pr-4 text-sm whitespace-nowrap text-ink-3">{suffix}</span>
      </div>
      {bad && (
        <p id={`${id}-err`} role="alert" className="mt-1.5 text-sm font-semibold text-stamp">
          {t("Type a number, like 650,000 or 650k. We kept {amount}.", { amount: naira(value) })}
        </p>
      )}
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-ink-3">
          {hint}
        </p>
      )}
    </div>
  );
}

type Salary = { count: number; total: number; estimate: number; foreign?: boolean };

/** Salary usually lands after the employer took PAYE. Ask, and credit what was taken. */
function PayeQuestion({ salary, details, onChange, t }: { salary: Salary; details: Details; onChange: (d: Details) => void; t: T }) {
  const answer = details.payeAnswer ?? null;
  const grossId = useId();
  const [gross, setGross] = useState("");
  // Switching answers never throws away a figure the user typed.
  const pick = (a: "yes" | "no" | "unsure") =>
    onChange({
      ...details,
      payeAnswer: a,
      ...(a === "yes" && !details.payeAnnual ? { payeAnnual: salary.estimate, payeEstimated: true } : {}),
    });
  // PAYE on a monthly gross from the payslip, before any reliefs the employer applied.
  const fromGross = (monthly: number) => computeTax({ ...NO_RELIEFS, grossIncome: monthly * 12 }).totalTax;
  return (
    <section aria-labelledby="paye" className="enter rounded-2xl border-2 border-ink bg-receipt p-4 shadow-[0_4px_0_0_var(--color-ink)]">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-amber-soft text-amber">
          <BriefcaseBusiness className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 id="paye" className="font-display text-lg leading-tight font-bold">
            {t("Did your employer already take tax (PAYE) from this salary?")}
          </h2>
          <p className="text-sm text-ink-2">
            {salary.count === 1
              ? t("We found 1 salary payment ({amount}).", { amount: naira(salary.total) })
              : t("We found {n} salary payments ({amount}).", { n: salary.count, amount: naira(salary.total) })}{" "}
            {t("Tax your employer already paid for you is taken off what you still owe.")}
          </p>
          {salary.foreign && (
            <p className="mt-1.5 rounded-lg bg-amber-soft px-2.5 py-1.5 text-sm text-amber">
              {t("Paid from abroad through Grey, Payoneer, Deel or Wise? A foreign employer doesn't take Nigerian PAYE, so the answer is usually No.")}
            </p>
          )}
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2" role="group" aria-label={t("Did your employer already take tax (PAYE) from this salary?")}>
        {(
          [
            ["yes", t("Yes")],
            ["no", t("No")],
            ["unsure", t("Not sure")],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={answer === key}
            onClick={() => pick(key)}
            className={`min-h-11 cursor-pointer rounded-xl border-2 px-2 text-sm font-semibold transition-colors ${
              answer === key ? "border-ink bg-ink text-receipt" : "border-ink/50 hover:border-ink"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {answer === "yes" ? (
        <div className="mt-4 space-y-3">
          <MoneyField
            filled={details.payeEstimated !== false}
            label={t("PAYE taken in 2026")}
            suffix={t("per year")}
            value={details.payeAnnual ?? 0}
            onChange={(n) => onChange({ ...details, payeAnnual: n, payeEstimated: false })}
            hint={
              details.payeEstimated === false
                ? t("Your figure from your payslips.")
                : t("Our estimate from the salary that landed: {amount}. Use the total on your payslips if you have them.", { amount: naira(salary.estimate) })
            }
          />
          <div className="rounded-xl bg-paper/70 p-3">
            <label htmlFor={grossId} className="text-sm font-semibold">
              {t("Know your gross monthly pay? (the top line of your payslip)")}
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                id={grossId}
                inputMode="decimal"
                autoComplete="off"
                value={gross}
                onChange={(e) => setGross(e.target.value)}
                placeholder="₦"
                className="min-h-11 min-w-0 flex-1 rounded-xl border-2 border-ink/50 bg-receipt px-3 font-mono focus:border-naira focus:outline-none"
              />
              <Button
                variant="secondary"
                className="min-h-11 px-3 text-sm"
                disabled={!parseTypedAmount(gross)}
                onClick={() => onChange({ ...details, payeAnnual: fromGross(parseTypedAmount(gross)), payeEstimated: true })}
              >
                {t("Work it out")}
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <p className={`mt-3 text-xs ${answer === "unsure" ? "rounded-xl bg-amber-soft p-3 text-sm text-amber" : "text-ink-3"}`}>
          {answer === "no"
            ? t("Nothing is taken off. Paid by a company abroad? They usually don't take Nigerian PAYE, so No is right.")
            : answer === "unsure"
              ? t("Look at a payslip: a line called PAYE or Tax means Yes. Until then we take nothing off, so the figure may be too high, not too low.")
              : t("Not answered yet: we take nothing off, to be safe.")}
        </p>
      )}
    </section>
  );
}

/** Crypto sold counts only for the gain: ask what it cost. */
function CryptoCost({ crypto, details, onChange, t }: { crypto: { count: number; total: number }; details: Details; onChange: (d: Details) => void; t: T }) {
  return (
    <section aria-labelledby="crypto" className="enter rounded-2xl border-2 border-ink bg-receipt p-4 shadow-[0_4px_0_0_var(--color-ink)]">
      <h2 id="crypto" className="font-display text-lg leading-tight font-bold">
        {t("Crypto you sold: only the gain is income")}
      </h2>
      <p className="mt-1 text-sm text-ink-2">
        {t("You marked {amount} of crypto sales as income. Add what you paid for that crypto, so only the gain is taxed.", { amount: naira(crypto.total) })}
      </p>
      <div className="mt-3">
        <MoneyField
          label={t("What you paid for the crypto you sold")}
          suffix={t("in total")}
          value={details.cryptoCostAnnual ?? 0}
          onChange={(n) => onChange({ ...details, cryptoCostAnnual: n })}
          hint={t("From your exchange history (Binance, Bybit, Roqqu…). Keep it as proof.")}
        />
      </div>
    </section>
  );
}

export default function DetailsForm({
  details,
  period,
  found,
  foundOff,
  salary,
  crypto,
  onToggleFound,
  onChange,
  onBack,
  onNext,
}: {
  details: Details;
  period: StatementPeriod | null;
  found: FoundGroup[];
  foundOff: string[];
  salary: Salary;
  crypto: { count: number; total: number };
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
  const moreFound =
    found.some((g) => ["nhfAnnual", "nhisAnnual", "lifeInsuranceAnnual"].includes(g.field)) || (details.whtAnnual ?? 0) > 0;
  const stateId = useId();
  const foundFields = new Set(found.filter((g) => !foundOff.includes(g.key)).map((g) => g.field));

  return (
    <div className="animate-page space-y-6">
      <TopBar onBack={onBack} step={3} title={t("Rent & reliefs")} />

      {salary.count > 0 && <PayeQuestion salary={salary} details={details} onChange={onChange} t={t} />}

      {crypto.count > 0 && <CryptoCost crypto={crypto} details={details} onChange={onChange} t={t} />}

      {found.length > 0 && <FoundReliefs found={found} off={foundOff} onToggle={onToggleFound} t={t} rentYears={details.rentYears} />}

      <div>
        <label htmlFor={stateId} className="font-semibold">
          {t("Where do you live?")}
        </label>
        <p className="text-sm text-ink-3">{t("You file with the revenue service of your state.")}</p>
        <select
          id={stateId}
          value={details.state}
          onChange={(e) => onChange({ ...details, state: e.target.value as Details["state"], stateConfirmed: true })}
          className="mt-2 min-h-12 w-full cursor-pointer rounded-xl border-2 border-ink/50 bg-receipt px-3 font-semibold focus:border-naira focus:outline-none"
        >
          {STATES.map((s) => (
            <option key={s.code} value={s.code}>
              {s.name}
            </option>
          ))}
        </select>
        {details.stateConfirmed === false && (
          <p className="mt-1.5 rounded-lg bg-amber-soft px-2.5 py-1.5 text-sm text-amber">
            {t("We guessed {state}. Pick the state you live in: the checklist and filing portal follow it.", { state: STATES.find((x) => x.code === details.state)?.name ?? details.state })}
          </p>
        )}
      </div>

      <MoneyField
        filled={foundFields.has("annualRent")}
        label={t("Rent you pay")}
        value={details.annualRent}
        onChange={(n) => set("annualRent", n)}
        suffix={rentYearsOf(details.rentYears) > 1 ? t("for {n} years", { n: rentYearsOf(details.rentYears) }) : t("per year")}
        hint={`${t("Tenants only (homeowners don't qualify). Rent relief is 20% of rent paid, up to ₦500,000")}${details.annualRent ? ` → ${naira(rentRelief(rentForOneYear(details.annualRent, details.rentYears)))}` : ""}. ${t("Keep your receipt or tenancy agreement.")}`}
      />
      {details.annualRent > 0 && (
        // Landlords in Nigeria often take one or two years upfront: the relief is on one year's rent.
        <div className="-mt-2 flex flex-wrap items-center gap-2 text-sm" role="group" aria-label={t("How many years does this rent cover?")}>
          <span className="w-full text-ink-2 sm:w-auto">{t("This rent covers")}</span>
          {[1, 2, 3].map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={rentYearsOf(details.rentYears) === n}
              onClick={() => onChange({ ...details, rentYears: n })}
              className={`min-h-10 cursor-pointer rounded-lg border-2 px-3 font-semibold transition-colors ${
                rentYearsOf(details.rentYears) === n ? "border-naira bg-naira text-white" : "border-ink/50 bg-receipt text-ink-2 hover:border-naira"
              }`}
            >
              {n === 1 ? t("1 year") : t("{n} years", { n })}
            </button>
          ))}
          {rentYearsOf(details.rentYears) > 1 && (
            <span className="w-full text-xs text-ink-3">
              {t("Relief is on one year's rent: {total} ÷ {n} = {year}.", {
                total: naira(details.annualRent),
                n: rentYearsOf(details.rentYears),
                year: naira(rentForOneYear(details.annualRent, details.rentYears)),
              })}
            </span>
          )}
        </div>
      )}

      <MoneyField
        filled={foundFields.has("businessExpensesAnnual")}
        label={t("Business and work costs (optional)")}
        value={details.businessExpensesAnnual}
        onChange={(n) => set("businessExpensesAnnual", n)}
        suffix={t("per year")}
        hint={t(
          "For freelance or business income, not a salary. Only costs wholly and exclusively for the work: stock you resold, software, internet, coworking. A laptop or phone is an asset, not a yearly cost.",
        )}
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
            <MoneyField filled={foundFields.has("pensionAnnual")} label={t("Pension contributions")} suffix={t("per year")} value={details.pensionAnnual} onChange={(n) => set("pensionAnnual", n)} />
          </div>
        )}
      </div>

      <details className="rounded-2xl bg-receipt p-4" open={moreFound || undefined}>
        <summary className="cursor-pointer font-semibold">{t("More reliefs and tax already paid (NHF, NHIS, insurance, home loan, WHT)")}</summary>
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
          <MoneyField
            label={t("Withholding tax clients took from your fees (WHT)")}
            suffix={t("per year")}
            value={details.whtAnnual ?? 0}
            onChange={(n) => set("whtAnnual", n)}
            hint={t("From the WHT credit notes your clients gave you. It is added back to your income and taken off what you still owe.")}
          />
          {salary.count === 0 && (
            <MoneyField
              label={t("Tax your employer already took from your salary (PAYE)")}
              suffix={t("per year")}
              value={details.payeAnnual ?? 0}
              onChange={(n) => onChange({ ...details, payeAnswer: n > 0 ? "yes" : null, payeAnnual: n, payeEstimated: false })}
              hint={t("From your payslips. It is added back to your income and taken off what you still owe.")}
            />
          )}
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
            {months < 3 && (
              <p className="mt-2 text-xs text-ink-3">{t("With under 3 months, a full-year figure is a rough guess, so it starts off.")}</p>
            )}
          </div>
        </div>
      )}

      <div className="sticky bottom-0 z-10 -mx-4 bg-linear-to-t from-paper from-70% to-transparent px-4 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:bg-none lg:px-0 lg:pt-2 lg:pb-0">
        <Button className="w-full" onClick={onNext}>
          {t("Print my tax receipt")} <ArrowRight className="size-5" aria-hidden />
        </Button>
      </div>
    </div>
  );
}
