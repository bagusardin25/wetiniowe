import { ReceiptText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import NarrationTry from "@/components/NarrationTry";

export const metadata: Metadata = {
  title: "For judges · WetinIOwe",
  description: "WetinIOwe in 90 seconds: what to click, where to look for each criterion, and what is real or sample data.",
};

const REPO = "https://github.com/bagusardin25/wetiniowe";
const VIDEO = "https://x.com/ArdinPrayoga/status/2134328847491592356";

const PROOF_STATS: readonly [string, string][] = [
  ["914 tests", "npm run verify + CI"],
  ["14 banks", "NG layouts & 12 alerts"],
  ["Live Claude", "names & numbers removed"],
  ["0 uploads", "100% in-browser engine"],
];

const TOUR: { time: string; title: string; href?: string; cta?: string; body: string }[] = [
  {
    time: "0:00",
    title: "Open Tolu's statement",
    href: "/?demo=tolu",
    cta: "Open it",
    body: "A fictional Ilorin designer paid through Upwork, clients and family. Watch the sorting machine stamp 53 inflows: the rules decide most, the unclear ones go to Claude with names and numbers removed.",
  },
  {
    time: "0:20",
    title: "Sort what came in",
    href: "/?demo=tolu",
    cta: "Open the sort",
    body: "Tap an amber \"Ask me\" line and answer it. Switch to \"By sender\" to stamp a whole sender at once. The \"AI picks\" filter shows every line the AI decided, each with its reason.",
  },
  {
    time: "0:40",
    title: "Rent and reliefs, found for you",
    href: "/?demo=tolu&step=details",
    cta: "Jump to reliefs",
    body: "The ₦650,000 rent to Adewale Properties was found in the money that went out, so the 20% rent relief (₦130,000) is already filled in. Untick anything that isn't yours.",
  },
  {
    time: "1:00",
    title: "The receipt, answer first",
    href: "/?demo=tolu&step=receipt",
    cta: "Jump to the receipt",
    body: "₦1,713,840 estimated tax for 2026, due by 31 March 2027. Below it, \"The working\" shows every step from ₦15.4m in to the tax, each relief with the statement line it came from and the section of the Act. Taxing every naira that came in would have cost Tolu ₦851,250 more; the old law (PITA) ₦107,216 more.",
  },
  {
    time: "1:15",
    title: "Try to break it",
    body: "Type any narration into the box below (it is also on the home page) and watch it stamp live, with exactly what the AI would see. Or use \"Use my own statement\" with a fictional bank PDF (the GTBank one is locked: password 2026). Switch to Pidgin at the top right.",
  },
];

const CRITERIA: { name: string; points: string[] }[] = [
  {
    name: "Impact",
    points: [
      "The Nigeria Tax Act 2025 took effect on 1 January 2026; the first returns under it are due 31 March 2027.",
      "The fear it answers: \"every transfer will be taxed\". The myth card shows the cost of that fear in naira.",
      "Built for freelancers, remote workers and creators whose income lands as transfers, not payslips.",
      "Ends in action: your State IRS portal, a printable computation sheet, a 31 March calendar reminder.",
    ],
  },
  {
    name: "Execution",
    points: [
      "Real parsers in the browser: PDF (with passwords), Excel, CSV and pasted SMS alerts; 14 statement layouts and 12 alert formats under test.",
      "Real tax engine: NTA 2025 bands and reliefs, PAYE and WHT credits, crypto gains, the old law for comparison.",
      "Real AI: Claude Haiku 5.5 behind /api/classify, only for lines the rules can't decide.",
      "914 automated tests run by one command, npm run verify (lint, types, tests, production build).",
    ],
  },
  {
    name: "Design",
    points: [
      "Mobile first: built and checked at 375 px, the answer before the detail.",
      "Every screen in English and Nigerian Pidgin, with Hear it (read aloud).",
      "No signup, nothing to install, reduced motion respected, figures read correctly by screen readers.",
    ],
  },
  {
    name: "Pitch",
    points: [
      "One line: your inflow no be your income.",
      "A 1:34 demo video on X, recorded live on this site.",
      "The README walks through the problem, the solution and what's next, with screenshots.",
    ],
  },
];

const REAL: [string, string][] = [
  ["Tax engine (2026 bands, reliefs, PAYE, old-law comparison)", "Real. Sources cited on the receipt and in the README"],
  ["Reading statements and alerts", "Real, entirely in your browser"],
  ["AI suggestions for unclear lines", "Real: Claude Haiku 5.5, names and numbers removed first"],
  ["State IRS e-filing portals", "Real links, checked 17 Dec 2026"],
  ["Tolu, Chidi, Amaka and their statements", "Fictional sample data, labelled in the app"],
  ["Bank-style PDFs and the Kuda-style CSV", "Fictional, made to look like real exports"],
  ["Accounts, login, database", "None. Nothing is stored on a server"],
];

export default function JudgesPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 pt-8 pb-16 sm:px-6">
      <Link href="/" className="inline-flex items-center gap-2 font-display text-lg font-extrabold">
        <span className="relative grid size-8 place-items-center overflow-hidden rounded-lg bg-ink text-receipt">
          <ReceiptText className="size-4 -translate-y-0.5" aria-hidden />
          <span aria-hidden className="ng-flag-bar absolute inset-x-0 bottom-0 h-1" />
        </span>
        WetinIOwe
      </Link>
      <p className="mt-6 font-mono text-xs tracking-widest text-ink-3 uppercase">For judges · Zura Hack: Beta Edition</p>
      <h1 className="mt-1 font-display text-3xl leading-tight font-extrabold sm:text-4xl">WetinIOwe in 90 seconds</h1>
      <p className="mt-3 text-ink-2">
        Nigeria&apos;s new tax law started on 1 January 2026, and many people fear every transfer will now be taxed. WetinIOwe reads a bank statement
        in the browser, sorts what came in into income, not income and &quot;ask me&quot;, and prints a 2026 tax estimate with the steps to file by 31
        March 2027.
      </p>
      <p className="mt-4 rounded-2xl border-2 border-ink/10 bg-receipt px-4 py-3 text-ink-2">
        <span className="font-semibold text-ink">Tolu</span> (fictional, Ilorin) saw ₦15.4m come in during 2026 and feared tax on every naira:{" "}
        <span className="font-semibold text-ink tabular-nums">₦2,565,090</span>. Only ₦11.2m is income, so the bill is{" "}
        <span className="font-bold text-naira-2 tabular-nums">₦1,713,840</span>,{" "}
        <strong className="rounded-sm bg-marker px-1 whitespace-nowrap text-ink">₦851,250 less</strong> than the myth.
      </p>
      <div className="mt-4 flex flex-wrap gap-2.5">
        <a href={VIDEO} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center rounded-xl border-2 border-ink bg-receipt px-4 text-sm font-semibold shadow-[0_3px_0_0_var(--color-ink)] transition-transform hover:-translate-y-0.5 active:translate-y-px">
          Watch the 1:34 demo on X →
        </a>
        {/* Full page load so WetinApp reads ?demo=tolu on initial mount. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/?demo=tolu" className="inline-flex min-h-11 items-center rounded-xl bg-naira px-4 text-sm font-semibold text-white shadow-[0_3px_0_0_var(--color-naira-2)] hover:bg-naira-2">
          Try Tolu&apos;s live demo →
        </a>
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {PROOF_STATS.map(([value, label]) => (
          <div key={value} className="rounded-2xl border-2 border-ink/10 bg-receipt p-3 text-center">
            <dt className="sr-only">{label}</dt>
            <dd className="font-mono text-base font-bold text-naira-2">{value}</dd>
            <dd className="mt-0.5 text-xs text-ink-3">{label}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="tour" className="mt-8">
        <h2 id="tour" className="font-display text-xl font-bold">
          Self-guided route (90 seconds)
        </h2>
        <ol className="mt-3 space-y-3">
          {TOUR.map((s) => (
            <li key={s.time} className="flex gap-4 rounded-2xl border-2 border-ink/10 bg-receipt p-4">
              <span className="w-10 shrink-0 font-mono text-sm font-bold text-naira">{s.time}</span>
              <div className="min-w-0">
                <h3 className="font-semibold">{s.title}</h3>
                <p className="mt-1 text-sm text-ink-2">{s.body}</p>
                {s.href && (
                  // A full page load, so the app reads ?demo= as it starts.
                  <a href={s.href} className="mt-2 inline-flex min-h-10 items-center rounded-xl bg-naira px-4 text-sm font-semibold text-white">
                    {s.cta} →
                  </a>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <NarrationTry />

      <section aria-labelledby="criteria" className="mt-10">
        <h2 id="criteria" className="font-display text-xl font-bold">
          Where to look, by criterion
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {CRITERIA.map((c) => (
            <div key={c.name} className="rounded-2xl border-2 border-ink/10 bg-receipt p-4">
              <h3 className="font-semibold">{c.name}</h3>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-ink-2">
                {c.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="real" className="mt-10">
        <h2 id="real" className="font-display text-xl font-bold">
          What is real, what is sample
        </h2>
        <div className="mt-3 overflow-hidden rounded-2xl border-2 border-ink/10 bg-receipt">
          <table className="w-full text-left text-sm">
            <tbody>
              {REAL.map(([what, status]) => (
                <tr key={what} className="border-b border-dashed border-line last:border-0">
                  <th scope="row" className="p-3 align-top font-semibold">
                    {what}
                  </th>
                  <td className="p-3 align-top text-ink-2">{status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="proof" className="mt-10">
        <h2 id="proof" className="font-display text-xl font-bold">
          Check it yourself
        </h2>
        <ul className="mt-3 space-y-2 text-sm">
          <li>
            <a className="underline hover:text-naira" href={REPO} target="_blank" rel="noreferrer">
              Source code and README
            </a>{" "}
            <span className="text-ink-3">· MIT licence</span>
          </li>
          <li>
            <a className="underline hover:text-naira" href={`${REPO}/tree/main/lib`} target="_blank" rel="noreferrer">
              Tests next to the code they check (lib/*.test.ts)
            </a>
          </li>
          <li>
            <a className="underline hover:text-naira" href={`${REPO}/tree/main/evidence`} target="_blank" rel="noreferrer">
              AI accuracy runs and live API checks (evidence/)
            </a>
          </li>
          <li>
            <Link className="underline hover:text-naira" href="/privacy">
              Privacy: what happens to a statement
            </Link>
          </li>
        </ul>
      </section>

      <p className="mt-10 text-xs text-ink-3">An estimate, not tax advice. The sample people and statements are fictional.</p>
    </main>
  );
}
