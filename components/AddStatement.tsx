"use client";

import { ClipboardPaste, FileSpreadsheet, Lock, TriangleAlert } from "lucide-react";
import { useId, useState } from "react";
import { parseAlerts, parseStatementCSV, parseStatementSpreadsheet } from "@/lib/parse";
import type { ParseResult } from "@/lib/types";
import { ExcelReadError } from "@/lib/xlsx";
import type { Source } from "./WetinApp";
import { Button, TopBar } from "./ui";

const EXAMPLE_ALERTS = `Acct: 01******89 Amt: NGN450,000.00 CR Desc: PAYONEER/UPWORK PAYOUT Date: 03-Nov-2026 Bal: NGN612,300.00

You have received ₦30,000.00 from ADEBAYO FOLAKE on 05/11/2026. Narration: upkeep

Acct: 01******89 Amt: NGN7,500.00 DR Desc: MTN DATA Date: 06-Nov-2026

Acct: 01******89 Amt: NGN120,000.00 CR Desc: TRF FROM BRIGHT IDEAS LTD PAYMENT FOR LOGO Date: 18-Nov-2026

You have received ₦60,000.00 from IBRAHIM MUSA on 21/11/2026.`;

export default function AddStatement({
  onBack,
  onLoaded,
}: {
  onBack: () => void;
  onLoaded: (parsed: ParseResult, src: Source) => void;
}) {
  const [tab, setTab] = useState<"csv" | "paste">("csv");
  const [text, setText] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [suggestPaste, setSuggestPaste] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileId = useId();
  const pasteId = useId();

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setErrors([]);
    setSuggestPaste(false);
    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith(".pdf")) {
        setSuggestPaste(true);
        setErrors([
          "PDF statements aren't supported yet. On Kuda or Moniepoint, export Excel (.xlsx) instead — on OPay or PDF-only apps, paste your credit alerts.",
        ]);
        return;
      }
      const isSpreadsheet = /\.(xlsx|xls)$/i.test(lower);
      const parsed = isSpreadsheet
        ? await parseStatementSpreadsheet(await file.arrayBuffer())
        : parseStatementCSV(await file.text());
      if (!parsed.txns.length) setErrors(parsed.warnings);
      else onLoaded(parsed, { kind: "file", name: file.name });
    } catch (err) {
      if (err instanceof ExcelReadError) {
        setSuggestPaste(err.code === "pdf");
        setErrors([err.message]);
      } else {
        setErrors(["We couldn't read that file. Is it an Excel (.xlsx) or CSV export from your bank?"]);
      }
    } finally {
      setBusy(false);
    }
  }

  function onPaste() {
    const parsed = parseAlerts(text);
    if (!parsed.txns.length) setErrors(parsed.warnings);
    else onLoaded(parsed, { kind: "paste" });
  }

  return (
    <div className="animate-rise">
      <TopBar onBack={onBack} step="Step 1 of 4" title="Add your statement" />

      <div role="tablist" aria-label="How to add your statement" className="grid grid-cols-2 gap-2 rounded-2xl bg-paper-2 p-1.5">
        {(
          [
            ["csv", "Excel / CSV", FileSpreadsheet],
            ["paste", "Paste alerts", ClipboardPaste],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            role="tab"
            type="button"
            aria-selected={tab === key}
            onClick={() => {
              setTab(key);
              setErrors([]);
              setSuggestPaste(false);
            }}
            className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors ${
              tab === key ? "bg-receipt shadow-sm" : "text-ink-2 hover:text-ink"
            }`}
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </button>
        ))}
      </div>

      {tab === "csv" ? (
        <section className="mt-5 space-y-4">
          <label
            htmlFor={fileId}
            className="flex cursor-pointer flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-ink/40 bg-receipt px-6 py-10 text-center hover:border-naira"
          >
            <FileSpreadsheet className="size-10 text-naira" aria-hidden />
            <span className="font-display text-lg font-bold">{busy ? "Reading…" : "Choose your statement (.xlsx or .csv)"}</span>
            <span className="text-sm text-ink-2">
              Excel (.xlsx) from Kuda &amp; Moniepoint, or CSV from GTBank, Access &amp; others
            </span>
            <input
              id={fileId}
              type="file"
              accept=".xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,.txt,.pdf"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                void onFile(file);
              }}
            />
          </label>
          <details className="rounded-2xl bg-receipt p-4 text-sm text-ink-2">
            <summary className="cursor-pointer font-semibold text-ink">How do I export from my bank?</summary>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>
                <b>Kuda &amp; Moniepoint:</b> Open <i>Statements</i> / <i>History → Export</i> in the app and pick <b>Excel (.xlsx)</b> — upload it here directly.
              </li>
              <li>
                <b>GTBank, Access, Zenith &amp; others:</b> Download <b>CSV</b> or <b>Excel</b> from internet banking for Jan–Dec 2026.
              </li>
              <li>
                <b>OPay or PDF-only apps:</b> Switch to <b>Paste alerts</b> above and paste your credit alerts from SMS, email, or app history.
              </li>
            </ul>
          </details>
        </section>
      ) : (
        <section className="mt-5 space-y-3">
          <label htmlFor={pasteId} className="font-semibold">
            Paste your credit alerts (SMS, email or app)
          </label>
          <textarea
            id={pasteId}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={9}
            placeholder="Acct: 01******89 Amt: NGN450,000.00 CR Desc: PAYONEER PAYOUT Date: 03-Nov-2026"
            className="w-full rounded-2xl border-2 border-ink/20 bg-receipt p-4 font-mono text-sm leading-relaxed focus:border-naira focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={onPaste} disabled={!text.trim()} className="flex-1">
              Read my alerts
            </Button>
            <Button variant="ghost" onClick={() => setText(EXAMPLE_ALERTS)}>
              Use example alerts
            </Button>
          </div>
          <p className="text-sm text-ink-3">One alert per line, or leave a blank line between alerts. Debits are skipped.</p>
        </section>
      )}

      {errors.length > 0 && (
        <div role="alert" className="mt-5 flex gap-3 rounded-2xl border-2 border-stamp/40 bg-stamp-soft p-4 text-sm">
          <TriangleAlert className="size-5 shrink-0 text-stamp" aria-hidden />
          <div className="space-y-2">
            {errors.map((e) => (
              <p key={e}>{e}</p>
            ))}
            {suggestPaste && tab === "csv" && (
              <button
                type="button"
                onClick={() => {
                  setTab("paste");
                  setErrors([]);
                  setSuggestPaste(false);
                }}
                className="inline-flex min-h-9 cursor-pointer items-center font-semibold text-stamp underline decoration-2 underline-offset-2"
              >
                Switch to Paste alerts →
              </button>
            )}
          </div>
        </div>
      )}

      <p className="mt-8 flex items-start gap-2 text-sm text-ink-3">
        <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
        Your statement is read in this browser tab. It is never uploaded. Only unclear narrations, with account and phone
        numbers removed, may be sent for an AI suggestion.
      </p>
    </div>
  );
}
