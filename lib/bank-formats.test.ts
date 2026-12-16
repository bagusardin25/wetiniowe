import { describe, expect, it } from "vitest";
import { parseAlerts, parseStatementCSV } from "./parse";

/**
 * Column layouts and alert wordings as Nigerian banks and wallets print them, so a judge who
 * downloads their own statement or copies their own SMS alerts gets the same result as the samples.
 * Rows are invented; only the layout (header names, date style, amount style, preamble) follows the bank.
 */

type Layout = { bank: string; csv: string; credits: number[]; debits: number[] };

const LAYOUTS: Layout[] = [
  {
    bank: "GTBank (GTCO) internet banking export",
    csv: [
      "Customer Statement,,,,,,,",
      "Account Name: ADEBAYO TOLUWALOPE,,,,,,,",
      "Period: 01-Jan-2026 to 15-Dec-2026,,,,,,,",
      "Trans. Date,Reference,Value. Date,Debits,Credits,Balance,Originating Branch,Remarks",
      "05-Jan-2026,'000013260105,05-Jan-2026,,\"250,000.00\",\"312,450.10\",E-CHANNELS,TRANSFER FROM UPWORK GLOBAL VIA PAYONEER",
      "07-Jan-2026,'000013260107,07-Jan-2026,\"52.50\",,\"312,397.60\",E-CHANNELS,ELECTRONIC MONEY TRANSFER LEVY",
      "09-Jan-2026,'000013260109,09-Jan-2026,\"40,000.00\",,\"272,397.60\",E-CHANNELS,NIP TRANSFER TO IKEJA ELECTRIC",
    ].join("\n"),
    credits: [250_000],
    debits: [52.5, 40_000],
  },
  {
    bank: "Access Bank",
    csv: [
      "Posted Date,Value Date,Description,Debit,Credit,Balance",
      "06/01/2026,06/01/2026,NIP/TRF FROM CHIOMA OKAFOR/LOGO DESIGN BALANCE,,75000.00,80250.00",
      "08/01/2026,08/01/2026,POS PURCHASE SHOPRITE LEKKI,12500.00,,67750.00",
    ].join("\n"),
    credits: [75_000],
    debits: [12_500],
  },
  {
    bank: "Zenith Bank",
    csv: [
      "DATE POSTED,VALUE DATE,DESCRIPTION,DEBIT,CREDIT,BALANCE",
      "12-JAN-26,12-JAN-26,TRANSFER FROM FIVERR INTL VIA GREY,0.00,\"180,000.00\",\"190,000.00\"",
      "13-JAN-26,13-JAN-26,AIRTIME MTN 0803XXXX123,\"2,000.00\",0.00,\"188,000.00\"",
    ].join("\n"),
    credits: [180_000],
    debits: [2_000],
  },
  {
    bank: "First Bank",
    csv: [
      "TransDate,Reference,Narration,ValueDate,Deposits,Withdrawals,Balance",
      "15/01/2026 09:14:22,FT26015ABCD,TRF FROM EMEKA NWOSU FOR WEBSITE BUILD,15/01/2026,\"300,000.00\",,\"420,000.00\"",
      "16/01/2026 18:02:10,FT26016WXYZ,ATM WDL FBN AWOLOWO RD,16/01/2026,,\"20,000.00\",\"400,000.00\"",
    ].join("\n"),
    credits: [300_000],
    debits: [20_000],
  },
  {
    bank: "UBA",
    csv: [
      "Tran Date,Value Date,Narration,Chq. No,Debit,Credit,Balance",
      "20-Jan-2026,20-Jan-2026,NIP CR/MOBILE/AMAKA EZE/PHOTO SHOOT DEPOSIT,,,\"45,000.00\",\"95,000.00\"",
      "21-Jan-2026,21-Jan-2026,SMS ALERT CHARGES,,\"40.00\",,\"94,960.00\"",
    ].join("\n"),
    credits: [45_000],
    debits: [40],
  },
  {
    bank: "OPay wallet",
    csv: [
      "Wallet Account Statement",
      "Trans. Time,Value Date,Description,Debit/Credit(₦),Balance After(₦),Channel,Transaction Reference",
      "22 Jan 2026 10:15:33,22 Jan 2026,Transfer from IBRAHIM MUSA,\"+15,000.00\",\"20,100.00\",Mobile,250122101533",
      "22 Jan 2026 19:40:02,22 Jan 2026,Airtime,-500.00,\"19,600.00\",Mobile,250122194002",
    ].join("\n"),
    credits: [15_000],
    debits: [500],
  },
  {
    bank: "Kuda",
    csv: [
      "Date/Time,Money In,Money out,Category,To / From,Description,Balance",
      "2026-01-25 08:00:00,\"₦60,000.00\",,inward_transfer,SEUN BAKARE,thumbnail designs x4,\"₦70,000.00\"",
      "2026-01-25 12:30:00,,\"₦3,500.00\",bills,DSTV,DStv Compact,\"₦66,500.00\"",
    ].join("\n"),
    credits: [60_000],
    debits: [3_500],
  },
  {
    bank: "Moniepoint",
    csv: [
      "Transaction Date,Narration,Reference,Debit,Credit,Balance",
      "2026-01-27T14:05:00,POS SALE - CARD ****5521,MPT-9921,,\"8,500.00\",\"58,500.00\"",
      "2026-01-28T09:00:00,Transfer to OGUNLEYE SUPPLIES,MPT-9934,\"25,000.00\",,\"33,500.00\"",
    ].join("\n"),
    credits: [8_500],
    debits: [25_000],
  },
  {
    bank: "PalmPay",
    csv: [
      "Transaction Date,Transaction Detail,Money In(NGN),Money Out(NGN),Balance(NGN),Transaction ID",
      "30/01/2026 11:11,Received from KEMI ADEYEMI,\"12,000.00\",,\"14,000.00\",PP2601301111",
      "30/01/2026 15:20,Electricity token IKEDC,,\"5,000.00\",\"9,000.00\",PP2601301520",
    ].join("\n"),
    credits: [12_000],
    debits: [5_000],
  },
  {
    bank: "Fidelity Bank",
    csv: [
      "Trans Date,Value Date,Reference,Narration,Debit,Credit,Balance",
      "02-Feb-2026,02-Feb-2026,FT2603300001,NIP FRM TUNDE AKANDE-COPYWRITING,,\"90,000.00\",\"100,000.00\"",
    ].join("\n"),
    credits: [90_000],
    debits: [],
  },
  {
    bank: "FCMB",
    csv: [
      "Txn Date,Val Date,Remarks,Debit,Credit,Balance",
      "03 Feb 2026,03 Feb 2026,INWARD TRF FROM DEEL INC,,\"420,000.00\",\"430,000.00\"",
    ].join("\n"),
    credits: [420_000],
    debits: [],
  },
  {
    bank: "Stanbic IBTC",
    csv: [
      "Posting Date,Value Date,Description,Money Out,Money In,Balance",
      "04/02/2026,04/02/2026,INTERBANK CREDIT - FROM YEMI ALADE PRODUCTIONS,,\"150,000.00\",\"160,000.00\"",
      "05/02/2026,05/02/2026,CARD PAYMENT - NETFLIX.COM,\"4,400.00\",,\"155,600.00\"",
    ].join("\n"),
    credits: [150_000],
    debits: [4_400],
  },
  {
    bank: "Wema / ALAT",
    csv: [
      "Transaction Date,Value Date,Description,Debit,Credit,Balance",
      "6-Feb-2026,6-Feb-2026,TRF FROM: NNEKA OBI|VIDEO EDIT,,\"55,000.00\",\"65,000.00\"",
    ].join("\n"),
    credits: [55_000],
    debits: [],
  },
  {
    bank: "Sterling Bank",
    csv: [
      "Trans Date;Value Date;Narration;Debit;Credit;Balance",
      "07.02.2026;07.02.2026;NIP TRANSFER FROM SOLA ADEWALE;;35000,00;45000,00",
    ].join("\n"),
    credits: [35_000],
    debits: [],
  },
];

