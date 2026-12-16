/**
 * Strip account numbers, phone numbers, card/masked account fragments, emails
 * and long alphanumeric bank references from a narration before it leaves the browser.
 */
export function redactNarration(narration: string): string {
  return narration
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email]")
    .replace(/\+?234[\s-]?\d{3}[\s-]?\d{3}[\s-]?\d{4}/g, "[phone]")
    .replace(/\b0[789][01]\d[\s-]?\d{3}[\s-]?\d{4}\b/g, "[phone]")
    .replace(/\b\d{10}\b/g, "[acct]")
    .replace(/\b\d{2,4}\*+\d{2,4}\b/g, "[acct]")
    .replace(/\b(?=[A-Z0-9]*\d)[A-Z0-9]{14,}\b/gi, "[ref]")
    .replace(/\b\d{11,}\b/g, "[ref]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);
}
