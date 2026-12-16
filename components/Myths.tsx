const MYTHS = [
  {
    myth: "Every bank transfer will be taxed.",
    fact: "Tax is on income, not on money moving. Transfers from family or between your own accounts are not income, whatever a bank reports.",
    sources: [{ label: "NRS chairman via allAfrica", href: "https://allafrica.com/stories/202601060275.html" }],
  },
  {
    myth: "Write \"gift\" on it and it's tax-free.",
    fact: "What counts is what the money is for. A client payment labelled \"gift\" is still income.",
    sources: [{ label: "ICIR", href: "https://www.icirnigeria.org/nigerians-are-writing-gift-on-bank-transfers-to-evade-tax-why-it-wont-work/" }],
  },
  {
    myth: "If I earn small, I don't need to file.",
    fact: "The first ₦800,000 is taxed at 0%, but you still file a return by 31 March, even when you owe nothing.",
    sources: [{ label: "PwC", href: "https://taxsummaries.pwc.com/nigeria/individual/tax-administration" }],
  },
  {
    myth: "Dollar income from abroad is outside Nigerian tax.",
    fact: "Nigerian residents are taxed on worldwide income, including freelance earnings kept in USD wallets, with credit for foreign tax already paid. Convert it at the official CBN rate for the period, not a parallel or app rate.",
    sources: [
      { label: "PwC", href: "https://taxsummaries.pwc.com/nigeria/individual/taxes-on-personal-income" },
      { label: "Techpoint", href: "https://techpoint.africa/guide/remote-tech-tax-nigeria/" },
    ],
  },
];

import type { CSSProperties } from "react";
import { useT } from "./i18n";
import { Reveal } from "./Reveal";

const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;

export default function Myths() {
  const { t } = useT();
  return (
    <section aria-labelledby="myths" className="mt-12">
      <Reveal>
        <h2 id="myths" className="scroll-mt-6 font-display text-2xl font-bold">
          {t("Myth or fact?")}
        </h2>
      </Reveal>
      <ul className="mt-4 grid gap-3 lg:grid-cols-2">
        {MYTHS.map((m, i) => (
          <Reveal as="li" key={m.myth} i={i % 2} base={60} className="rounded-2xl border-2 border-ink/10 bg-receipt p-4">
            {/* The myth gets stamped, then crossed out by hand, then the fact is stamped. */}
            <p className="flex items-start gap-3">
              <span className="stamp stamp-in mt-0.5 text-stamp" style={delay(260)}>
                {t("Myth")}
              </span>
              <span className="font-semibold">
                <span className="strike-draw" style={delay(520)}>
                  {t(m.myth)}
                </span>
              </span>
            </p>
            <p className="mt-3 flex items-start gap-3">
              <span className="stamp stamp-in mt-0.5 text-naira" style={delay(900)}>
                {t("Fact")}
              </span>
              <span className="text-ink-2">
                {t(m.fact)}{" "}
                {m.sources.map((s, k) => (
                  <span key={s.href}>
                    {k > 0 && " · "}
                    <a href={s.href} target="_blank" rel="noreferrer" className="whitespace-nowrap text-sm text-ink-3 underline">
                      {s.label}
                    </a>
                  </span>
                ))}
              </span>
            </p>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}
