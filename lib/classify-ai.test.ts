import { describe, expect, it } from "vitest";
import { buildUserMessage, createRateLimiter, dedupeClassifyItems, isAllowedOrigin, MAX_ITEMS, parseClassifyRequest, sanitizeResults } from "./classify-ai";

describe("parseClassifyRequest", () => {
  it("accepts valid items and redacts narrations again on the server", () => {
    const r = parseClassifyRequest({ items: [{ id: "t1", narration: "TRF TO 0123456789 LOGO WORK", amount: 85000.4 }] });
    expect(r).toEqual({ items: [{ id: "t1", narration: "TRF TO [acct] LOGO WORK", amount: 85000 }], lang: "en" });
  });

  it("asks for Pidgin explanations only when the app is in Pidgin", () => {
    const items = [{ id: "t1", narration: "TRF FROM [NAME] LOGO", amount: 5000 }];
    expect(parseClassifyRequest({ items, lang: "pcm" })).toMatchObject({ lang: "pcm" });
    expect(parseClassifyRequest({ items, lang: "fr" })).toMatchObject({ lang: "en" });
    expect(buildUserMessage(items, "pcm")).toMatch(/Nigerian Pidgin/);
    expect(buildUserMessage(items)).not.toMatch(/Pidgin/);
  });

  it.each([
    [null, /items/],
    [{ items: "x" }, /items/],
    [{ items: [{ id: "a", narration: "x", amount: -1 }] }, /amount/],
    [{ items: [{ id: "a", narration: 5, amount: 1 }] }, /narration/],
    [{ items: [{ id: "a b!", narration: "x", amount: 1 }] }, /id/],
    [{ items: [{ id: "a", narration: "x", amount: 1 }, { id: "a", narration: "y", amount: 2 }] }, /unique/],
  ])("rejects %j", (body, msg) => {
    const r = parseClassifyRequest(body);
    expect("error" in r && r.error).toMatch(msg);
  });

  it("caps the number of lines per request", () => {
    const items = Array.from({ length: MAX_ITEMS + 1 }, (_, i) => ({ id: `t${i}`, narration: "x", amount: 1 }));
    expect(parseClassifyRequest({ items })).toHaveProperty("error");
  });
});

describe("sanitizeResults", () => {
  const items = [
    { id: "a", narration: "NIP/GTB/FUNKE/MAKEUP SHOOT", amount: 65000 },
    { id: "b", narration: "TRF FROM ADA OBI", amount: 50000 },
  ];

  it("keeps known ids, clamps confidence, trims text and fills skipped ids", () => {
    const out = sanitizeResults(items, {
      results: [
        { id: "a", category: "income", reason: "client_payment", confidence: 3, explanation: "  Paid   for a shoot.  " },
        { id: "zzz", category: "income", reason: "salary", confidence: 1, explanation: "not ours" },
      ],
    });
    expect(out.results).toHaveLength(2);
    expect(out.results[0]).toEqual({ id: "a", category: "income", reason: "client_payment", confidence: 1, explanation: "Paid for a shoot." });
    expect(out.results[1]).toMatchObject({ id: "b", category: "unsure", reason: "unknown" });
  });

  it("forces reason 'unknown' when the model is unsure", () => {
    const out = sanitizeResults(items.slice(1), {
      results: [{ id: "b", category: "unsure", reason: "family_support", confidence: 0.4, explanation: "Only a name." }],
    });
    expect(out.results[0].reason).toBe("unknown");
  });

  it("returns all-unsure when the model output is missing (refusal, max_tokens)", () => {
    expect(sanitizeResults(items, null).results.every((r) => r.category === "unsure")).toBe(true);
  });
});

describe("createRateLimiter", () => {
  it("allows up to the limit per window, then resets", () => {
    const allow = createRateLimiter(2, 1000);
    expect([allow("ip", 0), allow("ip", 10), allow("ip", 20)]).toEqual([true, true, false]);
    expect(allow("other", 20)).toBe(true);
    expect(allow("ip", 1500)).toBe(true);
  });
});

describe("dedupeClassifyItems", () => {
  it("deduplicates identical narrations before calling the model and fans results back out to every id", () => {
    const items = [
      { id: "a", narration: "TRF FROM [NAME]", amount: 50_000 },
      { id: "b", narration: "NIP/GTB/[NAME]/LOGO WORK", amount: 85_000 },
      { id: "c", narration: "trf from [name]", amount: 60_000 },
    ];
    const { unique, expand } = dedupeClassifyItems(items);
    expect(unique.map((x) => x.id)).toEqual(["a", "b"]);
    const expanded = expand({
      results: [
        { id: "a", category: "unsure", reason: "unknown", confidence: 0.3, explanation: "Only a name." },
        { id: "b", category: "income", reason: "client_payment", confidence: 0.9, explanation: "Logo work." },
      ],
    });
    expect(expanded.results).toEqual([
      { id: "a", category: "unsure", reason: "unknown", confidence: 0.3, explanation: "Only a name." },
      { id: "b", category: "income", reason: "client_payment", confidence: 0.9, explanation: "Logo work." },
      { id: "c", category: "unsure", reason: "unknown", confidence: 0.3, explanation: "Only a name." },
    ]);
  });
});

describe("isAllowedOrigin", () => {
  it("blocks cross-site browser requests in production and allows same-origin", () => {
    const same = new Request("https://wetiniowe.vercel.app/api/classify", {
      method: "POST",
      headers: { host: "wetiniowe.vercel.app", origin: "https://wetiniowe.vercel.app", "sec-fetch-site": "same-origin" },
    });
    const crossSite = new Request("https://wetiniowe.vercel.app/api/classify", {
      method: "POST",
      headers: { host: "wetiniowe.vercel.app", origin: "https://evil.example", "sec-fetch-site": "cross-site" },
    });
    const foreignOrigin = new Request("https://wetiniowe.vercel.app/api/classify", {
      method: "POST",
      headers: { host: "wetiniowe.vercel.app", origin: "https://other.example" },
    });
    expect(isAllowedOrigin(same, true)).toBe(true);
    expect(isAllowedOrigin(crossSite, true)).toBe(false);
    expect(isAllowedOrigin(foreignOrigin, true)).toBe(false);
    expect(isAllowedOrigin(crossSite, false)).toBe(true);
  });
});
