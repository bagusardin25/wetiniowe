import { describe, expect, it } from "vitest";
import { PIDGIN } from "./pidgin";
import { warningFor } from "./warnings";
type T = (en: string, vars?: Record<string, string | number>) => string;

const fill = (s: string, vars?: Record<string, string | number>) => (vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s);
const pidgin: T = (en, vars) => fill(PIDGIN[en] ?? en, vars);
const english: T = (en, vars) => fill(en, vars);

describe("warningFor", () => {
  it.each([
    ["We read 3 of 5 alerts. Check the others look like bank alerts.", "We read 3 out of 5 alerts. Check say the others be real bank alerts."],
    ["We kept the 40 inflows from 2026 and set aside 2 from other years.", "We keep the 40 money wey enter for 2026, and we put 2 from other years aside."],
    ["2 lines were already in another statement (the dates overlap), so they are counted once.", "2 lines don already dey another statement (the dates cross), so we count them once."],
    ["We found the columns but no money coming in.", "We see the columns, but no money enter."],
    ["Converted USD at ₦1,450 per $1.", "We change USD at ₦1,450 per $1."],
  ])("puts a parser message into Pidgin: %s", (en, pcm) => {
    expect(warningFor(en, pidgin)).toBe(pcm);
    expect(warningFor(en, english)).toBe(en);
  });

  it("leaves a message it does not know as it is", () => {
    expect(warningFor("Something new from the parser.", pidgin)).toBe("Something new from the parser.");
  });
});
