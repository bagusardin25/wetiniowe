// Several statements at once: freelancers often get paid into a dollar app, move the
// money to a bank, then to a wallet. The same naira must be counted once, so a credit
// that matches a debit from another of your own accounts is "your own money moved".

import { naira } from "./money";
import { shortDate } from "./dates";
import type { ClassifiedTxn, ParseResult, Txn } from "./types";

export interface Account {
  label: string;
  txns: Txn[];
  outflows: Txn[];
}

export interface OwnTransfer {
  inId: string;
  outId: string;
  amount: number;
  fromAccount: string;
  toAccount: string;
  outDate: string;
  inDate: string;
}

const BANKS: [RegExp, string][] = [
  [/opay/i, "OPay"],
  [/gt ?bank|gtb|gtco|guaranty/i, "GTBank"],
  [/kuda/i, "Kuda"],
  [/access/i, "Access"],
  [/moniepoint/i, "Moniepoint"],
  [/palmpay/i, "PalmPay"],
  [/zenith/i, "Zenith"],
  [/\buba\b|united bank/i, "UBA"],
  [/first ?bank|fbn/i, "First Bank"],
  [/wema|alat/i, "Wema"],
  [/fcmb/i, "FCMB"],
  [/sterling/i, "Sterling"],
  [/fidelity/i, "Fidelity"],
  [/stanbic/i, "Stanbic"],
  [/union/i, "Union"],
  [/ecobank/i, "Ecobank"],
  [/carbon/i, "Carbon"],
  [/grey/i, "Grey"],
  [/payoneer/i, "Payoneer"],
];

/** A short name for a statement: the bank in the file name, else the file name itself. */
export function accountLabel(fileName: string): string {
  const base = fileName.replace(/\.[a-z0-9]+$/i, "");
  for (const [re, name] of BANKS) if (re.test(base)) return name;
  const clean = base.replace(/[_-]+/g, " ").trim();
  return clean.length > 18 ? `${clean.slice(0, 17)}…` : clean || "Statement";
}

/** Give a label to every line and, after the first account, a prefix that keeps ids unique. */
export function tagAccount(parsed: Pick<ParseResult, "txns" | "outflows">, index: number, label: string): Account {
  const prefix = index === 0 ? "" : `a${index + 1}-`;
  const tag = (t: Txn): Txn => ({ ...t, id: `${prefix}${t.id}`, account: label });
  return { label, txns: parsed.txns.map(tag), outflows: parsed.outflows.map(tag) };
}

/** True when two statements hold the same lines (the same file added twice). */
export function sameStatement(a: Pick<ParseResult, "txns">, b: Pick<ParseResult, "txns">): boolean {
  if (a.txns.length !== b.txns.length || !a.txns.length) return false;
  const sig = (p: Pick<ParseResult, "txns">) => p.txns.map((t) => `${t.date}|${t.amount}|${t.narration}`).join("\n");
  return sig(a) === sig(b);
}

const lineKey = (t: Txn) => `${t.date}|${Math.round(t.amount * 100)}|${t.narration.toUpperCase().replace(/[^A-Z0-9]+/g, "")}`;

/**
 * Leave out lines a statement shares with ones already added: two exports of the same
 * account whose dates overlap would otherwise count the overlap twice. Each existing
 * line cancels one new copy, so two real ₦5,000 transfers on the same day both stay.
 */
export function dropOverlap(existing: Account[], parsed: Pick<ParseResult, "txns" | "outflows">): { txns: Txn[]; outflows: Txn[]; dropped: number } {
  // Keep credits and debits separate so an inter-account credit is never cancelled by a debit on another bank.
  const seenIn = new Map<string, number>();
  const seenOut = new Map<string, number>();
  for (const a of existing) {
    for (const t of a.txns) seenIn.set(lineKey(t), (seenIn.get(lineKey(t)) ?? 0) + 1);
    for (const o of a.outflows) seenOut.set(lineKey(o), (seenOut.get(lineKey(o)) ?? 0) + 1);
  }
  let dropped = 0;
  const keepFrom = (seen: Map<string, number>) => (t: Txn) => {
    const k = lineKey(t);
    const n = seen.get(k) ?? 0;
    if (!n) return true;
    seen.set(k, n - 1);
    dropped++;
    return false;
  };
  const txns = parsed.txns.filter(keepFrom(seenIn));
  const outflows = parsed.outflows.filter(keepFrom(seenOut));
  return { txns, outflows, dropped };
}

const dayNumber = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86_400_000;

/**
 * Pair each credit with a debit of the same amount from a different account, sent from
 * one day before to three days before it arrived (transfers can land late on weekends).
 * Each debit pays for one credit at most; the closest date wins.
 */
export function matchOwnTransfers(accounts: Account[]): OwnTransfer[] {
  if (accounts.length < 2) return [];
  const used = new Set<string>();
  const matches: OwnTransfer[] = [];
  const outs = accounts.flatMap((a) => a.outflows.filter((o) => o.date).map((o) => ({ o, account: a.label })));
  const ins = accounts
    .flatMap((a) => a.txns.filter((t) => t.date).map((t) => ({ t, account: a.label })))
    .sort((x, y) => x.t.date.localeCompare(y.t.date));
  for (const { t, account } of ins) {
    let best: { o: Txn; account: string; gap: number } | null = null;
    for (const { o, account: from } of outs) {
      if (from === account || used.has(o.id) || Math.abs(o.amount - t.amount) > 1) continue;
      const gap = dayNumber(t.date) - dayNumber(o.date);
      if (gap < -1 || gap > 3) continue;
      if (!best || Math.abs(gap) < Math.abs(best.gap)) best = { o, account: from, gap };
    }
    if (!best) continue;
    used.add(best.o.id);
    matches.push({
      inId: t.id,
      outId: best.o.id,
      amount: t.amount,
      fromAccount: best.account,
      toAccount: account,
      outDate: best.o.date,
      inDate: t.date,
    });
  }
  return matches;
}

/** Stamp matched credits "not income: your own money moved". Your own answers are never changed. */
export function applyOwnTransfers(txns: ClassifiedTxn[], matches: OwnTransfer[]): ClassifiedTxn[] {
  if (!matches.length) return txns;
  const byIn = new Map(matches.map((m) => [m.inId, m]));
  return txns.map((t) => {
    const m = byIn.get(t.id);
    if (!m || t.source === "user") return t;
    return {
      ...t,
      category: "not_income",
      reason: "self_transfer",
      confidence: 0.95,
      source: "rule",
      explanation: `Matches the ${naira(m.amount)} that left your ${m.fromAccount} account on ${shortDate(m.outDate)}. Money moved between your own accounts isn't income.`,
    };
  });
}
