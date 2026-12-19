// Pure, testable pieces of POST /api/classify. No SDK imports here.

import { z } from "zod";
import { redactNarration } from "./redact";
import type { Category, ClassifyResponse, Reason } from "./types";

export const AI_MODEL = "claude-haiku-5-5";
export const MAX_ITEMS = 40;
export const MAX_NARRATION = 160;

export const CATEGORIES = ["income", "not_income", "unsure"] as const satisfies readonly Category[];
export const REASONS = [
  "platform_payout",
  "salary",
  "client_payment",
  "creator_payout",
  "family_support",
  "self_transfer",
  "refund_reversal",
  "loan",
  "ajo_payout",
  "gift_label_on_business",
  "sales",
  "unknown",
] as const satisfies readonly Reason[];

/** What the model must return. Ranges are enforced after parsing, not in the schema. */
export const ModelOutput = z.object({
  results: z.array(
    z.object({
      id: z.string(),
      category: z.enum(CATEGORIES),
      reason: z.enum(REASONS),
      confidence: z.number(),
      explanation: z.string(),
    }),
  ),
});
export type ModelOutput = z.infer<typeof ModelOutput>;

export const SYSTEM_PROMPT = `You help Nigerian freelancers, remote workers and creators prepare their 2026 personal income tax under the Nigeria Tax Act 2025.

You receive credit lines from a bank statement that simple rules could not label. Each has an id, a redacted narration (the bank's description, often abbreviated, e.g. "NIP/GTB/ADA OBI/LOGO WORK", "TRF/OLA/THANKS FOR THE FLYER") and an amount in naira.

For each line decide whether the money is income for tax purposes:
- "income": payment for work, goods or services: client and freelance payments, salary, gigs, sales, creator or brand payouts. A payment from a business stays income even when the narration says "gift". A "thanks" that names something the user made or delivered ("THANKS FOR THE FLYER", "FOR THE LOGO", "MAKEUP SHOOT", "WEBSITE BALANCE") is payment for that work.
- "not_income": money that did not come from earning: support or gifts from family and friends (upkeep, birthday, festive gifts), someone repaying money the user lent them, loans received, refunds and reversals, ajo/esusu payouts, transfers between the user's own accounts.
- "unsure": the narration gives no real clue, for example only a person's name. Do not guess from the amount alone.

Two things to watch:
- Many Nigerian first names are also English words: Blessing, Favour, Gift, Peace, Precious, Mercy, Goodness, Godswill, Patience, Faith. When such a word sits where the sender's name goes ("NIP/KUDA/BLESSING", "TRF FROM GIFT OKORO"), it is a name, not a description.
- A narration that names goods or quantities ("2 BAGS OF RICE", "3 CRATES OF EGGS", "1 CARTON INDOMIE", "5 YARDS LACE") is usually payment for goods the user sold: income. Only call money support when the narration says so (upkeep, assist, help, for food, for transport).

Personal names, account and phone numbers are replaced before you see them: "[NAME]", "[acct]", "[phone]". "[NAME]" only hides who sent it; judge by the rest. "NIP/GTB/[NAME]/POWERPOINT SLIDES", "[NAME] — Thanks for thumbnail pack" or "TRF/[NAME]/RESUME & PORTFOLIO" name work the user did: income. Only when nothing but the name is there ("TRF FROM [NAME]", "[NAME] — Transfer") is it "unsure". Use reason "sales" for goods sold or POS takings.

Pick the closest reason from the allowed list ("unknown" when unsure). Confidence is between 0 and 1. The explanation is one short, friendly sentence in plain English (a light Nigerian touch is fine), under 25 words, telling the user why. Never ask for or repeat account numbers. Return exactly one result per input id and nothing else.`;

export type ClassifyItem = { id: string; narration: string; amount: number };

/** Validate and normalise the request body. Returns an error string on bad input. */
export type ClassifyLang = "en" | "pcm";

export function parseClassifyRequest(body: unknown): { items: ClassifyItem[]; lang: ClassifyLang } | { error: string } {
  if (!body || typeof body !== "object" || !Array.isArray((body as { items?: unknown }).items)) {
    return { error: "Body must be { items: [...] }." };
  }
  const raw = (body as { items: unknown[] }).items;
  // Only two languages are allowed; anything else falls back to English.
  const lang: ClassifyLang = (body as { lang?: unknown }).lang === "pcm" ? "pcm" : "en";
  if (raw.length === 0) return { items: [], lang };
  if (raw.length > MAX_ITEMS) return { error: `Send at most ${MAX_ITEMS} lines per request.` };
  const items: ClassifyItem[] = [];
  const seen = new Set<string>();
  for (const it of raw) {
    if (!it || typeof it !== "object") return { error: "Each item must be an object." };
    const { id, narration, amount } = it as Record<string, unknown>;
    if (typeof id !== "string" || !/^[\w-]{1,40}$/.test(id) || seen.has(id)) return { error: "Each item needs a unique short id." };
    if (typeof narration !== "string") return { error: "Each item needs a narration." };
    if (typeof amount !== "number" || !Number.isFinite(amount) || amount < 0) return { error: "Each item needs a positive amount." };
    seen.add(id);
    // Redact again on the server: never trust the browser to have done it. Cut first, so a huge string never reaches the patterns.
    items.push({ id, narration: redactNarration(narration.slice(0, 500)).slice(0, MAX_NARRATION), amount: Math.round(amount) });
  }
  return { items, lang };
}

