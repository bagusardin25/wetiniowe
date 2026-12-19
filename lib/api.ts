import { redactNarration } from "./redact";
import type { ClassifiedTxn, ClassifyRequest, ClassifyResponse } from "./types";

export const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK !== "false";

const INCOME_HINTS =
  /\b(LOGO|FLYER|WEBSITE|APP|FIX|BUG|SHOOT|PHOTO|VIDEO|EDIT|GIG|JOB|WORK|ORDER|SALES?|SOLD|HAIR|CAKE|TUTOR|LESSON|CLASS FEE|MAKEUP|BACKEND|FRONTEND|DESIGN)\b/;
const NOT_INCOME_HINTS =
  /\b(XMAS|CHRISTMAS|SALAH|EID|EASTER|CONGRAT\w*|BABY|SORRY|BORROW(ED)?|PAYBACK|PAY BACK|OWE YOU|WHAT I OWE|RETURN(ING)? (YOUR|UR) MONEY|BALANCE OF MY)\b/;

/** Demo stand-in for the LLM, used until /api/classify is wired (P7). */
function mockClassify(req: ClassifyRequest): ClassifyResponse {
  return {
    results: req.items.map(({ id, narration }) => {
      const n = ` ${narration.toUpperCase()} `;
      if (NOT_INCOME_HINTS.test(n)) {
        return {
          id,
          category: "not_income" as const,
          reason: /OWE|PAYBACK|PAY BACK|BORROW|RETURN|BALANCE OF/.test(n) ? ("loan" as const) : ("family_support" as const),
          confidence: 0.75,
          explanation: /OWE|PAYBACK|PAY BACK|BORROW|RETURN|BALANCE OF/.test(n)
            ? "Looks like someone paying back money you lent them. That's your own money returning."
            : "Looks like a personal or festive gift, not payment for work.",
        };
      }
      if (INCOME_HINTS.test(n)) {
        return {
          id,
          category: "income" as const,
          reason: "client_payment" as const,
          confidence: 0.75,
          explanation: "The narration mentions a job or something you delivered, so it's probably payment for work.",
        };
      }
      return {
        id,
        category: "unsure" as const,
        reason: "unknown" as const,
        confidence: 0.3,
        explanation: "Only a name here. You know best: was it for work, or personal?",
      };
    }),
  };
}

const CHUNK = 40; // matches MAX_ITEMS on the server
/** At most this many distinct narrations go to the AI per statement (largest amounts first); the rest wait for the user. */
export const MAX_AI_LINES = 400;

type Result = ClassifyResponse["results"][number];
export type SuggestOutcome = { results: Result[]; failed: boolean; skipped: number };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function postChunk(items: ClassifyRequest["items"], lang: "en" | "pcm"): Promise<Result[]> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch("/api/classify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items, lang }),
      signal: AbortSignal.timeout(25_000),
    });
    if (res.ok) return ((await res.json()) as ClassifyResponse).results;
    // Too many requests at once: wait as long as the server asks (at most 20 s), then try once more.
    if ((res.status === 429 || res.status === 503) && attempt === 0) {
      const wait = Math.min(20, Math.max(2, Number(res.headers.get("retry-after")) || 5));
      await sleep(wait * 1000);
      continue;
    }
    throw new Error(`classify failed: ${res.status}`);
  }
}

/**
 * Ask for suggestions on the lines the rules could not decide.
 * Narrations are redacted before they leave the browser; the server redacts again.
 * Lines that read the same after redaction ("TRF FROM [NAME]" twenty times) are asked
 * about once. Each batch is handed to `onPartial` as it lands, so a later failure never
 * throws away answers already received.
 * Set NEXT_PUBLIC_USE_MOCK=false (with ANTHROPIC_API_KEY on the server) to use Claude.
 */
export async function suggestLabels(
  txns: ClassifiedTxn[],
  lang: "en" | "pcm" = "en",
  onPartial?: (results: Result[]) => void,
): Promise<SuggestOutcome> {
  const groups = new Map<string, { item: ClassifyRequest["items"][number]; ids: string[]; total: number }>();
  for (const t of txns) {
    const narration = redactNarration(t.narration);
    const key = narration.toUpperCase();
    const g = groups.get(key);
    if (g) {
      g.ids.push(t.id);
      g.total += t.amount;
    } else groups.set(key, { item: { id: t.id, narration, amount: t.amount }, ids: [t.id], total: t.amount });
  }
  if (!groups.size) return { results: [], failed: false, skipped: 0 };
  const ordered = [...groups.values()].sort((a, b) => b.total - a.total);
  const asked = ordered.slice(0, MAX_AI_LINES);
  const skipped = ordered.slice(MAX_AI_LINES).reduce((n, g) => n + g.ids.length, 0);
  const idsOf = new Map(asked.map((g) => [g.item.id, g.ids]));
  const fanOut = (rs: Result[]) => rs.flatMap((r) => (idsOf.get(r.id) ?? [r.id]).map((id) => ({ ...r, id })));

  if (USE_MOCK) {
    await sleep(900);
    const results = fanOut(mockClassify({ items: asked.map((g) => g.item), lang }).results);
    onPartial?.(results);
    return { results, failed: false, skipped };
  }

  const results: Result[] = [];
  const items = asked.map((g) => g.item);
  for (let i = 0; i < items.length; i += CHUNK) {
    try {
      const got = fanOut(await postChunk(items.slice(i, i + CHUNK), lang));
      results.push(...got);
      onPartial?.(got);
    } catch {
      return { results, failed: true, skipped: skipped + items.slice(i).reduce((n, it) => n + (idsOf.get(it.id)?.length ?? 1), 0) };
    }
  }
  return { results, failed: false, skipped };
}
