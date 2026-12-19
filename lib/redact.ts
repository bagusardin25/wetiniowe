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
  // "FROM: KEMI ADEYEMI" names the sender the same way as "FROM KEMI ADEYEMI".
  const maskAfter = (m: string, kw: string, sp0: string, tags: string | undefined, run: string) => {
    // "FROM [acct] [phone] ADEBAYO OGUNLESI": numbers already hidden still leave the name after them.
    const sp = sp0 + (tags ?? "");
    const words = run.trim().split(/\s+/);
    // "FROM UNCLE MIKE": keep the relationship, mask the name after it.
    let lead = 0;
    while (lead < words.length - 1 && FAMILY.has(bare(words[lead]))) lead++;
    let n = lead;
    while (n < words.length && isWord(words[n]) && (!known(words[n]) || (n === lead && NAME_WORDS.has(bare(words[n])) && words[n + 1] && !known(words[n + 1])))) n++;
    if (n === lead || isBusiness(words[n] ?? "")) return m;
    const before = words.slice(0, lead).join(" ");
    const rest = words.slice(n).join(" ");
    return `${kw}${sp}${before ? `${before} ` : ""}[NAME]${rest ? ` ${rest}` : ""}${/\s$/.test(run) ? " " : ""}`;
  };
  out = out.replace(/\b(FROM|TO|BY|FRM)(\s*:\s*|\s+)((?:\[(?:acct|phone|email|card|ref|address)\]\s*)*)((?:[A-Za-z][A-Za-z'.]*\s*){1,4})/gi, maskAfter);
  // "Transfer Ngozi Chukwu": a name straight after the transfer word (not "TRF FROM …", handled above).
  out = out.replace(/\b(TRANSFER|TRF|TRSF)(\s*:\s*|\s+)((?:\[(?:acct|phone|email|card|ref|address)\]\s*)*)(?!(?:FROM|TO|BY|FRM|FOR|OF)\b)((?:[A-Za-z][A-Za-z'.]*\s*){1,4})/gi, maskAfter);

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

  // A name after a dash or comma: "Payment for logo - Chinedu Okafor", "OKAFOR, CHINEDU EMEKA".
  // One narration names one sender: once a name is masked, the other parts say what the money was for.
  if (!out.includes("[NAME]")) out = out
    .split(/(\s[-–—]\s|,\s*|:\s+)/)
    .map((seg, i) => {
      if (i % 2 === 1) return seg;
      const w = seg.trim().split(/\s+/).filter(Boolean);
      return w.length >= 1 && w.length <= 4 && w.every((x) => isWord(x) && !known(x) && !FAMILY.has(bare(x))) && !w.some(isBusiness)
        ? seg.replace(seg.trim(), "[NAME]")
        : seg;
    })
    .join("");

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
  // Cut long text before the patterns run: a narration is never longer than this, and it keeps the work small.
  const scrubbed = narration
    .slice(0, 500)
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email]")
    // Spelled-out emails: "ada [at] gmail dot com", "ada (at) yahoo (dot) com", "ada at gmail dot com".
    .replace(/[\w.+-]+\s*(?:\[at\]|\(at\)|\sat\s)\s*[\w-]+\s*(?:\.|\[dot\]|\(dot\)|\sdot\s)\s*[a-z]{2,}(?:\s*(?:\.|\[dot\]|\(dot\)|\sdot\s)\s*[a-z]{2,})?/gi, "[email]")
    // Street addresses: "12 Adeola Odeku Street", "5, Bode Thomas St".
    .replace(/\b\d{1,5}[a-z]?,?\s+(?:[A-Za-z][A-Za-z'.-]*\s+){1,4}(?:STREET|ST|ROAD|RD|AVENUE|AVE|CLOSE|CRESCENT|CRES|WAY|LANE|DRIVE|DR|ESTATE|STR)\b\.?/gi, "[address]")
    // Full card numbers in groups: "5399 8312 3456 7890", "5399-8312-3456-7890".
    .replace(/\b\d{4}(?:[\s-]\d{4}){2}[\s-]\d{1,7}\b/g, "[card]")
    // Cards: "5399 **** **** 1234", "539983******1234". Then masked accounts: "01******89".
    .replace(/\b\d{4,6}[\s-]?(?:\*{2,}[\s-]?){1,3}\d{4}\b/g, "[card]")
    .replace(/(?:\b\d{2,4})?(?:\*{2,}[\s-]?){1,3}\d{2,4}\b/g, "[acct]")
    // Phones with or without 0 or +234, split by spaces, dots or dashes.
    .replace(/(?:\+?234[\s.-]?|\b0|\b)[789][01]\d[\s.-]?\d{3}[\s.-]?\d{4}\b/g, "[phone]")
    // Phones in other groupings: "0803 1234 567", "0803-1234-567".
    .replace(/(?:\+?234[\s.-]?|\b0)[789][01]\d[\s.-]?\d{4}[\s.-]?\d{3}\b/g, "[phone]")
    // Account numbers written in groups: "0123-456-789", "0123 456 789", "01234 56789".
    .replace(/\b\d{3,4}[\s-]\d{3}[\s-]\d{3,4}\b/g, "[acct]")
    .replace(/\b\d{5}[\s-]\d{5}\b/g, "[acct]")
    // Any other run of 10+ digits broken by spaces or dashes.
    .replace(/\b\d(?:[\s-]?\d){9,}\b/g, "[acct]")
    .replace(/\b\d{10}\b/g, "[acct]")
    .replace(/\b(?=[A-Z0-9]*\d)[A-Z0-9]{14,}\b/gi, "[ref]")
    .replace(/\b\d{11,}\b/g, "[ref]");
  return maskNames(scrubbed).replace(/\s+/g, " ").trim().slice(0, 160);
}
