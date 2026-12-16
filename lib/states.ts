import type { StateCode } from "./types";

// Individuals file with the revenue service of the state where they live.
export const STATES: { code: StateCode; name: string; irs: string }[] = [
  { code: "KW", name: "Kwara", irs: "Kwara State Internal Revenue Service (KW-IRS)" },
  { code: "LA", name: "Lagos", irs: "Lagos State Internal Revenue Service (LIRS)" },
  { code: "FC", name: "FCT Abuja", irs: "FCT Internal Revenue Service (FCT-IRS)" },
  { code: "OY", name: "Oyo", irs: "Oyo State Internal Revenue Service" },
  { code: "OG", name: "Ogun", irs: "Ogun State Internal Revenue Service" },
  { code: "RI", name: "Rivers", irs: "Rivers State Internal Revenue Service" },
  { code: "OTHER", name: "Another state", irs: "your State Internal Revenue Service" },
];

export function stateInfo(code: StateCode) {
  return STATES.find((s) => s.code === code) ?? STATES[STATES.length - 1];
}
