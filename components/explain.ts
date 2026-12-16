import { REASON_LABEL } from "@/lib/classify";
import type { ClassifiedTxn, Reason } from "@/lib/types";
import type { T } from "./i18n";

const MATCHED = /^Matches the (.+) that left your (.+) account on (.+)\. Money moved between your own accounts isn't income\.$/;

/** A line's explanation in the chosen language. Rule texts are translated; AI texts stay as the AI wrote them. */
export function explainFor(x: ClassifiedTxn, t: T): string {
  const m = x.explanation.match(MATCHED);
  if (m) return t("Matches the {amount} that left your {account} account on {date}. Money moved between your own accounts isn't income.", { amount: m[1], account: m[2], date: m[3] });
  return x.source === "ai" ? x.explanation : t(x.explanation);
}

export function reasonLabel(r: Reason, t: T): string {
  return t(REASON_LABEL[r]);
}
