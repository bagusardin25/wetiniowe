# WetinIOwe

[![CI](https://github.com/bagusardin25/wetiniowe/actions/workflows/ci.yml/badge.svg)](https://github.com/bagusardin25/wetiniowe/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-0e6b3f.svg)](LICENSE)
[![Live demo](https://img.shields.io/badge/live-wetiniowe.vercel.app-16130f.svg)](https://wetiniowe.vercel.app)
[![Tests](https://img.shields.io/badge/tests-914%20passing-0e6b3f.svg)](#run-locally)

> **Your inflow no be your income.** Tolu, a fictional designer in Ilorin, saw ₦15.4m come in during 2026 and feared tax on every naira: ₦2,565,090. Only ₦11.2m is income, so the bill is **₦1,713,840**, which is **₦851,250 less** than the myth.
> - **Problem:** Since Nigeria's Tax Act 2025 took effect on 1 Jan 2026, freelancers and traders fear every bank transfer will be taxed — and their first return is due **31 March 2027**.
> - **Solution:** Reads Nigerian bank statements in your browser (PDF, Excel, CSV or pasted alerts), stamps every inflow **Income / Not income / Ask me**, finds rent & work reliefs in money out, and prints a 2026 tax receipt + A4 filing sheet.
> - **Real AI, names removed first:** Deterministic rules handle obvious lines; **Claude Haiku 5.5** classifies unclear lines after names, account numbers, phones and addresses are redacted in the browser (and again on the server).
> - **Verified Proof:** **914 automated tests** (`npm run verify`), 14 Nigerian bank layouts, 12 verified State IRS portals, live AI evals in `evidence/`, English & Nigerian Pidgin.
> - **Start here:** [**Live demo (1 tap)**](https://wetiniowe.vercel.app/?demo=tolu) · [**90-second judges' tour**](https://wetiniowe.vercel.app/judges) · [**Demo video (1:34) on X**](https://x.com/ArdinPrayoga/status/2134328847491592356) · [Privacy](https://wetiniowe.vercel.app/privacy) · Built for [Zura Hack: Beta Edition](https://www.zura.com.ng/hackathon/beta-edition) (Fintech & payments)

<p align="center">
  <img src="docs/screenshots/wetiniowe-demo.gif" alt="WetinIOwe walkthrough: Nigerian bank statement sorted from ₦15.4m inflow to ₦11.2m income, automatic rent relief, and ₦1,713,840 estimated 2026 tax receipt (saving ₦851,250 vs the every-transfer myth)" width="100%">
</p>

## Verify in 90 seconds

1. **Open Tolu's statement (1 tap, no signup):** https://wetiniowe.vercel.app/?demo=tolu — or follow the timed [**Judges' tour**](https://wetiniowe.vercel.app/judges).
2. **Watch the sorting machine:** 53 inflows (₦15.4m) are stamped Income / Not income / Ask me; tap any stamp to change it, or group **By sender**.
3. **Check reliefs found in money out:** Tolu's ₦650,000 rent (20% = ₦130k relief) and work subscriptions are pre-detected and toggleable.
4. **Read the tax receipt:** **₦1,713,840** estimated 2026 tax (vs **₦2,565,090** if every transfer were taxed — **₦851,250 myth cost**), **Old law (PITA) vs 2026 law**, **"The working"** waterfall, KW-IRS portal link, and printable **A4 Computation Sheet**.
5. **Try to break it:** Type any transfer narration into **Try to fool the sorter** (on the home page or `/judges`) to see the live stamp, exact redacted text sent to Claude, and live AI verdict. Or open **Use my own statement → Two accounts, one person** (locked GTBank PDF `2026` + Kuda CSV with own-account transfer matching).

## Key screens

<p align="center">
  <img src="docs/screenshots/desktop-home.png" alt="WetinIOwe desktop home page with the naira-green backdrop, interactive stamped statement demo, and three Nigerian personas" width="100%">
</p>

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/screenshots/mobile-sort.png" alt="Phone: sorted inflows — ₦15.4m came in, ₦11.2m counts as income" width="250"><br><sub><b>Sort</b>: ₦15.4m in → ₦11.2m counts; 1-tap stamps</sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/mobile-receipt.png" alt="Phone: answer-first 2026 tax receipt showing ₦1,713,840 estimated tax" width="250"><br><sub><b>Receipt</b>: answer first, bands, 31 Mar plan</sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/mobile-working.png" alt="Phone: The working — waterfall, band area blocks, and deduction sources" width="250"><br><sub><b>The working</b>: waterfall, bands &amp; Act sections</sub></td>
  </tr>
</table>

<details>
<summary><b>More screenshots</b> (desktop receipt, two-account matching, Pidgin, Try to fool the sorter, judges' tour)</summary>
<br>
<table>
  <tr>
    <td align="center" width="33%"><img src="docs/screenshots/mobile-home.png" alt="Phone landing page" width="240"><br><sub><b>Home (375 px)</b>: 1-tap Nigerian personas</sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/mobile-sorting-machine.png" alt="Phone sorting machine" width="240"><br><sub><b>Sorting machine</b>: live stamped tape</sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/mobile-reliefs.png" alt="Phone reliefs found" width="240"><br><sub><b>Reliefs</b>: rent &amp; work costs auto-found</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/mobile-timeline.png" alt="Phone year timeline and what-if" width="240"><br><sub><b>Your year</b>: ₦800k threshold + what-if</sub></td>
    <td align="center"><img src="docs/screenshots/mobile-sort-pidgin.png" alt="Phone Pidgin UI" width="240"><br><sub><b>Pidgin</b>: full UI &amp; AI explanations</sub></td>
    <td align="center"><img src="docs/screenshots/mobile-try.png" alt="Phone Try to fool the sorter" width="240"><br><sub><b>Try to fool it</b>: live stamp + AI redaction</sub></td>
  </tr>
</table>
<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/desktop-receipt.png" alt="Desktop balanced tax receipt and checklist" width="100%"><br><sub><b>Desktop receipt</b>: receipt, The working, Old vs 2026 law, &amp; State IRS checklist</sub></td>
    <td width="50%"><img src="docs/screenshots/desktop-judges.png" alt="Desktop judges tour page" width="100%"><br><sub><b>Judges' tour</b>: 90-second route &amp; proof strip at <code>/judges</code></sub></td>
  </tr>
</table>
</details>

## Privacy & architecture

- **Browser-first:** PDF (`pdf.js`), Excel (zero-dependency `.xlsx`), CSV, alert parsing, and the NTA 2025 tax engine run 100% in the browser. Statements are never uploaded or stored ([`/privacy`](https://wetiniowe.vercel.app/privacy)).
- **Redacted AI only for unclear lines:** `POST /api/classify` sends only ambiguous narrations + amounts to **Claude Haiku 5.5**, after stripping names, account/card numbers, phones, emails and addresses (`TRF FROM [NAME]`) in the browser **and** on the server. Untick *Ask AI* and nothing leaves the browser. Crypto sales are never sent.
- **Browser-enforced:** Production CSP locks `connect-src 'self'`; `/api/classify` enforces same-origin browser headers, 40-line / 32 KB limits, and per-IP rate limiting. Nothing is ever sent to NRS, FIRS, State IRS, or any bank.

## What's real vs sample

| Part | Status |
|---|---|
| Tax engine (NTA 2025 + PITA comparison, reliefs, PAYE/WHT, min-wage exemption) | **Real** — `lib/tax.ts`, `lib/estimate.ts`, `lib/paye.ts`, `lib/reliefs.ts` |
| Statement parsing (PDF w/ password, `.xlsx`/`.xls`, CSV, SMS/app alerts, multi-currency) | **Real** — `lib/pdf.ts`, `lib/pdf-table.ts`, `lib/parse.ts`, `lib/xlsx.ts` (14 bank layouts, 12 alert formats in `lib/bank-formats.test.ts`) |
| Multi-account transfer matching, overlap deduplication, remembered sender rules | **Real** — `lib/accounts.ts`, `lib/rules-store.ts` |
| Printable A4 Computation Sheet (NTAA 2025 s. 13 & s. 101) & State IRS portals | **Real** — `components/ComputationSheet.tsx`, `lib/states.ts` (12 verified portals) |
| AI suggestions & PII redaction | **Live** — `app/api/classify/route.ts` + `lib/redact.ts` (Claude Haiku 5.5 on Vercel; proof in `evidence/classify-live-production-2026-12-16.json`) |
| Sample personas (Tolu, Chidi, Amaka) & sample files in `public/samples/` | **Fictional sample data**, clearly labelled throughout the UI |

<details>
<summary><b>Full feature breakdown</b> (sorting, reliefs, exports, Pidgin, accessibility)</summary>

- **Reads statements cleanly:** PDF (including password-locked & USD/GBP/EUR), `.xlsx`, HTML `.xls`, CSV, and pasted SMS/app alerts. Per-line currency detection (a `$1,200` line inside a naira file is flagged for CBN conversion, never read as ₦1,200), `Period:` header detection, valid date round-trip checks, owner-name self-transfer detection, and 60-row pagination for 20,000-line statements.
- **Sorts inflows with control:** Rules catch platform payouts, salary, POS takings, family upkeep, own transfers, refunds, loans, and ajo payouts; "gift"/"support" from unrecognised senders and crypto sales go to *Ask me*. Remembered sender rules auto-apply on repeat personal uploads (1-tap forget).
- **Finds reliefs & credits:** Rent (tenants only, 20% up to ₦500k, supports 1/2/3-year upfront rent), pension, NHF, NHIS, life insurance, business/work costs, PAYE (Yes/No/Not sure + payslip helper), and WHT credit notes.
- **Take-away filing kit:** Formal A4 Self-Assessment Computation Sheet (NTAA 2025 s. 13(2) & s. 101 penalty), **Hear it** read-aloud (English/Pidgin), live-preview Share Card PNG (with hide-amounts mode), WhatsApp summary, 31 March 2027 `.ics` calendar reminder, tax-pack CSV, copy-ready IRS form figures, and 606 tested English/Pidgin UI strings.

</details>

<details>
<summary><b>AI accuracy &amp; live evals</b> (172/172 demo · 44/44 sample PDFs · 30/30 &amp; 14/15 held-out)</summary>

Expected labels were written by hand before running the model (`evals/`), using **Claude Haiku 5.5** with names and numbers masked:

| Test set | Inflows | Result |
|---|---:|---|
| 6 demo statements (CSV, Excel, PDF, alerts) — 19 Dec re-run | 172 | **172/172 (100%)** (rules 136/136, AI 36/36) |
| 3 sample bank-style PDFs (`public/samples/`) — 19 Dec re-run | 44 | **44/44 (100%)** |
| 30 held-out Nigerian narrations (Pidgin, shared bills, bare names) | 30 | **30/30 (100%)** (93.3% first-choice) |
| 15 fresh held-out narrations | 15 | **14/15 (93.3%)** (1 miss: shared printing cost) |

Raw outputs are in `evidence/ai-accuracy-*.json`. Reproduce with `npm run eval:demo` (small self-labelled sanity check, not an external benchmark). Unanswered lines count as income by default so estimates never under-report.

</details>

<details>
<summary><b>Two rounds of testing — all findings fixed with regression tests</b> (<code>lib/findings*.test.ts</code>)</summary>

- **Round 1 (16 Dec, 5 tester personas):** Employee w/ side hustle, multi-account + crypto user, mobile/Pidgin user, market trader, edge-case hunter. All findings (USD statements, blank-line alerts, crypto cost basis, overlapping exports, PAYE "not sure", name masking, trader stock costs) **fixed 17 Dec** with regression tests in `lib/findings.test.ts`.
- **Round 2 (17 Dec, 4 specialist audits — function, UX/a11y, privacy/security, performance/edge cases, ~45 findings):** All fixed **19 Dec** (PR #19) with regression tests in `lib/findings-dec17.test.ts`, including: linear-time grouping & 60-row pagination so 20,000-line statements stay responsive, per-line currency tagging, strict `Type` column token matching, transfer-only own-account matching, expanded PII redaction, CSP `connect-src 'self'`, and same-origin API checks.

</details>

## Honest limits

- **An estimate, not tax advice.** The Nigerian government has acknowledged errors in the new tax acts and is preparing a corrective finance law.
- **Foreign income:** Residents are taxed on worldwide income at the official CBN rate; you enter the rate (not auto-fetched yet).
- **Traders:** Supplier/stock outflows count as business costs, without a separate inventory/COGS mode yet.
- **Statements & portals:** Parsers were tested on generated statements and the column/alert formats of 14 Nigerian banks/wallets (not live customer files). Scanned/photo PDFs require Paste alerts. Official e-filing links are verified for 12 State IRS offices; 23 states show agency guidance without guessing URLs.

## Run locally

```bash
cp .env.example .env.local   # optional: ANTHROPIC_API_KEY + NEXT_PUBLIC_USE_MOCK=false for live Claude AI
npm install
npm run dev                  # http://localhost:3000
npm run verify               # ESLint + TypeScript + 914 Vitest tests + Next.js production build
```

Requires Node.js 20.9+ (`.nvmrc` pins 22).

## Sources & credits

- **Tax law sources:** Nigeria Tax Administration Act 2025 (Gazette text, s. 13 & s. 101); [PwC Worldwide Tax Summaries — Nigeria](https://taxsummaries.pwc.com/nigeria/individual/taxes-on-personal-income) (reviewed 29 May 2026); [allAfrica](https://allafrica.com/stories/202511040069.html); [Techpoint](https://techpoint.africa/guide/remote-tech-tax-nigeria/); [ICIR](https://www.icirnigeria.org/nigerians-are-writing-gift-on-bank-transfers-to-evade-tax-why-it-wont-work/).
- **Open source & APIs (Rule 03):** Next.js 16, React 19, Tailwind CSS v4, `pdfjs-dist`, Anthropic API (`claude-haiku-5-5`), Zod, Lucide, `html-to-image`, Vitest, PDFKit (sample PDFs).
- **AI tools used:** Built with help from Claude Code (Anthropic) and Google Antigravity. Demo video voice-over via Kokoro TTS. All code written from 16 Dec 2026 in a new repository.

## What's next

- Verified e-filing portal links for all 36 states + FCT and live CBN FX rate lookup.
- Dedicated trader mode (turnover + cost of goods sold) and monthly set-aside reminders.
- Yorùbá, Hausa and Igbo language support.

## License

[MIT](LICENSE)
