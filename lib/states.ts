import type { StateCode } from "./types";

// Individuals file with the revenue service of the state where they live (36 states + FCT).
// Names are checked for the states with a sample or a common abbreviation; for the rest
// the app says "the <State> State revenue service" rather than guess an agency's exact title.
const VERIFIED: Record<string, string> = {
  KW: "Kwara State Internal Revenue Service (KW-IRS)",
  LA: "Lagos State Internal Revenue Service (LIRS)",
  FC: "FCT Internal Revenue Service (FCT-IRS)",
  OY: "Oyo State Internal Revenue Service",
  OG: "Ogun State Internal Revenue Service",
  RI: "Rivers State Internal Revenue Service",
};

const NAMES: [StateCode, string][] = [
  ["AB", "Abia"], ["AD", "Adamawa"], ["AK", "Akwa Ibom"], ["AN", "Anambra"], ["BA", "Bauchi"], ["BY", "Bayelsa"],
  ["BE", "Benue"], ["BO", "Borno"], ["CR", "Cross River"], ["DE", "Delta"], ["EB", "Ebonyi"], ["ED", "Edo"],
  ["EK", "Ekiti"], ["EN", "Enugu"], ["FC", "FCT Abuja"], ["GO", "Gombe"], ["IM", "Imo"], ["JI", "Jigawa"],
  ["KD", "Kaduna"], ["KN", "Kano"], ["KT", "Katsina"], ["KE", "Kebbi"], ["KO", "Kogi"], ["KW", "Kwara"],
  ["LA", "Lagos"], ["NA", "Nasarawa"], ["NI", "Niger"], ["OG", "Ogun"], ["ON", "Ondo"], ["OS", "Osun"],
  ["OY", "Oyo"], ["PL", "Plateau"], ["RI", "Rivers"], ["SO", "Sokoto"], ["TA", "Taraba"], ["YO", "Yobe"], ["ZA", "Zamfara"],
];

export const STATES: { code: StateCode; name: string; irs: string }[] = NAMES.map(([code, name]) => ({
  code,
  name,
  irs: VERIFIED[code] ?? `the ${name} State revenue service`,
}));

export function stateInfo(code: StateCode) {
  return STATES.find((s) => s.code === code) ?? STATES.find((s) => s.code === "LA")!;
}
