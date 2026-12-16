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

/**
 * Ask for suggestions on the lines the rules could not decide.
 * Narrations are redacted before they leave the browser; the server redacts again.
 * Set NEXT_PUBLIC_USE_MOCK=false (with ANTHROPIC_API_KEY on the server) to use Claude.
 */
export async function suggestLabels(txns: ClassifiedTxn[], lang: "en" | "pcm" = "en"): Promise<ClassifyResponse> {
  const req: ClassifyRequest = {
    items: txns.map((t) => ({ id: t.id, narration: redactNarration(t.narration), amount: t.amount })),
    lang,
  };
  if (!req.items.length) return { results: [] };

  if (USE_MOCK) {
    await new Promise((r) => setTimeout(r, 900));
    return mockClassify(req);
  }

  const results: ClassifyResponse["results"] = [];
  for (let i = 0; i < req.items.length; i += CHUNK) {
    const res = await fetch("/api/classify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: req.items.slice(i, i + CHUNK), lang }),
      signal: AbortSignal.timeout(25_000),
    });
    if (!res.ok) throw new Error(`classify failed: ${res.status}`);
    results.push(...((await res.json()) as ClassifyResponse).results);
  }
  return { results };
}
