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

export default function Myths() {
  return (
    <section aria-labelledby="myths" className="mt-12">
      <h2 id="myths" className="scroll-mt-6 font-display text-2xl font-bold">
        Wetin be true?
      </h2>
      <ul className="mt-4 grid gap-3 lg:grid-cols-2">
        {MYTHS.map((m) => (
          <li key={m.myth} className="rounded-2xl border-2 border-ink/10 bg-receipt p-4">
            <p className="flex items-start gap-3">
              <span className="stamp mt-0.5 text-stamp">Myth</span>
              <span className="font-semibold line-through decoration-stamp/60 decoration-2">{m.myth}</span>
            </p>
            <p className="mt-3 flex items-start gap-3">
              <span className="stamp mt-0.5 text-naira">Fact</span>
              <span className="text-ink-2">
                {m.fact}{" "}
                <a href={m.source.href} target="_blank" rel="noreferrer" className="whitespace-nowrap text-sm text-ink-3 underline">
                  {m.source.label}
                </a>
              </span>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
