"use client";

import { EyeOff, LoaderCircle, Sparkles, WandSparkles } from "lucide-react";
import { useId, useState } from "react";
import { suggestLabels } from "@/lib/api";
import { classifyByRules } from "@/lib/classify";
import { redactNarration } from "@/lib/redact";
import type { Category, ClassifiedTxn } from "@/lib/types";
import { explainFor, reasonLabel } from "./explain";
import { currentLang, useT } from "./i18n";
import { Stamp } from "./ui";

const EXAMPLES = [
  "NIP/GTB/KEMI ADEYEMI/LOGO DESIGN",
  "TRF FROM MUMMY UPKEEP",
  "GIFT FROM GLOWUP AGENCY LTD",
  "TRF FROM MY KUDA TO GTB",
  "TRF FROM BLESSING OKAFOR",
  "THANKS FOR THE FLYER",
  "UPKEEP FROM MY CLIENT",
];

type AiAnswer = { category: Category; explanation: string } | "error";

/**
 * Type any bank narration and watch the same rules the app uses stamp it, live. Unclear
 * lines can go to the AI, and the box shows exactly what the AI would receive.
 */
export default function NarrationTry() {
  const { t } = useT();
  const id = useId();
  const [text, setText] = useState("");
  const [ai, setAi] = useState<{ for: string; answer: AiAnswer } | null>(null);
  const [asking, setAsking] = useState(false);

  const narration = text.trim().slice(0, 160);
  const line: ClassifiedTxn | null = narration ? classifyByRules({ id: "try", date: "2026-06-01", narration, amount: 50_000 }) : null;
  const sent = narration ? redactNarration(narration) : "";
  const answer = ai && ai.for === narration ? ai.answer : null;

  async function askAi() {
    if (!line) return;
    setAsking(true);
    try {
      const { results, failed } = await suggestLabels([line], currentLang());
      const r = results[0];
      setAi({ for: narration, answer: failed || !r ? "error" : { category: r.category, explanation: r.explanation } });
    } catch {
      setAi({ for: narration, answer: "error" });
    } finally {
      setAsking(false);
    }
  }

  return (
    <section aria-labelledby="try-line" className="mt-12 rounded-2xl border-2 border-ink bg-receipt p-4 shadow-[0_4px_0_0_var(--color-ink)] sm:p-6">
      <h2 id="try-line" className="flex items-center gap-2 font-display text-xl font-bold sm:text-2xl">
        <WandSparkles className="size-5 text-naira" aria-hidden />
        {t("Try to fool the sorter")}
      </h2>
      <p className="mt-1 text-sm text-ink-2">{t("Type any narration from a bank alert. The same rules the app uses stamp it as you type.")}</p>

      <label htmlFor={id} className="sr-only">
        {t("Bank narration")}
      </label>
      <input
        id={id}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="NIP/GTB/ADA OBI/FLYER DESIGN"
        autoComplete="off"
        spellCheck={false}
        maxLength={160}
        className="mt-3 min-h-12 w-full rounded-xl border-2 border-ink/50 bg-paper px-3 font-mono text-sm uppercase focus:border-naira focus:outline-none"
      />
      <div className="mt-2 flex flex-wrap gap-1.5" aria-label={t("Examples")}>
        {EXAMPLES.map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => setText(ex)}
            className="min-h-9 cursor-pointer rounded-full border border-ink/25 bg-paper px-2.5 font-mono text-xs text-ink-2 hover:border-ink hover:text-ink"
          >
            {ex}
          </button>
        ))}
      </div>

      <div aria-live="polite" className="mt-4 min-h-[7.5rem]">
        {line ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Stamp category={line.category} animate />
              <span className="font-mono text-xs text-ink-3 uppercase">{reasonLabel(line.reason, t)}</span>
            </div>
            <p className="text-sm text-ink-2">{explainFor(line, t)}</p>
            <p className="flex items-start gap-2 rounded-xl bg-paper-2 px-3 py-2 font-mono text-xs text-ink-2">
              <EyeOff className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              <span>
                <span className="font-sans font-semibold">{t("What the AI would see:")}</span> {sent}
              </span>
            </p>
            {line.category === "unsure" &&
              (answer && answer !== "error" ? (
                <div className="animate-rise flex flex-wrap items-start gap-2 rounded-xl border-2 border-dashed border-ink/20 p-3 text-sm">
                  <span className="inline-flex items-center gap-1 rounded-full bg-paper-2 px-2 py-0.5 font-mono text-xs font-semibold text-ink-2">
                    <Sparkles className="size-3" aria-hidden /> AI
                  </span>
                  <Stamp category={answer.category} animate />
                  <span className="basis-full text-ink-2">{answer.explanation}</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={askAi}
                  disabled={asking}
                  className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-ink px-3 text-sm font-semibold text-receipt disabled:opacity-60"
                >
                  {asking ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />}
                  {answer === "error" ? t("AI is unavailable right now. Try again") : t("Ask the AI about this line")}
                </button>
              ))}
          </div>
        ) : (
          <p className="text-sm text-ink-3">{t("Pick an example above, or type your own.")}</p>
        )}
      </div>
    </section>
  );
}
