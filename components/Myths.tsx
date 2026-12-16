const MYTHS = [
  {
    myth: "Every bank transfer will be taxed.",
    fact: "Tax is on income, not on money moving. Banks reporting high-value accounts to tax authorities is for visibility — transfers from family or between your own accounts are not taxed.",
    source: { label: "NRS chairman via allAfrica", href: "https://allafrica.com/stories/202601060275.html" },
  },
  {
    myth: "Write \"gift\" on it and it's tax-free.",
    fact: "What counts is what the money is for. A client payment labelled \"gift\" is still income.",
    source: {
      label: "ICIR",
      href: "https://www.icirnigeria.org/nigerians-are-writing-gift-on-bank-transfers-to-evade-tax-why-it-wont-work/",
    },
  },
  {
    myth: "If I earn small, I don't need to file.",
    fact: "The first ₦800,000 is taxed at 0%, but you still file a return by 31 March, even when you owe nothing.",
    source: { label: "PwC", href: "https://taxsummaries.pwc.com/nigeria/individual/tax-administration" },
  },
  {
    myth: "Dollar income from abroad is outside Nigerian tax.",
    fact: "Nigerian residents are taxed on worldwide income, converted at the CBN rate on the date received — including freelance earnings kept in USD wallets — with credit for foreign tax already paid.",
    source: { label: "PwC", href: "https://taxsummaries.pwc.com/nigeria/individual/taxes-on-personal-income" },
  },
];

import type { CSSProperties } from "react";
import { Reveal } from "./Reveal";

const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;

export default function Myths() {
  return (
    <section aria-labelledby="myths" className="mt-12">
      <Reveal>
        <h2 id="myths" className="scroll-mt-6 font-display text-2xl font-bold">
          Wetin be true?
        </h2>
      </Reveal>
      <ul className="mt-4 grid gap-3 lg:grid-cols-2">
        {MYTHS.map((m, i) => (
          <Reveal as="li" key={m.myth} i={i % 2} base={60} className="rounded-2xl border-2 border-ink/10 bg-receipt p-4">
            {/* The myth gets stamped, then crossed out by hand, then the fact is stamped. */}
            <p className="flex items-start gap-3">
              <span className="stamp stamp-in mt-0.5 text-stamp" style={delay(260)}>
                Myth
              </span>
              <span className="font-semibold">
                <span className="strike-draw" style={delay(520)}>
                  {m.myth}
                </span>
              </span>
            </p>
            <p className="mt-3 flex items-start gap-3">
              <span className="stamp stamp-in mt-0.5 text-naira" style={delay(900)}>
                Fact
              </span>
              <span className="text-ink-2">
                {m.fact}{" "}
                <a href={m.source.href} target="_blank" rel="noreferrer" className="whitespace-nowrap text-sm text-ink-3 underline">
                  {m.source.label}
                </a>
              </span>
            </p>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}
