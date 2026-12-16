import type { StateCode } from "./types";

// Individuals file with the revenue service of the state where they live (36 states + FCT).
// Names and official e-filing portals are listed only where verified against official sources;
// for the rest the app says "the <State> State revenue service" rather than guess a title or URL.
// Portal links were opened on 17 Dec 2026; a state whose site did not load keeps its name, no link.
interface VerifiedIRS {
  irs: string;
  portalName?: string;
  portalUrl?: string;
}

const VERIFIED: Partial<Record<StateCode, VerifiedIRS>> = {
  LA: { irs: "Lagos State Internal Revenue Service (LIRS)", portalName: "LIRS eTax", portalUrl: "https://etax.lirs.net" },
  FC: { irs: "FCT Internal Revenue Service (FCT-IRS)", portalName: "FCT-IRS Portal", portalUrl: "https://fctirs.gov.ng" },
  // selfservice.kwirs.com answers only some of the time; the agency page that links to it is steady.
  KW: { irs: "Kwara State Internal Revenue Service (KW-IRS)", portalName: "KW-IRS Self-Service Portal", portalUrl: "https://kwirs.com/services/self-service-portal" },
  RI: { irs: "Rivers State Internal Revenue Service (RIRS)", portalName: "RIVTAMIS", portalUrl: "https://rivtamis.riversbirs.gov.ng" },
  OY: { irs: "Oyo State Internal Revenue Service (OYSIRS)", portalName: "OYSIRS Self-Service", portalUrl: "https://selfservice.oyostatebir.com" },
  OG: { irs: "Ogun State Internal Revenue Service (OGIRS)", portalName: "OGIRS Portal", portalUrl: "https://ogirs.ogunstate.gov.ng" },
  KD: { irs: "Kaduna State Internal Revenue Service (KADIRS)", portalName: "KADIRS Portal", portalUrl: "https://kadirs.kdsg.gov.ng" },
  KN: { irs: "Kano State Internal Revenue Service (KIRS)" },
  EN: { irs: "Enugu State Internal Revenue Service (ESIRS)", portalName: "ESIRS Portal", portalUrl: "https://irs.en.gov.ng" },
  ED: { irs: "Edo State Internal Revenue Service (EIRS)", portalName: "EIRS ERAS", portalUrl: "https://eirs.gov.ng" },
  DE: { irs: "Delta State Internal Revenue Service (DSIRS)", portalName: "DSIRS Portal", portalUrl: "https://deltairs.com" },
  AN: { irs: "Anambra State Internal Revenue Service (AiRS)", portalName: "AiRS Portal", portalUrl: "https://airs.an.gov.ng" },
  AK: { irs: "Akwa Ibom State Internal Revenue Service (AKIRS)", portalName: "AKIRS Portal", portalUrl: "https://akirs.ak.gov.ng" },
  ON: { irs: "Ondo State Internal Revenue Service (ODIRS)" },
};

const NAMES: [StateCode, string][] = [
  ["AB", "Abia"], ["AD", "Adamawa"], ["AK", "Akwa Ibom"], ["AN", "Anambra"], ["BA", "Bauchi"], ["BY", "Bayelsa"],
  ["BE", "Benue"], ["BO", "Borno"], ["CR", "Cross River"], ["DE", "Delta"], ["EB", "Ebonyi"], ["ED", "Edo"],
  ["EK", "Ekiti"], ["EN", "Enugu"], ["FC", "FCT Abuja"], ["GO", "Gombe"], ["IM", "Imo"], ["JI", "Jigawa"],
  ["KD", "Kaduna"], ["KN", "Kano"], ["KT", "Katsina"], ["KE", "Kebbi"], ["KO", "Kogi"], ["KW", "Kwara"],
  ["LA", "Lagos"], ["NA", "Nasarawa"], ["NI", "Niger"], ["OG", "Ogun"], ["ON", "Ondo"], ["OS", "Osun"],
  ["OY", "Oyo"], ["PL", "Plateau"], ["RI", "Rivers"], ["SO", "Sokoto"], ["TA", "Taraba"], ["YO", "Yobe"], ["ZA", "Zamfara"],
];

export interface StateInfo {
  code: StateCode;
  name: string;
  irs: string;
  portalName?: string;
  portalUrl?: string;
}

export const STATES: StateInfo[] = NAMES.map(([code, name]) => {
  const v = VERIFIED[code];
  return {
    code,
    name,
    irs: v?.irs ?? `the ${name} State revenue service`,
    ...(v?.portalUrl ? { portalName: v.portalName, portalUrl: v.portalUrl } : {}),
  };
});

export function stateInfo(code: StateCode): StateInfo {
  return STATES.find((s) => s.code === code) ?? STATES.find((s) => s.code === "LA")!;
}
