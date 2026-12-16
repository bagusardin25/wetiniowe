import { KNOWN_WORDS } from "./classify";

// Words that are often first names but also English words. After FROM/TO they are a name.
const NAME_WORDS = new Set([
  "GIFT", "BLESSING", "FAVOUR", "FAVOR", "PRECIOUS", "PEACE", "MERCY", "PATIENCE", "PROMISE", "MIRACLE", "GOODNESS", "GODSWILL",
  "PRAISE", "JOY", "HOPE", "FAITH", "CHARITY", "PRINCE", "PRINCESS", "LUCKY", "SUNDAY", "MONDAY", "FRIDAY", "DESTINY", "WISDOM",
]);
// "UNCLE MIKE", "AUNTY NGOZI": keep the relationship, mask the name.
const FAMILY = new Set(["UNCLE", "AUNTY", "AUNT", "BRO", "SIS", "BROTHER", "SISTER", "MAMA", "PAPA", "MUMMY", "DADDY", "MUM", "DAD", "COUSIN", "NEPHEW", "NIECE", "GRANDMA", "GRANDPA", "MR", "MRS", "MISS", "DR", "ALHAJI", "ALHAJA", "CHIEF", "PASTOR"]);
const BUSINESS_TAIL = /^(LTD|LIMITED|ENTERPRISES?|VENTURES|TECHNOLOGIES|TECH|AGENCY|GLOBAL|INC|PLC|STUDIOS?|MEDIA|CONCEPTS|SERVICES|NIG|NIGERIA|STORES?|SHOP|FOODS?|KITCHEN|BAKERY|PHARMACY|HOTEL|SCHOOL|CHURCH|MOSQUE|COOPERATIVE|COOP|ASSOCIATION|FOUNDATION|PROPERTIES|ESTATES?|MOTORS|AUTOS|GROUP|HUB|LAB|LABS|ACADEMY|CLINIC|HOSPITAL|INTERNATIONAL|INTL|PARTNERS|CONSULT|CONSULTING|SOLUTIONS|SYSTEMS|DIGITAL|INDUSTRIES|FARMS?|TRADING|LOGISTICS)$/;

const isWord = (tok: string) => /^[A-Za-z][A-Za-z'.]*$/.test(tok) && tok.replace(/[^A-Za-z]/g, "").length >= 2;
const bare = (tok: string) => tok.toUpperCase().replace(/[^A-Z]/g, "");
const known = (tok: string) => KNOWN_WORDS.has(bare(tok));
const isBusiness = (tok: string) => BUSINESS_TAIL.test(bare(tok));

/** "KEMI ADEYEMI" → "[NAME]", "UNCLE MIKE" → "UNCLE [NAME]"; a company ("KWARA HUB LTD") stays. */
function maskWords(text: string): string {
  const tokens = text.split(/(\s+)/);
  if (tokens.some(isBusiness)) return text;
  return tokens
    .map((tok) => (isWord(tok) && !known(tok) && !FAMILY.has(bare(tok)) ? "[NAME]" : tok))
    .join("")
    .replace(/\[NAME\](\s+\[NAME\])+/g, "[NAME]");
}

/**
 * Replace people's names with [NAME], only where Nigerian narrations put the sender:
 * after FROM/TO/BY, the sender segment of "NIP/GTB/KEMI ADEYEMI/API INTEGRATION",
 * the counterparty before " — " (Kuda, Moniepoint), or a narration that is only a
 * name. What the money was for ("POWERPOINT SLIDES", "Voiceover clip") is kept,
 * because that is what tells income from support.
 */
export function maskNames(narration: string): string {
  let out = narration;

  // Counterparty column joined in front: "TOBI BALOGUN — Voiceover clip".
  const dash = out.indexOf(" — ");
  if (dash > 0) out = maskWords(out.slice(0, dash)) + out.slice(dash);

  // "TRF FROM IBRAHIM MUSA - UPKEEP", "TRF FROM BOLA / GRAPHICS", "TRF FROM GIFT OKORO":
  // run BEFORE the "/" split so a purpose after "/" ("/ GRAPHICS") is never mistaken for a sender.
  out = out.replace(/\b(FROM|TO|BY|FRM)(\s+)((?:[A-Za-z][A-Za-z'.]*\s*){1,4})/gi, (m, kw: string, sp: string, run: string) => {
    const words = run.trim().split(/\s+/);
    let n = 0;
    while (n < words.length && isWord(words[n]) && (!known(words[n]) || (n === 0 && NAME_WORDS.has(bare(words[n])) && words[1] && !known(words[1])))) n++;
    if (!n || isBusiness(words[n] ?? "")) return m;
    const rest = words.slice(n).join(" ");
    return `${kw}${sp}[NAME]${rest ? ` ${rest}` : ""}${/\s$/.test(run) ? " " : ""}`;
  });

  // "NIP/GTB/KEMI ADEYEMI/API INTEGRATION": codes and banks first, then the sender.
  // Skip if a sender was already masked above (via " — " or "FROM ..."), so "/ GRAPHICS" stays intact.
  if (out.includes("/") && !out.includes("[NAME]")) {
    const segs = out.split("/");
    for (let k = 1; k < segs.length; k++) {
      const words = segs[k].trim().split(/\s+/).filter(Boolean);
      if (!words.length || words.every((w) => !isWord(w) || known(w) || FAMILY.has(bare(w)))) continue;
      segs[k] = maskWords(segs[k]);
      break;
    }
    out = segs.join("/");
  }

  // A narration that is only a name: "OYINDA BAKES".
  const words = out.trim().split(/\s+/);
  if (words.length <= 4 && words.every((w) => isWord(w) && !known(w)) && !words.some(isBusiness)) out = "[NAME]";

  return out.replace(/\[NAME\](\s+\[NAME\])+/g, "[NAME]");
}

/**
 * Strip account numbers, phone numbers, cards, emails, long bank references and
 * people's names from a narration before it leaves the browser.
 */
export function redactNarration(narration: string): string {
  const scrubbed = narration
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email]")
    // Cards: "5399 **** **** 1234", "539983******1234". Then masked accounts: "01******89".
    .replace(/\b\d{4,6}[\s-]?(?:\*{2,}[\s-]?){1,3}\d{4}\b/g, "[card]")
    .replace(/(?:\b\d{2,4})?(?:\*{2,}[\s-]?){1,3}\d{2,4}\b/g, "[acct]")
    // Phones with or without 0 or +234, split by spaces, dots or dashes.
    .replace(/(?:\+?234[\s.-]?|\b0|\b)[789][01]\d[\s.-]?\d{3}[\s.-]?\d{4}\b/g, "[phone]")
    // Account numbers written in groups: "0123-456-789", "0123 456 789".
    .replace(/\b\d{3,4}[\s-]\d{3}[\s-]\d{3,4}\b/g, "[acct]")
    .replace(/\b\d{10}\b/g, "[acct]")
    .replace(/\b(?=[A-Z0-9]*\d)[A-Z0-9]{14,}\b/gi, "[ref]")
    .replace(/\b\d{11,}\b/g, "[ref]");
  return maskNames(scrubbed).replace(/\s+/g, " ").trim().slice(0, 160);
}
