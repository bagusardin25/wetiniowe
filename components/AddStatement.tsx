"use client";

import { ClipboardPaste, Download, FileSpreadsheet, KeyRound, Lock, TriangleAlert } from "lucide-react";
import { useId, useState } from "react";
import { parseAlerts, parseStatementCSV, parseStatementSpreadsheet } from "@/lib/parse";
import { isPdf, parseStatementPdf, PdfReadError } from "@/lib/pdf";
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
  const [locked, setLocked] = useState<{ name: string; buffer: ArrayBuffer; wrong: boolean } | null>(null);
  const [password, setPassword] = useState("");
  const fileId = useId();
  const pasteId = useId();
  const passwordId = useId();

  /** Read a PDF in the browser; ask for its password when the bank locked it. */
  async function readPdf(name: string, buffer: ArrayBuffer, pw?: string) {
    try {
      const parsed = await parseStatementPdf(buffer, { password: pw });
      setLocked(null);
      setPassword("");
      if (!parsed.txns.length) {
        setSuggestPaste(true);
        setErrors(parsed.warnings);
      } else onLoaded(parsed, { kind: "file", name });
    } catch (err) {
      if (err instanceof PdfReadError && (err.code === "password_required" || err.code === "password_incorrect")) {
        setLocked({ name, buffer, wrong: err.code === "password_incorrect" });
        return;
      }
      setLocked(null);
      setSuggestPaste(true);
      setErrors([
        err instanceof PdfReadError ? err.message : "We couldn't read that PDF.",
        "Try the Excel download from your bank, or paste your credit alerts instead.",
      ]);
    }
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setErrors([]);
    setSuggestPaste(false);
    setLocked(null);
    try {
      const lower = file.name.toLowerCase();
      const buffer = await file.arrayBuffer();
      if (lower.endsWith(".pdf") || isPdf(new Uint8Array(buffer, 0, Math.min(5, buffer.byteLength)))) {
        await readPdf(file.name, buffer);
        return;
      }
      const isSpreadsheet = /\.(xlsx|xls)$/i.test(lower);
      const parsed = isSpreadsheet
        ? await parseStatementSpreadsheet(buffer)
        : parseStatementCSV(await file.text());
      if (!parsed.txns.length) setErrors(parsed.warnings);
      else onLoaded(parsed, { kind: "file", name: file.name });
    } catch (err) {
      if (err instanceof ExcelReadError) {
        setSuggestPaste(err.code === "pdf");
        setErrors([err.message]);
      } else {
        setErrors(["We couldn't read that file. Is it a PDF, Excel (.xlsx) or CSV statement from your bank?"]);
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
            ["csv", "PDF / Excel / CSV", FileSpreadsheet],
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
            <span className="font-display text-lg font-bold">{busy ? "Reading…" : "Choose your statement (.pdf, .xlsx or .csv)"}</span>
            <span className="text-sm text-ink-2">
              PDF from OPay, GTBank, Access &amp; most banks · Excel from Kuda &amp; Moniepoint · CSV
            </span>
            <input
              id={fileId}
              type="file"
              accept=".pdf,application/pdf,.xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,.txt"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                void onFile(file);
              }}
            />
          </label>
          {locked && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!password) return;
                setBusy(true);
                void readPdf(locked.name, locked.buffer, password).finally(() => setBusy(false));
              }}
              className="animate-rise space-y-3 rounded-2xl border-2 border-amber/50 bg-amber-soft/60 p-4"
            >
              <p className="flex items-center gap-2 font-semibold">
                <KeyRound className="size-5 text-amber" aria-hidden />
                {locked.name} is password-protected
              </p>
              <p className="text-sm text-ink-2">
                Banks and apps usually send the password in the same email or SMS as the statement. It is used only in this tab to
                open the file.
              </p>
              <label htmlFor={passwordId} className="sr-only">
                PDF password
              </label>
              <div className="flex gap-2">
                <input
                  id={passwordId}
                  type="password"
                  autoComplete="off"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="PDF password"
                  aria-invalid={locked.wrong}
                  aria-describedby={locked.wrong ? `${passwordId}-err` : undefined}
                  className="min-h-12 min-w-0 flex-1 rounded-xl border-2 border-ink/20 bg-receipt px-3 font-mono focus:border-naira focus:outline-none"
                />
                <Button type="submit" disabled={!password || busy}>
                  {busy ? "Opening…" : "Unlock"}
                </Button>
              </div>
              {locked.wrong && (
                <p id={`${passwordId}-err`} className="text-sm font-semibold text-stamp">
                  That password didn&apos;t open it. Check the email or SMS that came with the statement.
                </p>
              )}
            </form>
          )}
          <details className="rounded-2xl bg-receipt p-4 text-sm text-ink-2">
            <summary className="cursor-pointer font-semibold text-ink">How do I get my statement?</summary>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>
                <b>OPay:</b> <i>Transaction History</i> → export the period as <b>PDF</b>, then upload it here.
              </li>
              <li>
                <b>Kuda:</b> <i>More → Statements &amp; Reports</i>, pick <b>PDF or Excel</b>; it arrives by email.
              </li>
              <li>
                <b>Moniepoint:</b> download a <b>PDF, Excel or CSV</b> statement for Jan–Dec 2026.
              </li>
              <li>
                <b>GTBank:</b> internet banking → <i>Account Statement</i> → export <b>PDF or Excel</b>. Access, Zenith, UBA &amp; First
                Bank send a PDF to your email from their app.
              </li>
              <li>
                <b>Scanned or photo PDF?</b> Use <b>Paste alerts</b> above instead.
              </li>
            </ul>
          </details>
          <div className="rounded-2xl border-2 border-dashed border-ink/15 p-4 text-sm text-ink-2">
            <p className="font-semibold text-ink">No statement handy? Try a sample PDF</p>
            <p className="mt-1">Fictional statements for testing the upload. Download one, then choose it above.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a
                href="/samples/sample-opay-style-statement.pdf"
                download
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-receipt px-3 font-semibold text-ink hover:bg-paper-2"
              >
                <Download className="size-4" aria-hidden /> OPay-style PDF
              </a>
              <a
                href="/samples/sample-gtbank-style-statement-locked.pdf"
                download
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-receipt px-3 font-semibold text-ink hover:bg-paper-2"
              >
                <Download className="size-4" aria-hidden /> GTBank-style PDF (password 2026)
              </a>
            </div>
          </div>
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
        Your statement (and its PDF password) is read in this browser tab. It is never uploaded. Only unclear narrations, with
        account and phone numbers removed, may be sent for an AI suggestion.
      </p>
    </div>
  );
}
