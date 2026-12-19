# WetinIOwe

[![CI](https://github.com/bagusardin25/wetiniowe/actions/workflows/ci.yml/badge.svg)](https://github.com/bagusardin25/wetiniowe/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-0e6b3f.svg)](LICENSE)
[![Live demo](https://img.shields.io/badge/live-wetiniowe.vercel.app-16130f.svg)](https://wetiniowe.vercel.app)

**Your inflow no be your income.** Upload a Nigerian bank statement and see which money the Nigeria Tax Act 2025 actually counts as income, what you owe for 2026, and how to file by 31 March 2027.

[Live demo](https://wetiniowe.vercel.app) · [**For judges: the 2-minute tour**](https://wetiniowe.vercel.app/judges) · [**Demo video (1:34) on X**](https://x.com/ArdinPrayoga/status/2134328847491592356) · [Privacy](https://wetiniowe.vercel.app/privacy) · Built for [Zura Hack: Beta Edition](https://www.zura.com.ng/hackathon/beta-edition) — Fintech and payments track

<p align="center">
  <img src="docs/screenshots/desktop-home.png" alt="WetinIOwe landing page: 'Your inflow no be your income.' with a stamped example statement and three sample people to try" width="100%">
</p>

## The problem

Since the new tax law took effect on 1 January 2026, many Nigerians believe every bank transfer will be taxed, and some now write "gift" on every transfer ([ICIR](https://www.icirnigeria.org/nigerians-are-writing-gift-on-bank-transfers-to-evade-tax-why-it-wont-work/)). Freelancers, creators, traders and remote workers often have no employer running PAYE for them, and they must file their first return under the new law by 31 March 2027. Most of them can't tell which of their inflows count as income.

## Verify in 2 minutes

1. Open https://wetiniowe.vercel.app/?demo=tolu (or tap a **sample statement** on the home page; no signup). The [judges' tour](https://wetiniowe.vercel.app/judges) has the same route with timings.
2. Watch the sorting machine stamp each inflow Income / Not income / Ask me, then tap any line to change it, or switch to **By sender** to change a whole group.
3. On **Rent & reliefs**, see rent and work costs already found in the money that went out. Untick anything that isn't right.
4. Read the tax receipt: inflow vs income, 2026 tax, **Old law (PITA) vs 2026 law (NTA 2025)** comparison, what to set aside each month until 31 March, when your tax-free ₦800k ran out, what the "every transfer is taxed" myth would have cost, and a printable **Self-Assessment Computation Sheet**.
5. For two accounts at once, go to **Use my own statement → Two accounts, one person**. This loads Tolu's GTBank-style PDF and Kuda-style CSV, and the transfers between them are matched.
6. Try to break it: type any narration into **Try to fool the sorter** on the home page. It is stamped live by the same rules, shows exactly what the AI would see after names and numbers are removed, and can ask the AI about an unclear line.
7. To run it locally: `npm install && npm run verify` (lint, typecheck, 913 unit tests, production build).

## Screenshots

Taken on 19 Dec 2026 from the production build of this version, using the fictional sample statements.

**On a phone** (most people will open it from a link on X or WhatsApp)

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/screenshots/mobile-home.png" alt="Phone: landing page with the deadline countdown, the headline and sample statements" width="250"><br><sub><b>Start</b>: 102 days to file, try a sample in one tap</sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/mobile-sorting-machine.png" alt="Phone: the sorting machine stamping real narrations as income or not income, with live counts" width="250"><br><sub><b>Sorting machine</b>: real lines stamped, with the real counts</sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/mobile-sort.png" alt="Phone: sorted list with came in ₦15.4m, counts as income ₦11.2m and an Ask me line" width="250"><br><sub><b>Sort</b>: ₦15.4m came in, ₦11.2m counts; tap to change any stamp</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/mobile-reliefs.png" alt="Phone: reliefs found in money out — rent and work subscriptions, ₦490,000 off taxable income" width="250"><br><sub><b>Reliefs found</b> in money out: ₦490k off taxable income</sub></td>
    <td align="center"><img src="docs/screenshots/mobile-receipt.png" alt="Phone: the answer first (₦1,713,840 estimated tax for 2026, file by 31 March 2027), then the thermal-style receipt" width="250"><br><sub><b>Tax receipt</b>: the estimate first, then costs, reliefs, bands</sub></td>
    <td align="center"><img src="docs/screenshots/mobile-working.png" alt="Phone: The working — a waterfall from ₦15.4m in to ₦10.7m taxable, the 2026 bands drawn as blocks, each band as amount × rate = tax, and every deduction with the statement lines it came from" width="250"><br><sub><b>The working</b>: money in → taxable income, each band × rate, each deduction and its source</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/mobile-timeline.png" alt="Phone: chart of income through the year showing the tax-free ₦800k ran out on 4 Feb, and a what-if slider" width="250"><br><sub><b>Your year</b>: when the tax-free ₦800k ran out, plus what-if</sub></td>
    <td align="center"><img src="docs/screenshots/mobile-sort-pidgin.png" alt="Phone: the sort screen in Nigerian Pidgin — 'Sort wetin enter', 'Na income', 'No be income'" width="250"><br><sub><b>Pidgin</b>: one tap, every screen. "Sort wetin enter", "Na income", "No be income"</sub></td>
    <td align="center"><img src="docs/screenshots/mobile-try.png" alt="Phone: 'Try to fool the sorter' with UPKEEP FROM MY CLIENT stamped Ask me, the reason, and exactly what the AI would see" width="250"><br><sub><b>Try to fool the sorter</b>: any narration, stamped live, with what the AI would see</sub></td>
  </tr>
</table>

**On a laptop**

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/desktop-sort.png" alt="Desktop: GTBank and Kuda statements sorted together, 2 transfers between own accounts matched" width="100%"><br><sub><b>Two accounts</b>: GTBank + Kuda, transfers between them matched and not counted twice</sub></td>
    <td width="50%"><img src="docs/screenshots/desktop-receipt.png" alt="Desktop: the answer card above the receipt, with the filing sheet, share and reminder buttons and the 31 March checklist with the Kwara revenue service portal beside it" width="100%"><br><sub><b>Receipt</b>: the answer, the filing sheet, and the 31 March checklist with the state portal</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/desktop-judges.png" alt="Desktop: the judges' tour page — WetinIOwe in two minutes, with timed steps that open the app at each screen" width="100%"><br><sub><b>For judges</b>: <a href="https://wetiniowe.vercel.app/judges">/judges</a>, the two-minute route with a link to each screen</sub></td>
    <td width="50%"></td>
  </tr>
</table>

## What it does

**Reads your statement**
- Reads PDF (including password-protected and USD/GBP/EUR statements), Excel `.xlsx`, HTML `.xls`, CSV, and pasted SMS or app alerts, however they are separated.
- Statements or mixed-currency alerts in USD, GBP or EUR are detected per currency and converted at the official CBN rate you enter (leaving Naira lines untouched).
- Statement periods are read from PDF/CSV headers (`Period: ...`) and combined credit/debit dates so full-year accounts with late inflows are not over-projected.
- Each amount keeps its own currency (a `$1,200` line in a naira file is asked about, never read as ₦1,200), month-first files (`01/15/2026`) are recognised, impossible dates (`31/02`) are refused, and every line it couldn't read is named in a message instead of being dropped silently.
- Credits sent from the account holder's own name (printed above the statement's table) are recognised as your own money moving.
- Large statements stay quick: the list shows 60 lines at a time, and unclear lines go to the AI once per sender, batch by batch, keeping every answer already received.
- Several accounts at once: a credit that matches a debit from another of your accounts is stamped "your own money moved", so the same naira is never counted twice. Lines that overlapping statements share are also counted only once.

**Sorts what came in**
- Rules handle the obvious lines: platform payouts, salary, POS takings, family support, transfers between your own accounts, refunds, loans and ajo payouts.
- Crypto sales go to *Ask me*, because only the gain is income.
- "Gift" or "support" from someone the rules can't place goes to *Ask me*: a gift from family isn't income, a "gift" from a client is.
- Unclear lines get an AI suggestion (marked **AI** on the line, with an *AI picks* filter), and every label can be changed with one tap.
- Sender choices you mark on your own uploaded files or pasted alerts are remembered on your device so repeat uploads sort automatically (with one-tap *Forget saved rules*).

**Finds reliefs and costs in your money out**
- Rent (tenants only, 20% up to ₦500,000), pension, NHF, NHIS and life insurance — synced automatically with the full-year projection toggle.
- Business costs such as software, internet, coworking, and stock bought from suppliers.
- Each one can be unticked.

**Counts tax already paid**
- PAYE your employer took (Yes / No / Not sure, with a payslip helper) and withholding tax on credit notes. Both are added back to income and taken off what you owe.

**Applies the 2026 law — and compares it to the old law**
- Bands from 0% on the first ₦800,000 up to 25% (Nigeria Tax Act 2025, Fourth Schedule).
- Side-by-side **Old law (PITA / Finance Act 2020 CRA) vs 2026 law (NTA 2025)** comparison on the receipt showing the exact naira saved (or added), including the old law's 1% minimum tax.
- Salary-only income at or under the ₦70,000-a-month minimum wage is exempt.
- All 36 states and the FCT, with official e-filing portal links for 12 State IRS offices (each one opened on 17 Dec 2026).

**Lets you take the result away**
- A formal A4 printable **Self-Assessment Computation Sheet** (Print / Save as PDF), built around what the Nigeria Tax Administration Act 2025 says a return must contain (s. 13(2)): income from every source, reliefs and the tax computation, and a statement of income and business costs for you to sign. It also states the late-filing penalty from the Act's text (s. 101: ₦100,000, then ₦50,000 a month).
- **Hear it**: the receipt reads your result aloud, in English or Pidgin, with the phone's own voice.
- A live-preview shareable card PNG (with optional amount hiding), a WhatsApp message, a calendar reminder for 31 March 2027, a "tax pack" CSV with every line and its reason, and figures ready to copy into your State IRS form.

**Easy to use**
- Full English and Nigerian Pidgin toggle across every screen, including `/privacy`, upload errors and the AI's own explanations (605 tested UI strings). The computation sheet stays in formal English for the tax office.
- On a phone the receipt starts with the answer (tax for 2026, file by 31 March, what to do); the timeline, what-if and old-vs-new law fold into "More about your year".
- Every receipt says who sorted the lines: the rules, the AI or you.
- The receipt says "estimated" where the figure is, and a short glossary explains every tax word on the page (relief, band, PAYE, WHT, RSA, NHF, CRA…).
- **The working, under every receipt:** a waterfall from money in to taxable income, the 2026 bands drawn as blocks (width = income in the band, height = its rate, so each block's area is the tax), each band as "₦X × rate = tax", PAYE and WHT credits, and every deduction with the statement lines it came from and its section of the Act.
- Rent paid one, two or three years upfront: relief is on one year's share.
- Installable: "Add to Home screen" gives it its own icon (no service worker, so nobody is ever shown an old version).
- Your sorting survives a refresh, and is kept on the device only if you ask.
- Respects reduced-motion settings.

## How it works

- **Your statement stays in your browser.** Parsing and the tax engine run in your browser. Your statement is not uploaded or stored ([privacy page](https://wetiniowe.vercel.app/privacy)).
- **Only unclear lines reach the AI, and you can switch it off.** They go to Claude Haiku 5.5 through `POST /api/classify`: the narration and the amount, nothing else. Before they leave the browser, account numbers, phone numbers, cards, emails, street addresses, bank references and people's names are replaced, for example `TRF FROM [NAME]`. The server redacts them again. Untick *Ask AI* on the upload screen and nothing leaves the browser at all. Crypto sales are never sent.
- **The browser enforces it.** A Content-Security-Policy with `connect-src 'self'` means the page can only talk to its own site, and the API answers only this site's own pages (requests without a same-origin browser header are refused). Requests are capped at 40 lines and 32 KB, and rate-limited per IP.
- **Nothing goes to tax offices.** Nothing is sent to the NRS, FIRS, any State IRS or any bank.

## What's real vs sample

| Part | Status |
|---|---|
| Tax engine (NTA 2025 + pre-2026 PITA comparison), reliefs, PAYE/WHT credits, minimum-wage exemption | real: `lib/tax.ts`, `lib/estimate.ts`, `lib/paye.ts`, `lib/reliefs.ts`, tests in `lib/*.test.ts` |
| Parsing (PDF, Excel, CSV, alerts, multi-currency & period detection) | real: `lib/pdf.ts` + `lib/pdf-table.ts` (pdf.js in the browser), `lib/parse.ts` + `lib/xlsx.ts` (zero-dependency `.xlsx`) |
| Matching accounts, overlap de-duplication, remembered sender rules | real: `lib/accounts.ts`, `lib/rules-store.ts` |
| Printable Self-Assessment Computation Sheet & State IRS portals | real: `components/ComputationSheet.tsx`, `lib/states.ts` (12 official State IRS portals, `lib/states.test.ts`) |
| Bank layouts | real: 14 statement layouts (GTBank, Access, Zenith, First Bank, UBA, OPay, Kuda, Moniepoint, PalmPay, Fidelity, FCMB, Stanbic IBTC, Wema/ALAT, Sterling) and 12 SMS/push alert wordings, in `lib/bank-formats.test.ts`. Column names follow each bank's export; the rows are invented |
| Redaction before the AI | real: `lib/redact.ts`, run in the browser and again on the server |
| AI suggestions | **live**: `app/api/classify/route.ts` + `lib/classify-ai.ts`, Claude Haiku 5.5 on Vercel. Evidence: `evidence/classify-live-production-2026-12-16.json` |
| Sample statements (Tolu, Chidi, Amaka) | **sample data**: fictional people, made up for the demo |
| Sample files in `public/samples/` | **sample data**, fictional: OPay-style, GTBank-style (locked, password `2026`) and Access-style PDFs from `npm run samples:pdf`, plus a Kuda-style CSV that pairs with the GTBank one |

## How accurate is the AI?

Expected labels were written by hand before reading any AI output (`evals/`). The model is Claude Haiku 5.5.

| Test set | Inflows | Result |
|---|---|---|
| 6 demo statements (CSV, Excel, PDF, pasted alerts), 16 Dec, 3 runs | 172 (₦60.0m) | rules 126/126; AI 46/46 in every run; **100%** end to end |
| Same, with people's names masked before the AI, 17 Dec, 2 runs | 172 | AI 46/46 in both runs; **100%** end to end |
| 3 sample PDFs in `public/samples/`, names masked, 17 Dec, 2 runs | 44 | AI 12/12 in both runs; **100%** |
| 30 new narrations (Pidgin, abbreviations, shared bills, bare names), before fixes, 16 Dec | 30 | **96.7%** (86.7% counting only first-choice labels). This found two failure types: first names that are English words ("Blessing", "Gift"), and goods ("2 bags of rice") read as support |
| 15 fresh narrations, after fixing those, 16 Dec | 15 | **93.3%** in every run. The remaining miss: a shared cost ("our group assignment printing") read as income |
| All of the above again after the 19 Dec rule changes, 2 runs | 172 + 44 + 30 + 15 | demo 172/172 (rules 136/136, AI 36/36); sample PDFs 44/44; the 30 narrations 30/30 (93.3% first-choice); the 15 fresh ones 93.3%, the same miss |

In practice:
- The AI only sees lines the rules can't decide.
- Every label can be changed.
- Unanswered lines count as income, so the estimate never under-reports.
- On the demo statements and sample PDFs, no real income was marked "not income" in any run.

Results are in `evidence/ai-accuracy-*.json`. Reproduce them with `npm run eval:demo` (needs the dev server and `ANTHROPIC_API_KEY`; costs a fraction of a cent). These are small, self-labelled sets: treat them as a sanity check, not a benchmark.

## Tested by five testers

On 16 Dec 2026 five testers worked through the app with fictional data, each in a different role:
- an employee with side freelance work
- a person with several bank accounts and crypto
- a mobile and Pidgin user
- a market trader
- an edge-case hunter

Their findings were fixed on 17 Dec (#12): dollar statements, pasted alerts with blank lines, crypto sales, overlapping statements, PAYE "not sure", name masking, traders' supplier costs, relief values, and more. Each finding has a regression test in `lib/findings.test.ts`.

On 17 Dec a second round of four testers (function, UX and accessibility, privacy and security, edge cases and performance) reported about 45 findings: a 20,000-line statement froze the tab, a `Type` column read "Online Purchase" as money in, a `$` line turned a naira file into dollars, a shop purchase could cancel an invoice paid into another account, names after a dash or colon reached the AI, and more. They were fixed on 19 Dec, each with a regression test in `lib/findings-dec17.test.ts`.

## Honest limits

- **An estimate, not tax advice.** The government has acknowledged errors in the new tax acts and is preparing a corrective finance law.
- **Foreign income.** Residents are taxed on worldwide income, converted at the official CBN rate for the period, with credit for foreign tax paid. You enter the rate; the app does not fetch it.
- **Traders.** Supplier and stock payments count as business costs, but there is no separate cost-of-goods mode yet.
- **PAYE estimate.** It grosses up the salary that landed, without the reliefs your employer may have applied. Use your payslips when you have them.
- **Not handled yet:** the late-filing penalty is stated, not added to what you owe. Rent paid for several years at once is split per year only when you say how many years it covers.
- **Rate limiting** is counted per server instance, not in a shared store.
- **Files.** PDFs longer than 250 pages are read up to page 250, with a message saying so. Scanned or photographed PDFs have no text to read; use Excel or pasted alerts for those. PDF layouts were tested on generated statements, and CSV/alert layouts on the column names and wordings of 14 banks and wallets, not on real customer files.
- **State revenue services.** Official agency names for 14 states, and e-filing portal links for the 12 whose sites opened on 17 Dec 2026 (Lagos, FCT, Kwara, Rivers, Oyo, Ogun, Kaduna, Enugu, Edo, Delta, Anambra, Akwa Ibom). Kano and Ondo keep their names without a link. For the other 23 states, the app says "the `<State>` State revenue service" rather than guess.

## Sources

- Nigeria Tax Administration Act 2025 (Gazette text): s. 13 (who must file and what a return contains) and s. 101 (failure to file returns).
- PwC Worldwide Tax Summaries, Nigeria (reviewed 29 May 2026): [Taxes on personal income](https://taxsummaries.pwc.com/nigeria/individual/taxes-on-personal-income), [Deductions](https://taxsummaries.pwc.com/nigeria/individual/deductions), [Tax administration](https://taxsummaries.pwc.com/nigeria/individual/tax-administration), [Sample calculation](https://taxsummaries.pwc.com/nigeria/individual/sample-personal-income-tax-calculation), [Overview](https://taxsummaries.pwc.com/nigeria/individual).
- allAfrica, [50 tax reliefs and exemptions](https://allafrica.com/stories/202511040069.html), including the minimum-wage exemption.
- Techpoint, [Remote tech workers and tax in Nigeria](https://techpoint.africa/guide/remote-tech-tax-nigeria/), on the official CBN rate for foreign earnings.
- ICIR, [Nigerians are writing "gift" on bank transfers to evade tax](https://www.icirnigeria.org/nigerians-are-writing-gift-on-bank-transfers-to-evade-tax-why-it-wont-work/).

## Run locally

```bash
cp .env.example .env.local   # optional: ANTHROPIC_API_KEY + NEXT_PUBLIC_USE_MOCK=false for real AI suggestions
npm install
npm run dev            # http://localhost:3000
npm run verify         # lint + typecheck + tests + build
```

This needs Node.js 20.9 or newer (`.nvmrc` pins 22). CI runs the same `verify` steps on every push and pull request.

## Project structure

```text
app/              page, /judges tour, privacy page, /api/classify, icon and link-preview image
components/       screens (home, add statement, sorting machine, sort, reliefs, receipt), motion, Pidgin switch
lib/              tax engine, parsers, rules, account matching, reliefs, redaction, exports (+ *.test.ts)
evals/            AI accuracy evals with hand-written expected labels
evidence/         recorded eval and live API results
docs/screenshots/ README screenshots of the live app
public/samples/   fictional sample statements
scripts/          sample PDF generator, pdf.js worker copy
```

## Credits

Built with Next.js, React, Tailwind CSS, pdf.js (`pdfjs-dist`), the Anthropic SDK (Claude Haiku 5.5), Zod, Lucide, html-to-image and Vitest; sample PDFs are made with PDFKit.

Built with help from Claude Code (Anthropic) and Google Antigravity. All code was written during the hackathon (from 16 Dec 2026).

## What's next

- Official e-filing portal links for the remaining 25 states.
- CBN rates fetched automatically for dollar statements.
- A trader mode with turnover and cost of goods.
- A monthly mode with set-aside reminders.
- Yorùbá, Hausa and Igbo translations.

## License

[MIT](LICENSE)
