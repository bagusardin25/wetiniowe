/** Translate function with {slot} filling, as components/i18n provides it. */
type Translate = (en: string, vars?: Record<string, string | number>) => string;

// Parser warnings are built in lib/ (no React there); each pattern maps one back to a translatable sentence.
const WARNINGS: [RegExp, string, string[]][] = [
  [/^We kept the (\d+) inflows from (\d{4}) and set aside (\d+) from other years\.$/, "We kept the {kept} inflows from {year} and set aside {other} from other years.", ["kept", "year", "other"]],
  [/^This statement has no (\d{4}) transactions\. The estimate below uses them anyway\.$/, "This statement has no {year} transactions. The estimate below uses them anyway.", ["year"]],
  [/^We read (\d+) of (\d+) alerts\. Check the others look like bank alerts\.$/, "We read {read} of {n} alerts. Check the others look like bank alerts.", ["read", "n"]],
  [/^1 line was already in another statement \(the dates overlap\), so it is counted once\.$/, "1 line was already in another statement (the dates overlap), so it is counted once.", []],
  [/^(\d+) lines were already in another statement \(the dates overlap\), so they are counted once\.$/, "{n} lines were already in another statement (the dates overlap), so they are counted once.", ["n"]],
  [/^Converted (.+)\.$/, "Converted {what}.", ["what"]],
  [/^We skipped (\d+) alerts you pasted twice\.$/, "We skipped {n} alerts you pasted twice.", ["n"]],
];

/** A parser warning or upload error in the chosen language. */
export function warningFor(w: string, t: Translate): string {
  for (const [re, en, keys] of WARNINGS) {
    const m = w.match(re);
    if (m) return t(en, Object.fromEntries(keys.map((k, i) => [k, m[i + 1]])));
  }
  return t(w);
}

