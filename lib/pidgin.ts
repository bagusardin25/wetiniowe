// Nigerian Pidgin for the main flow. Keys are the English text exactly as the UI writes it;
// anything missing here stays in English. Tax words (income, relief, PAYE, band) stay as they are.
export const PIDGIN: Record<string, string> = {
  // Landing
  "How it works": "How e dey work",
  "File your 2026 tax by 31 March 2027": "File your 2026 tax before 31 March 2027",
  "{days} days left to file your 2026 tax": "{days} days remain to file your 2026 tax",
  "Since January, people dey fear say every transfer go get tax. It won't. Drop your bank statement and see which money Nigeria's new tax law actually counts, and what you owe for 2026.":
    "Since January, people dey fear say every transfer go get tax. E no be like that. Drop your bank statement make you see which money Nigeria new tax law dey really count, and wetin you owe for 2026.",
  "new tax law in force": "new tax law don start",
  "first slice taxed at 0%": "first part na 0% tax",
  "first returns due": "first filing deadline",
  "Try a sample statement": "Try sample statement",
  "{amount} came in · {n} inflows": "{amount} enter · {n} inflows",
  "Product designer, paid via Upwork": "Product designer, Upwork dey pay am",
  "Backend developer, remote salary in dollars": "Backend developer, remote salary for dollars",
  "Content creator with brand deals": "Content creator wey get brand deals",
  "Stays in your browser": "E dey your browser only",
  "Sources cited": "We show our sources",
  "Add your statements": "Bring your statements",
  "Upload the PDF, Excel or CSV statement from each bank app, or paste your alerts. Transfers between your own accounts are matched.":
    "Upload the PDF, Excel or CSV statement from each bank app, or paste your alerts. We go match transfers between your own accounts.",
  "Sort what came in": "Sort wetin enter",
  "Rules stamp each inflow as income or not income; AI suggests the unclear ones. Tap to change any stamp.":
    "Rules go stamp each inflow as income or no be income; AI go suggest for the ones wey no clear. Tap to change any stamp.",
  "Get your tax receipt": "Collect your tax receipt",
  "Rent, pension and work costs are found in your money out. 2026 bands applied, plus what to set aside and how to file.":
    "We find rent, pension and work costs for the money wey comot. 2026 bands apply, plus how much to keep aside and how to file.",
  "Pick up where you stopped": "Continue from where you stop",
  "{name}'s sample statement": "{name} sample statement",
  "Your pasted alerts": "The alerts wey you paste",
  "{n} lines sorted": "{n} lines don sort",
  "kept on this phone": "e dey this phone",
  "Forget it": "Forget am",

  // Add statement
  "Add another account": "Add your other account",
  "Add your statement": "Bring your statement",
  "Add the statement from your other bank or app. When money left one of your accounts and landed in another, we match the two so the same naira isn't counted twice.":
    "Add the statement from your other bank or app. When money comot from one of your accounts enter another one, we go match the two, so the same naira no go count two times.",
  "Already added:": "You don add:",
  "You already added this statement.": "You don add this statement before.",
  "Reading…": "E dey read…",
  "Choose your statement (.pdf, .xlsx or .csv)": "Pick your statement (.pdf, .xlsx or .csv)",
  "How do I get my statement?": "How I go take get my statement?",
  "Tolu's GTBank-style PDF + Kuda-style CSV: see the money moved between them matched, and rent, pension and work costs found.":
    "Tolu GTBank-style PDF + Kuda-style CSV: see as the money wey move between them match, and as rent, pension and work costs show.",
  "No statement handy? Open a sample PDF": "Statement no dey your hand? Open sample PDF",
  "Shaped like real bank exports: several pages, charges and levies, narrations that wrap.":
    "E resemble real bank export: plenty pages, charges and levies, narration wey enter second line.",
  "Read my alerts": "Check my alerts",
  "One alert per line, or leave a blank line between alerts. Debit alerts are read for rent, pension and work costs.":
    "One alert for each line, or leave empty line between alerts. We go read debit alerts for rent, pension and work costs.",
  "Your statement (and its PDF password) is read in this browser tab. It is never uploaded. Only unclear narrations, with account and phone numbers removed, may be sent for an AI suggestion.":
    "We dey read your statement (and the PDF password) inside this browser tab only. We no dey upload am. Na only narration wey no clear, with account and phone numbers removed, fit go AI for suggestion.",
  "We couldn't load that sample. Check your connection and try again.": "We no fit load that sample. Check your network, then try again.",

  // Sort
  "Came in": "Wetin enter",
  "Counts as income": "Na income",
  "not income": "no be income",
  unsure: "not sure",
  "all sorted": "everything don sort",
  "Is this income?": "This one na income?",
  "It's income": "Na income",
  "Not income": "No be income",
  "Marked as {label}.": "We don mark am as {label}.",
  "1 line from {label} marked as {category}.": "1 line from {label} don mark as {category}.",
  "{n} lines from {label} marked as {category}.": "{n} lines from {label} don mark as {category}.",
  "Applied to 1 similar line.": "E don apply to 1 line wey resemble am.",
  "Applied to {n} similar lines.": "E don apply to {n} lines wey resemble am.",
  "Apply to {n} similar": "Do am for {n} wey resemble",
  Dismiss: "Close",
  "1 unanswered line counts as income to be safe.": "1 line wey you never answer go count as income, to dey safe.",
  "{n} unanswered lines count as income to be safe.": "{n} lines wey you never answer go count as income, to dey safe.",
  "All sorted. Next, your reliefs.": "Everything don sort. Next na your reliefs.",
  "Got paid into OPay, Kuda or Grey too? Add it. Transfers between your accounts get matched.":
    "Dem pay you for OPay, Kuda or Grey too? Add am. Transfers between your accounts go match.",
  "Pasted alerts": "Alerts wey you paste",
  "1 transfer between your own accounts matched and stamped not income, so it isn't counted twice.":
    "1 transfer between your own accounts don match. We stamp am say e no be income, so e no go count two times.",
  "{n} transfers between your own accounts matched and stamped not income, so they aren't counted twice.":
    "{n} transfers between your own accounts don match. We stamp dem say dem no be income, so dem no go count two times.",
  "Asking AI about the unclear lines…": "We dey ask AI about the lines wey no clear…",
  "AI suggestions are unavailable right now. Please answer the \"Ask me\" lines yourself.":
    "AI suggestion no dey work right now. Abeg answer the \"Ask me\" lines yourself.",
  "By sender": "By who send am",
  "{n} senders · change a whole group at once": "{n} senders · change the whole group one time",
  "Tap any line to see why or change its stamp.": "Tap any line to see why, or to change im stamp.",
  "All sorted. Nothing left to confirm.": "Everything don sort. Nothing remain to confirm.",
  "Nothing here.": "Nothing dey here.",
  "Your call": "Your choice",
  "AI checking": "AI dey check",
  Mixed: "Mix",
  "All income": "All na income",
  "All not income": "All no be income",
  "Hide lines": "Hide the lines",
  "Show lines": "Show the lines",
  "Only money you earned is income. Family support, money moved between your own accounts, refunds, loans and ajo payouts are not.":
    "Na only money wey you work for be income. Family support, money wey move between your own accounts, refunds, loans and ajo payouts no be income.",
  "Matches the {amount} that left your {account} account on {date}. Money moved between your own accounts isn't income.":
    "E match the {amount} wey comot from your {account} account on {date}. Money wey move between your own accounts no be income.",

  // Reasons
  "Work platform payout": "Payout from work platform",
  "Family support / gift": "Family help / gift",
  "Your own money moved": "Your own money wey move",
  "\"Gift\" from a business": "\"Gift\" from business",
  "Not sure yet": "We never sure",

  // Rule explanations
  "A refund or reversal gives back your own money. It isn't new income.": "Refund or reversal na your own money wey dem return. E no be new income.",
  "Borrowed money has to be paid back, so it isn't income.": "Money wey you borrow, you go pay am back, so e no be income.",
  "An ajo payout returns what you contributed. It isn't income.": "Ajo payout na wetin you contribute wey dem return give you. E no be income.",
  "Money moved between your own accounts or savings apps is counted once, when it was first earned.":
    "Money wey you move between your own accounts or savings apps, we count am once: when you first earn am.",
  "A payout from a work platform is money you earned.": "Payout from work platform na money wey you work for.",
  "Salary or allowance from work is employment income.": "Salary or allowance from work na employment income.",
  "Payouts from creator platforms, gigs or card settlements are earnings.": "Payout from creator platforms, gigs or card settlement na money wey you earn.",
  "Narration says this paid for work, so it counts as income.": "The narration talk say na payment for work, so e count as income.",
  "Family support or a personal gift is generally not income: tax is on what you earn, not on money moving.":
    "Family support or personal gift no be income: na wetin you earn dem dey tax, no be money wey dey move.",
  "\"Gift\" here looks like the sender's name, not a present. Was this for work, or personal?":
    "\"Gift\" for here be like the person name, no be present. Na for work, or personal?",
  "Says \"gift\" but comes from a business. Writing \"gift\" doesn't change what a payment is for. Did they pay you for work?":
    "E write \"gift\" but na business send am. To write \"gift\" no dey change wetin the payment be. Dem pay you for work?",
  "Money from a registered business is usually payment for work or goods.": "Money from registered business normally na payment for work or goods.",
  "We can't tell from the narration alone. Was this for work, or personal?": "We no fit know from the narration alone. Na for work, or personal?",

  // Reliefs
  "Found in your money out": "We find am for the money wey comot",
  "We read what left your account and filled in these reliefs. Untick anything that isn't right.":
    "We read wetin comot from your account and fill these reliefs. Untick anything wey no correct.",
  "in reliefs": "for reliefs",
  "projected to 12 months": "we stretch am to 12 months",
  "Rent for the home you live in. Keep the receipt or tenancy agreement.": "Rent for the house wey you dey live. Keep the receipt or tenancy agreement.",
  "Contributions to your RSA or micro pension.": "Wetin you contribute to your RSA or micro pension.",
  "Only contributions under the national health insurance scheme count.": "Na only contribution under the national health insurance scheme dey count.",
  "Only if it was wholly and exclusively for your work. Untick anything personal.": "Only if e be wholly and exclusively for your work. Untick anything wey be personal.",
  "Where do you live?": "Where you dey live?",
  "You file with the revenue service of your state.": "Na your state revenue service you go file with.",
  "Rent you pay": "Rent wey you dey pay",
  "Tenants only (homeowners don't qualify). Rent relief is 20% of rent paid, up to ₦500,000":
    "Na only tenants (if na your own house, e no apply). Rent relief na 20% of the rent you pay, reach ₦500,000",
  "Keep your receipt or tenancy agreement.": "Keep your receipt or tenancy agreement well.",
  "Work costs (optional)": "Work costs (if you get)",
  "Only costs spent wholly and exclusively on earning this income: data for work, software, coworking, a work laptop.":
    "Only money wey you spend wholly and exclusively to make this income: data for work, software, coworking, work laptop.",
  "I pay into a pension (RSA)": "I dey pay into pension (RSA)",
  "Contributions under the national pension scheme reduce your tax.": "Pension wey you contribute under the national scheme go reduce your tax.",
  "Pension contributions": "Pension wey you contribute",
  "More reliefs (NHF, NHIS, life insurance, home loan)": "Other reliefs (NHF, NHIS, life insurance, house loan)",
  "Interest on a loan for the home you live in": "Interest on loan for the house wey you dey live",
  "You entered both rent and home-loan interest. Under the Nigeria Tax Act 2025, rent relief is for tenants only — keep the one that applies to where you live.":
    "You put both rent and house-loan interest. For Nigeria Tax Act 2025, rent relief na only for tenants — keep the one wey match where you dey live.",
  "Your statement covers": "Your statement cover",
  "Project it to a full year (× 12 / {months})": "Stretch am to full year (× 12 / {months})",
  "Print my tax receipt": "Bring my tax receipt",

  // Receipt
  "{name}'s statement is made up for this demo.": "{name} statement na make-believe for this demo.",
  "These statements are made up for this demo.": "These statements na make-believe for this demo.",
  "This statement is made up for this demo.": "This statement na make-believe for this demo.",
  "Money that came in": "Money wey enter",
  "incl. {amount} you didn't confirm, counted to be safe": "including {amount} wey you never confirm, we count am to dey safe",
  "None added": "You never add any",
  "You owe ₦0, but you still need to file.": "You no owe anything, but you still need to file.",
  "of what came in counts.": "of wetin enter dey count.",
  "Your year, line by line": "How your year take waka",
  "Your tax-free ₦800k ran out on {date}.": "Your tax-free ₦800k finish on {date}.",
  "{who}'s tax-free ₦800k ran out on {date}.": "{who} tax-free ₦800k finish on {date}.",
  "You stayed under the tax-free ₦800k all year.": "You no pass the tax-free ₦800k this whole year.",
  "{who} stayed under the tax-free ₦800k all year.": "{who} no pass the tax-free ₦800k this whole year.",
  "₦800k at 0% plus {reliefs} of reliefs: tax starts once {total} has come in.": "₦800k for 0% plus {reliefs} reliefs: tax go start once {total} don enter.",
  "Tax starts once ₦800k has come in.": "Tax go start once ₦800k don enter.",
  "After that, each extra ₦1,000 cost ₦150.": "After that one, every extra ₦1,000 carry ₦150 tax.",
  "From {date}, the 18% band.": "From {date}, na 18% band.",
  "Chart: counted income grows to {total} over the year; the tax-free level is {level}.":
    "Chart: the income wey count grow reach {total} for the year; the tax-free level na {level}.",
  "From the {n} months in your statement, before projecting to a full year.": "Na from the {n} months wey dey your statement, before we stretch am to full year.",
  "What if": "If e be say",
  "More work comes in before 31 December?": "More work come before 31 December?",
  "You keep": "Wetin you keep",
  "Your next ₦1,000 is taxed at {rate}. Slide to try a bigger year.": "Your next ₦1,000 go carry {rate} tax. Slide am make you try bigger year.",
  "The \"every transfer is taxed\" myth": "The \"every transfer get tax\" lie",
  "Would have cost you": "For don cost you",
  "Would have cost {who}": "For don cost {who}",
  "Everything that came in is income, so the myth changes nothing here.": "Everything wey enter na income, so the lie no change anything here.",
  "If every naira that came in was taxed": "If dem tax every naira wey enter",
  "What the law actually counts": "Wetin the law really count",
  "Same reliefs on both sides. The only difference is sorting income from money that just moved.":
    "Same reliefs for both sides. The only difference na to separate income from money wey just move.",
  "Making your card…": "We dey make your card…",
  "Copy the figures your tax form asks for": "Copy the figures wey your tax form dey ask for",
  Copied: "E don copy",
  "Add 31 March 2027 to your calendar, with reminders": "Put 31 March 2027 for your calendar, with reminders",
  "Every line with its label and reason, as a spreadsheet": "Every line with im label and reason, for spreadsheet",
  "Hide my amounts on the card": "Hide my amounts for the card",
  "Figures copied": "Figures don copy",
  "Keep my sorting on this phone": "Keep my sorting for this phone",
  "Saved in this browser only, never uploaded. Come back before 31 March and carry on. Start over to delete it.":
    "E go stay for this browser only, we no go upload am. Come back before 31 March and continue. Start again to delete am.",
  "Confirm your Tax ID with {irs}.": "Make sure say you get Tax ID with {irs}.",
  "Keep proof: rent receipt or tenancy agreement, pension statements, invoices and platform payout reports.":
    "Keep your evidence: rent receipt or tenancy agreement, pension statements, invoices and platform payout reports.",
  "File your {year} self-assessment return with {irs} by 31 March 2027, even if you owe ₦0.":
    "File your {year} self-assessment return with {irs} before 31 March 2027, even if you no owe anything.",
  "Nothing to pay this year. Check again if your income grows.": "Nothing to pay this year. Check again if your money increase.",
  "Paid in USD/GBP? Earnings still sitting in Payoneer, Grey, or Wise wallets count too (converted at the official CBN rate on the date received). Add that wallet's statement as another account, and the withdrawals to your bank are matched instead of counted twice.":
    "Dem pay you for USD/GBP? Money wey still dey your Payoneer, Grey or Wise wallet still count (convert am with the official CBN rate for the day e enter). Add that wallet statement as another account, and the money wey you withdraw go your bank go match, instead of to count two times.",
  "Estimate only, not tax advice. Bands and reliefs from": "Na estimate, no be tax advice. Bands and reliefs from",
  "(reviewed 29 May 2026). The government has said a finance law will correct errors in the new acts, so check again before you file.":
    "(dem check am 29 May 2026). Government don talk say finance law go correct mistakes for the new acts, so check again before you file.",
  "Start over": "Start again",
  "Edit reliefs": "Change reliefs",

  // PAYE, rent and saving to the deadline
  "Looks like rent — is it?": "E be like rent — na rent?",
  "Did your employer already take tax (PAYE) from this salary?": "Your office don already remove tax (PAYE) from this salary?",
  "We found 1 salary payment ({amount}).": "We see 1 salary payment ({amount}).",
  "We found {n} salary payments ({amount}).": "We see {n} salary payments ({amount}).",
  "Tax your employer already paid for you is taken off what you still owe.": "Tax wey your office don pay for you, we go remove am from wetin you still owe.",
  "Yes, PAYE was taken": "Yes, dem don remove PAYE",
  "No / not sure": "No / I no sure",
  "PAYE taken in 2026": "PAYE wey dem remove for 2026",
  "Our estimate from the salary that landed: {amount}. Use the total on your payslips if you have them.":
    "Our estimate from the salary wey land: {amount}. If you get your payslips, use the total wey dey there.",
  "Nothing is taken off. Paid by a company abroad? They usually don't take Nigerian PAYE, so No is right.":
    "We no remove anything. Na company abroad dey pay you? Dem no dey usually remove Nigerian PAYE, so No na the correct answer.",
  "Not answered yet: we take nothing off, to be safe.": "You never answer: we no remove anything, to dey safe.",
  "Tax your employer already took from your salary (PAYE)": "Tax wey your office don remove from your salary (PAYE)",
  "From your payslips. It is added back to your income and taken off what you still owe.":
    "From your payslips. We go add am back to your income, then remove am from wetin you still owe.",
  "Already taken as PAYE": "Dem don take am as PAYE",
  "Left to pay for {year}": "Wetin remain to pay for {year}",
  "PAYE covered it, with {amount} to spare: you may get that back when you file.": "PAYE don cover am, plus {amount} extra: you fit collect that one back when you file.",
  "PAYE covered it. You still need to file.": "PAYE don cover am. You still need to file.",
  "Set aside": "Keep aside",
  "{n} months to 31 Mar": "{n} months remain till 31 Mar",
  "The deadline has passed: pay it as soon as you can.": "Deadline don pass: pay am as soon as you fit.",
  "Pay it all this month, before 31 March.": "Pay everything this month, before 31 March.",
  "Set aside {month} a month for the {n} months left ({from} – {to}).": "Dey keep {month} aside every month for the {n} months wey remain ({from} – {to}).",
  "Pay {tax} by 31 March 2027.": "Pay {tax} before 31 March 2027.",
  "Your top band would be {rate}, so set aside {month} a month until 31 March instead.": "Your top band go be {rate}, so dey keep {month} aside every month till 31 March instead.",
  "Your top band would be {rate}.": "Your top band go be {rate}.",

  // Sorting machine and stamps
  "Sorting your statement…": "We dey sort your statement…",
  "Done. Opening your sorted list.": "E don finish. We dey open your sorted list.",
  "Reading {n} lines from your statement": "We dey read {n} lines from your statement",
  "Reading {n} lines from {a} statements": "We dey read {n} lines from {a} statements",
  "Matching transfers between your accounts": "We dey match transfers between your accounts",
  "{n} matched": "{n} don match",
  "Stamping each line with Nigerian tax rules": "We dey stamp each line with Nigerian tax rules",
  "Looking for rent, pension and work costs in money out": "We dey find rent, pension and work costs for the money wey comot",
  "{n} found": "{n} dey",
  "Sending {n} unclear lines to AI, numbers removed": "We dey send {n} lines wey no clear to AI, without numbers",
  "Nothing unclear left for AI": "Nothing wey no clear remain for AI",
  Skip: "Skip am",
  Sorted: "E don sort",
};
