import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PIDGIN } from "./pidgin";

// Every key must be text the UI really shows, or the translation silently never appears.
const sources = ["components", "lib"]
  .flatMap((dir) => readdirSync(dir).filter((f) => /\.(tsx?)$/.test(f) && !f.includes(".test.") && f !== "pidgin.ts").map((f) => `${dir}/${f}`))
  .map((f) => readFileSync(f, "utf8").replace(/\\"/g, '"').replace(/&apos;/g, "'").replace(/\s+/g, " "))
  .join("\n");

describe("Pidgin dictionary", () => {
  it.each(Object.keys(PIDGIN))("%s is a string the UI shows", (key) => {
    expect(sources.includes(key.replace(/\s+/g, " "))).toBe(true);
  });

  it("keeps every {slot} of the English text", () => {
    for (const [en, pcm] of Object.entries(PIDGIN)) {
      const slots = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(",");
      expect(slots(pcm), en).toBe(slots(en));
    }
  });
});