describe("statement layouts from Nigerian banks and wallets", () => {
  for (const l of LAYOUTS) {
    it(`reads money in and money out from a ${l.bank} layout`, () => {
      const r = parseStatementCSV(l.csv);
      expect(r.warnings.filter((w) => /couldn't find/i.test(w))).toEqual([]);
      expect(r.txns.map((t) => t.amount)).toEqual(l.credits);
      expect(r.outflows.map((t) => t.amount)).toEqual(l.debits);
      for (const t of [...r.txns, ...r.outflows]) {
        expect(t.date).toMatch(/^2026-\d{2}-\d{2}$/);
        expect(t.narration).not.toBe("(no description)");
      }
    });
  }
});

type Alert = { bank: string; text: string; amount: number | null; date?: string; narration?: string };

const ALERTS: Alert[] = [
  {
    bank: "GTBank",
    text: "Acct: 01******89\nAmt: NGN50,000.00 CR\nDesc: TRANSFER FROM BOLA ADE/BRANDING DEPOSIT\nAvail Bal: NGN120,450.00\nDate: 2026-12-10 10:15 AM",
    amount: 50_000,
    date: "2026-12-10",
    narration: "TRANSFER FROM BOLA ADE/BRANDING DEPOSIT",
  },
  {
    bank: "Access Bank",
    text: "Credit\nAmt:NGN5,000.00\nAcc:012**456\nDesc:NIP/TRF FROM ZAINAB/LOGO\nDate:10/12/2026\nAvail Bal:NGN25,000.00",
    amount: 5_000,
    date: "2026-12-10",
    narration: "NIP/TRF FROM ZAINAB/LOGO",
  },
  {
    bank: "Zenith Bank",
    text: "Acct:22XXXXX01\nDT:11/12/2026 10:15:22\nCR Amt:75,000.00\nDesc:TRF FROM KUNLE ADE\nBal:180,000.00",
    amount: 75_000,
    date: "2026-12-11",
    narration: "TRF FROM KUNLE ADE",
  },
  {
    bank: "First Bank",
    text: "Txn: Credit\nAc: 30XXXX1234\nAmt: NGN30,000.00\nDes: TRF FROM DAPO OYE\nDate: 12-Dec-2026 09:41\nBal: NGN90,000.00",
    amount: 30_000,
    date: "2026-12-12",
    narration: "TRF FROM DAPO OYE",
  },
  {
    bank: "UBA",
    text: "Txn: Credit\nAc:20XXXX5678\nAmt:NGN18,500.00\nDes:NIP CR/IFEOMA/UGC VIDEO\nDate:12-Dec-2026 14:02\nBal:NGN40,000.00",
    amount: 18_500,
    date: "2026-12-12",
    narration: "NIP CR/IFEOMA/UGC VIDEO",
  },
  {
    bank: "Stanbic IBTC",
    text: "Your a/c ***1234 has been credited with NGN150,000.00 on 13-Dec-2026. Desc: INTERBANK CREDIT FROM YEMI. Avail Bal: NGN160,000.00",
    amount: 150_000,
    date: "2026-12-13",
    narration: "INTERBANK CREDIT FROM YEMI",
  },
  {
    bank: "Wema / ALAT",
    text: "Txn:CR\nAcct:023****890\nAmt:NGN22,000.00\nDesc:TRF FROM SADE BELLO\nDate:13/12/2026 08:30\nBal:NGN30,000.00",
    amount: 22_000,
    date: "2026-12-13",
    narration: "TRF FROM SADE BELLO",
  },
  {
    bank: "OPay push",
    text: "You've received ₦15,000.00 from IBRAHIM MUSA on 14 Dec 2026.",
    amount: 15_000,
    date: "2026-12-14",
    narration: "IBRAHIM MUSA",
  },
  {
    bank: "PalmPay push",
    text: "You have received NGN 12,000.00 from KEMI ADEYEMI. 14/12/2026 11:11",
    amount: 12_000,
    date: "2026-12-14",
    narration: "KEMI ADEYEMI",
  },
  {
    bank: "Kuda push",
    text: "You just got ₦60,000 from SEUN BAKARE - thumbnail designs. 15 Dec 2026",
    amount: 60_000,
    date: "2026-12-15",
    narration: "SEUN BAKARE - thumbnail designs",
  },
  {
    bank: "Moniepoint push",
    text: "Credit Alert! ₦8,500.00 from TOBI LAWAL has landed in your Moniepoint account. 15/12/2026",
    amount: 8_500,
    date: "2026-12-15",
    narration: "TOBI LAWAL",
  },
  {
    bank: "Zenith Bank (description before the amount)",
    text: "Acct:22XXXXX01\nDT:11/12/2026 09:02:10\nDesc:TRF FROM ACME LTD RETAINER\nCR Amt:350,000.00\nBal:400,000.00",
    amount: 350_000,
    date: "2026-12-11",
    narration: "TRF FROM ACME LTD RETAINER",
  },
  {
    bank: "UBA (no description line)",
    text: "Txn: Credit\nAcct:101XXXX234\nAmt:NGN20,000.00\nDate:12-Dec-2026 10:01\nBal:NGN90,000.00",
    amount: 20_000,
    date: "2026-12-12",
    narration: "(no description)",
  },
  {
    bank: "GTBank debit (skipped)",
    text: "Acct: 01******89\nAmt: NGN2,000.00 DR\nDesc: AIRTIME MTN\nAvail Bal: NGN118,450.00\nDate: 2026-12-10 11:00 AM",
    amount: null,
  },
];

describe("SMS and push alerts from Nigerian banks and wallets", () => {
  for (const a of ALERTS) {
    it(`reads a ${a.bank} alert`, () => {
      const r = parseAlerts(a.text);
      if (a.amount == null) {
        expect(r.txns).toHaveLength(0);
        expect(r.skippedDebits).toBe(1);
        return;
      }
      expect(r.txns).toHaveLength(1);
      expect(r.txns[0].amount).toBe(a.amount);
      if (a.date) expect(r.txns[0].date).toBe(a.date);
      // The description alone: no "Avail", "CR Amt:", account number or balance riding along.
      if (a.narration) expect(r.txns[0].narration).toBe(a.narration);
    });
  }

  it("reads a mixed paste of alerts from several banks in one go", () => {
    const text = ALERTS.map((a) => a.text).join("\n\n");
    const r = parseAlerts(text);
    expect(r.txns.map((t) => t.amount)).toEqual(ALERTS.filter((a) => a.amount != null).map((a) => a.amount));
  });
});

describe("pasted alerts: duplicates and bank footers", () => {
  const access = "Credit\nAmt:NGN85,000.00\nAcc:012**456\nDesc:NIP/TRF FROM ZAINAB/LOGO\nDate:10/12/2026 14:02\nAvail Bal:NGN125,000.00";

  it("counts an alert pasted twice once, and says so", () => {
    const r = parseAlerts(`${access}\n\n${access}`);
    expect(r.txns.map((t) => t.amount)).toEqual([85_000]);
    expect(r.warnings).toContain("We skipped 1 alert you pasted twice.");
    expect(r.warnings.some((w) => /We read/.test(w))).toBe(false);
  });

  it("keeps two real payments of the same amount from the same person (different balance)", () => {
    const second = access.replace("NGN125,000.00", "NGN210,000.00").replace("14:02", "16:40");
    expect(parseAlerts(`${access}\n\n${second}`).txns).toHaveLength(2);
  });

  it("drops USSD and safety footers from the description, and 'airtime' in them never makes a credit a debit", () => {
    const zenith =
      "Acct:22XXXXX01\nDT:11/12/2026 09:02:10\nDesc:TRF FROM KUNLE ADE\nCR Amt:75,000.00\nBal:180,000.00\nDial *966# for quick airtime/data purchase. Never disclose your PIN to anyone.";
    const r = parseAlerts(zenith);
    expect(r.txns).toHaveLength(1);
    expect(r.txns[0]).toMatchObject({ amount: 75_000, narration: "TRF FROM KUNLE ADE" });
  });
});
