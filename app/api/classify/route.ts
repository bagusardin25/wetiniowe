import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import {
  AI_MODEL,
  buildUserMessage,
  createRateLimiter,
  dedupeClassifyItems,
  isAllowedOrigin,
  ModelOutput,
  parseClassifyRequest,
  sanitizeResults,
  SYSTEM_PROMPT,
} from "@/lib/classify-ai";

// 20 requests per minute per IP on each server instance.
const allow = createRateLimiter(20, 60_000);

const json = (body: unknown, status = 200, extraHeaders?: Record<string, string>) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...extraHeaders } });

export async function POST(request: Request) {
  if (!isAllowedOrigin(request)) {
    return json({ error: "forbidden", message: "Cross-site requests are not allowed." }, 403);
  }

  // On a deployment the key must be set. Locally the SDK can also use an `ant auth login` profile.
  if (!process.env.ANTHROPIC_API_KEY && process.env.NODE_ENV === "production") {
    return json({ error: "not_configured", message: "AI suggestions are not configured on this deployment." }, 503);
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!allow(ip)) return json({ error: "rate_limited", message: "Too many requests. Try again in a minute." }, 429, { "Retry-After": "60" });

  if (Number(request.headers.get("content-length") ?? 0) > 32_000) {
    return json({ error: "too_large", message: "Request is too large." }, 413);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "bad_request", message: "Body must be JSON." }, 400);
  }
  const parsed = parseClassifyRequest(body);
  if ("error" in parsed) return json({ error: "bad_request", message: parsed.error }, 400);
  if (!parsed.items.length) return json({ results: [] });

  const { unique, expand } = dedupeClassifyItems(parsed.items);
  const client = new Anthropic({ timeout: 20_000, maxRetries: 1 });

  try {
    const response = await client.messages.parse({
      model: AI_MODEL,
      max_tokens: 4096,
      system: SYSTEM_PROMPT,
      output_config: { effort: "medium", format: zodOutputFormat(ModelOutput) },
      messages: [{ role: "user", content: buildUserMessage(unique, parsed.lang) }],
    });

    console.info(
      `classify: ${parsed.items.length} lines (${unique.length} unique), ${response.usage.input_tokens} in / ${response.usage.output_tokens} out tokens, stop=${response.stop_reason}`,
    );
    if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens") {
      return json(sanitizeResults(parsed.items, null));
    }
    return json(expand(sanitizeResults(unique, response.parsed_output ?? null)));
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) {
      return json({ error: "upstream_busy", message: "AI is busy. Try again shortly." }, 503);
    }
    if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
      console.error("classify: Anthropic credentials rejected");
      return json({ error: "not_configured", message: "AI suggestions are not configured on this deployment." }, 503);
    }
    if (error instanceof Anthropic.APIError) {
      console.error(`classify: Anthropic API error ${error.status}: ${error.message.slice(0, 300)}`);
      return json({ error: "upstream_error", message: "AI suggestions are unavailable right now." }, 502);
    }
    console.error("classify: unexpected error", error instanceof Error ? error.message : error);
    return json({ error: "upstream_error", message: "AI suggestions are unavailable right now." }, 502);
  }
}
