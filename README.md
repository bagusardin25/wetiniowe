# WetinIOwe

[![CI](https://github.com/bagusardin25/wetiniowe/actions/workflows/ci.yml/badge.svg)](https://github.com/bagusardin25/wetiniowe/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-0e6b3f.svg)](LICENSE)
[![Live demo](https://img.shields.io/badge/live-wetiniowe.vercel.app-16130f.svg)](https://wetiniowe.vercel.app)

**Your inflow no be your income.** Upload a Nigerian bank statement and see which money the Nigeria Tax Act 2025 actually counts as income, what you owe for 2026, and how to file by 31 March 2027.

[Live demo](https://wetiniowe.vercel.app) · [Video ≤ 2:00 on X](#) (not yet) · Built for [Zura Hack: Beta Edition](https://www.zura.com.ng/hackathon/beta-edition) — Fintech and payments track

## The problem

Since the new tax law took effect on 1 January 2026, many Nigerians believe every bank transfer will be taxed, and some now write "gift" on every transfer ([ICIR](https://www.icirnigeria.org/nigerians-are-writing-gift-on-bank-transfers-to-evade-tax-why-it-wont-work/)). Freelancers and remote workers have no employer running PAYE for them, and they must file their first return under the new law by 31 March 2027. Most of them can't tell which of their inflows count as income.

## Verify in 2 minutes

1. Open https://wetiniowe.vercel.app → tap a **sample statement** (no signup).
2. Watch the inflows sort into Income / Not income / Ask me → tap one to change it, or switch to **By sender** to change a whole group.
3. See the tax receipt: inflow vs income, 2026 tax, monthly set-aside, what the "every transfer is taxed" myth would have cost, and a filing checklist.
4. Locally: `npm install && npm run verify` (lint, typecheck, 49 unit tests incl. PwC's worked example and `.xlsx` exports, production build).

## How it works

- Parsing and tax calculation run in your browser. Your statement is not uploaded or stored.
- Rules label obvious inflows (platform payouts, salary, transfers between your own accounts, reversals, family support). Only unclear narrations, with account and phone numbers removed (in the browser and again on the server), go to Claude Haiku 5.5 through `POST /api/classify` for a suggestion. Requests are capped at 40 lines and rate-limited per IP.
- The tax engine applies the 2026 bands (0% on the first ₦800,000 up to 25%) and reliefs (rent relief = lower of ₦500,000 or 20% of rent, pension, NHF, NHIS, life insurance, business expenses).

## What's real vs sample

| Part | Status |
|---|---|
| Tax engine and tests | real — `lib/tax.ts`, `lib/estimate.ts`, tests in `lib/*.test.ts` |
| Excel, CSV and alert parsing | real — `lib/parse.ts` + `lib/xlsx.ts` (zero-dependency browser `.xlsx`, HTML `.xls`, CSV with preamble/BOM, GTBank Remarks, Kuda `To / From`, signed amounts, SMS/push alerts) |
| Sample statements (3 personas) | **sample data**, made up for the demo |
| AI suggestions for unclear narrations | real route: `app/api/classify/route.ts` + `lib/classify-ai.ts` (Claude Haiku 5.5, structured output, tested validation and sanitising). The live site uses the labelled demo stand-in until `ANTHROPIC_API_KEY` and `NEXT_PUBLIC_USE_MOCK=false` are set. |

## Honest limits

- An estimate, not tax advice. The government has acknowledged errors in the new tax acts and is preparing a corrective finance law.
- Rules for foreign income depend on residency; residents are taxed on worldwide income converted at the CBN rate on the date received (including earnings still held in USD/GBP wallets), with credit for foreign tax paid.
- Rent relief (20% up to ₦500,000) applies to tenants only, with rent receipts or a tenancy agreement.
- Excel (`.xlsx`), HTML `.xls`, CSV, and pasted credit alerts are supported; PDF statements are not supported yet.

## Sources

- PwC Worldwide Tax Summaries — Nigeria: [Taxes on personal income](https://taxsummaries.pwc.com/nigeria/individual/taxes-on-personal-income), [Deductions](https://taxsummaries.pwc.com/nigeria/individual/deductions), [Tax administration](https://taxsummaries.pwc.com/nigeria/individual/tax-administration), [Sample calculation](https://taxsummaries.pwc.com/nigeria/individual/sample-personal-income-tax-calculation) (reviewed 29 May 2026).
- ICIR — [Nigerians are writing "gift" on bank transfers to evade tax](https://www.icirnigeria.org/nigerians-are-writing-gift-on-bank-transfers-to-evade-tax-why-it-wont-work/).

## Run locally

```bash
cp .env.example .env.local   # optional: ANTHROPIC_API_KEY + NEXT_PUBLIC_USE_MOCK=false for real AI suggestions
npm install
npm run dev            # http://localhost:3000
npm run verify         # lint + typecheck + tests + build
```

Requires Node.js 20.9 or newer (`.nvmrc` pins 22). CI runs the same `verify` steps on every push and pull request.

## Project structure

```text
app/          layout, page, icon and link-preview image
components/   screens: home, add statement, sort, reliefs, tax receipt
lib/          tax engine, parsers, rules, redaction, samples (+ *.test.ts)
```

## Credits

Next.js, React, Tailwind CSS, Lucide, html-to-image, Vitest. Built with help from Claude Code (Anthropic) and Google Antigravity. All code written during the hackathon (from 16 Dec 2026).

## What's next

- Ready-to-copy summaries for State IRS e-filing portals.
- WhatsApp alerts → monthly set-aside reminders.
- Pidgin, Yorùbá and Hausa explanations.

## License

[MIT](LICENSE)
