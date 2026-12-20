"use client";

import { ReceiptText } from "lucide-react";
import Link from "next/link";
import { LangToggle, useHtmlLang, useT } from "./i18n";

const POINTS: [string, string][] = [
  [
    "Your statement stays in your browser",
    "PDF, Excel, CSV files and pasted alerts are read inside this browser tab. They are not uploaded to our server or stored by us. A PDF password is used only in the tab, to open the file.",
  ],
  [
    "What the AI sees",
    "Only the narrations the rules could not sort, with their amounts. Before they leave your device, account numbers, phone numbers, cards, emails, bank references and people's names are replaced (for example \"TRF FROM [NAME]\"). They pass through our server to Anthropic's Claude API, which suggests a label. Crypto sales are never sent. Untick \"Ask AI about lines the rules can't sort\" on the upload screen and nothing is sent at all.",
  ],
  [
    "Nothing goes to tax offices or banks",
    "WetinIOwe does not send anything to the NRS, FIRS, any State Internal Revenue Service or any bank. Filing your return is something you do yourself, with figures you have checked.",
  ],
  [
    "No account, no tracking",
    "There is no signup and no analytics or advertising tracking. Your sorting is kept in this tab so a refresh doesn't lose it, and on this device only if you tick \"Keep my sorting on this device\". Start over deletes it, and the sender choices remembered on this device. Sender choices you mark on your own uploaded files or pasted alerts are remembered on this device so repeat uploads sort faster (tap \"Forget saved rules\" anytime to clear them). Your language choice is remembered on this device.",
  ],
  [
    "Hosting",
    "The site runs on Vercel, which keeps standard request logs. Your IP address is used briefly, in memory, to limit how often the AI can be asked.",
  ],
  [
    "An estimate, not tax advice",
    "Figures follow the Nigeria Tax Act 2025 as summarised by public sources. Check them, or ask a tax professional, before you file.",
  ],
];

export default function PrivacyView() {
  useHtmlLang();
  const { t } = useT();
  return (
    <main className="mx-auto w-full max-w-[40rem] px-4 py-10 sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-ink-2 hover:text-ink">
          <span className="relative grid size-7 place-items-center overflow-hidden rounded-md bg-ink text-receipt">
            <ReceiptText className="size-3.5 -translate-y-0.5" aria-hidden />
            <span aria-hidden className="ng-flag-bar absolute inset-x-0 bottom-0 h-0.5" />
          </span>
          <span className="underline underline-offset-4">← WetinIOwe</span>
        </Link>
        <LangToggle compact />
      </div>
      <h1 className="mt-6 font-display text-4xl font-extrabold tracking-tight">{t("Privacy")}</h1>
      <p className="mt-2 text-ink-2">{t("Short and plain: what happens to your bank statement.")}</p>
      <dl className="mt-8 space-y-6">
        {POINTS.map(([title, body]) => (
          <div key={title} className="rounded-2xl border-2 border-ink/10 bg-receipt p-5">
            <dt className="font-display text-lg font-bold">{t(title)}</dt>
            <dd className="mt-1 text-ink-2">{t(body)}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-8 text-sm text-ink-3">
        {t("The code is open source:")}{" "}
        <a className="underline hover:text-ink" href="https://github.com/bagusardin25/wetiniowe" target="_blank" rel="noreferrer">
          github.com/bagusardin25/wetiniowe
        </a>
        . {t("Last updated 19 December 2026.")}
      </p>
    </main>
  );
}
