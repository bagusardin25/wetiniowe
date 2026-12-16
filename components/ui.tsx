"use client";

import { ArrowLeft, Check, CircleHelp, X } from "lucide-react";
import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from "react";
import type { Category } from "@/lib/types";
import { LangToggle, useT } from "./i18n";

type Variant = "primary" | "secondary" | "ghost";

const VARIANT: Record<Variant, string> = {
  primary:
    "bg-naira text-white hover:bg-naira-2 active:translate-y-px shadow-[0_3px_0_0_var(--color-naira-2)] active:shadow-none",
  secondary: "bg-receipt text-ink border-2 border-ink hover:bg-paper-2 active:translate-y-px",
  ghost: "text-ink underline decoration-2 underline-offset-4 hover:decoration-naira",
};

export function Button({
  variant = "primary",
  className = "",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 text-base font-semibold transition-[background-color,transform,box-shadow] duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${VARIANT[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

const STEPS = ["Add", "Sort", "Reliefs", "Receipt"] as const;

export function TopBar({ onBack, step, title }: { onBack: () => void; step?: 1 | 2 | 3 | 4; title: string }) {
  const { t } = useT();
  return (
    <header className="py-4">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label={t("Go back")}
          className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border-2 border-ink bg-receipt transition-colors hover:bg-paper-2"
        >
          <ArrowLeft className="size-5" aria-hidden />
        </button>
        <div className="min-w-0 flex-1">
          {step && (
            <p className="font-mono text-xs uppercase tracking-wider text-ink-3">
              {t("Step {step} of {total}", { step, total: STEPS.length })}
            </p>
          )}
          <h1 className="font-display text-lg leading-tight font-bold text-balance sm:text-xl">{title}</h1>
        </div>
        <LangToggle compact />
      </div>
      {step && (
        <ol aria-label="Progress" className="mt-3 grid grid-cols-4 gap-1.5">
          {STEPS.map((name, i) => (
            <li key={name} aria-current={i + 1 === step ? "step" : undefined}>
              <span
                className={`block h-1.5 rounded-full transition-colors duration-300 ${i < step ? "bg-naira" : "bg-ink/10"}`}
                aria-hidden
              />
              <span
                className={`mt-1 block text-[0.7rem] font-semibold ${
                  i + 1 === step ? "text-ink" : i < step ? "text-naira" : "text-ink-3"
                }`}
              >
                {t(name)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </header>
  );
}

const STAMP: Record<Category, { label: string; className: string; Icon: typeof Check }> = {
  income: { label: "Income", className: "text-naira", Icon: Check },
  not_income: { label: "Not income", className: "text-stamp", Icon: X },
  unsure: { label: "Ask me", className: "text-amber", Icon: CircleHelp },
};

/** A rubber stamp. `animate` thunks it down when its label changes; `delay` lands it later (cascades). */
export function Stamp({ category, animate = false, delay }: { category: Category; animate?: boolean; delay?: number }) {
  const { t } = useT();
  const s = STAMP[category];
  const late = delay !== undefined && delay > 0;
  return (
    <span
      key={animate || late ? category : undefined}
      className={`stamp ${s.className} ${late ? "stamp-in" : animate ? "animate-thunk" : ""}`}
      style={late ? ({ "--delay": `${delay}ms` } as CSSProperties) : undefined}
    >
      <s.Icon className="size-3" strokeWidth={3} aria-hidden />
      {t(s.label)}
    </span>
  );
}

export function SampleTag({ children }: { children?: ReactNode }) {
  const { t } = useT();
  return (
    <span className="inline-flex shrink-0 items-center rounded-full bg-amber-soft px-2 py-0.5 font-mono whitespace-nowrap text-[0.68rem] font-semibold uppercase tracking-wide text-amber">
      {children ?? t("Sample data")}
    </span>
  );
}

export function Card({ className = "", children }: { className?: string; children: ReactNode }) {
  return <div className={`rounded-2xl border-2 border-ink/10 bg-receipt p-4 ${className}`}>{children}</div>;
}