/** The system prompt stays fixed (so it caches); the language request rides in the user turn. */
export function buildUserMessage(items: ClassifyItem[], lang: ClassifyLang = "en"): string {
  const pidgin =
    lang === "pcm"
      ? `\nWrite each explanation in simple Nigerian Pidgin, for example: "Na payment for your design work, so e be income."`
      : "";
  return `Label these credit lines:\n${JSON.stringify(items)}${pidgin}`;
}

/**
 * Deduplicate identical redacted narrations before calling the model (saves tokens and latency
 * on recurring lines like repeated "TRF FROM [NAME]"), then fan the model's output back out to every id.
 */
export function dedupeClassifyItems(items: ClassifyItem[]): {
  unique: ClassifyItem[];
  expand: (res: ClassifyResponse) => ClassifyResponse;
} {
  const unique: ClassifyItem[] = [];
  const keyToRep = new Map<string, string>();
  const idToRep = new Map<string, string>();
  for (const item of items) {
    const key = item.narration.toUpperCase();
    let rep = keyToRep.get(key);
    if (!rep) {
      rep = item.id;
      keyToRep.set(key, rep);
      unique.push(item);
    }
    idToRep.set(item.id, rep);
  }
  return {
    unique,
    expand(res: ClassifyResponse): ClassifyResponse {
      const byRep = new Map(res.results.map((r) => [r.id, r]));
      return {
        results: items.map(({ id }) => {
          const hit = byRep.get(idToRep.get(id) ?? id);
          if (!hit) return { id, category: "unsure", reason: "unknown", confidence: 0.3, explanation: UNSURE_FALLBACK };
          return { ...hit, id };
        }),
      };
    },
  };
}

/**
 * In production, only this site's own pages may ask: a browser marks those requests
 * "Sec-Fetch-Site: same-origin" (or, in older browsers, sends a matching Origin). A script
 * or curl call with neither is refused, so the endpoint can't be used as a free Claude proxy.
 * Local runs (CLI evals) are always allowed.
 */
export function isAllowedOrigin(request: Request, isProd = process.env.NODE_ENV === "production"): boolean {
  if (!isProd) return true;
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin") return false;
  const origin = request.headers.get("origin");
  if (!fetchSite && !origin) return false;
  if (origin) {
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    try {
      if (host && new URL(origin).host !== host) return false;
    } catch {
      return false;
    }
  }
  return true;
}

const UNSURE_FALLBACK = "We couldn't tell from the narration alone. Was this for work, or personal?";

/**
 * The explanation is built from text the sender of the money wrote, so it may carry
 * "verify at example.com" or a phone number. Links, emails and numbers never reach the screen.
 */
export function cleanExplanation(text: string): string {
  return text
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, "a link")
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "an email")
    .replace(/\b[\w-]+\.(?:com|ng|net|org|io|co|xyz|app|link|me|info|biz)(?:\/\S*)?\b/gi, "a link")
    .replace(/\+?\d[\d\s-]{8,}\d/g, "a number")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
}

/**
 * Room for the answer. The model reasons before it writes (about 110–120 output tokens a
 * line in the 19 Dec evals), so leave plenty: a cut-off answer loses every line in the batch.
 * Never more than 4,096, the cap the endpoint always had.
 */
export function maxTokensFor(lines: number): number {
  return Math.min(4096, 1500 + lines * 150);
}

/**
 * Keep only results for ids we sent, clamp confidence, trim explanations, and
 * fill any id the model skipped with an "unsure" result.
 */
export function sanitizeResults(items: ClassifyItem[], output: ModelOutput | null): ClassifyResponse {
  const byId = new Map((output?.results ?? []).map((r) => [r.id, r]));
  return {
    results: items.map(({ id }) => {
      const r = byId.get(id);
      if (!r) return { id, category: "unsure", reason: "unknown", confidence: 0.3, explanation: UNSURE_FALLBACK };
      const category = r.category;
      const reason = category === "unsure" ? "unknown" : r.reason;
      const explanation = cleanExplanation(r.explanation) || UNSURE_FALLBACK;
      const confidence = Math.min(1, Math.max(0, Number.isFinite(r.confidence) ? r.confidence : 0.5));
      return { id, category, reason, confidence, explanation };
    }),
  };
}

/** Tiny fixed-window limiter per client key (per server instance; enough to stop casual abuse). */
export function createRateLimiter(limit: number, windowMs: number) {
  const hits = new Map<string, { count: number; reset: number }>();
  return (key: string, now = Date.now()): boolean => {
    const h = hits.get(key);
    if (!h || now > h.reset) {
      // Drop only windows that have ended; clearing everything would let a burst of new IPs reset every counter.
      if (hits.size > 5000) for (const [k, v] of hits) if (now > v.reset) hits.delete(k);
      if (hits.size > 20_000) return false;
      hits.set(key, { count: 1, reset: now + windowMs });
      return true;
    }
    h.count++;
    return h.count <= limit;
  };
}
