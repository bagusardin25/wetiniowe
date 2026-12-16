// Held-out narrations: written for this eval after the prompt was frozen and
// before running the AI on them. None appear in the demo files, the samples or
// the prompt. Mix of Pidgin, abbreviations, shared bills, change, and bare names.

import type { Category } from "../lib/types";
import type { Expected } from "./ground-truth";

export interface HeldOut {
  narration: string;
  amount: number;
  expected: Expected;
  alsoOk?: Category[];
  why: string;
}

export const HELD_OUT: HeldOut[] = [
  { narration: "TRF/IFEOMA/BAL FOR CAKE ORDER", amount: 45000, expected: "income", why: "balance for a cake the user sold" },
  { narration: "NIP/OPAY/TUNDE/RENT CONTRIBUTION", amount: 150000, expected: "not_income", alsoOk: ["unsure"], why: "flatmate's share of rent" },
  { narration: "TRF FROM CHIOMA/FOR HAIR", amount: 25000, expected: "income", alsoOk: ["unsure"], why: "probably paying for hair styling" },
  { narration: "MOB/TOLU/ABEG USE AM BUY FOOD", amount: 10000, expected: "not_income", alsoOk: ["unsure"], why: "Pidgin: 'please use it to buy food' (gift)" },
  { narration: "NIP/GTB/PEACE/MY SHARE OF DSTV", amount: 7000, expected: "not_income", alsoOk: ["unsure"], why: "splitting a bill" },
  { narration: "TRF/AYO/TUTORIAL FEE JAMB MATHS", amount: 30000, expected: "income", why: "tutoring fee" },
  { narration: "TRF/SAMUEL/SORRY FOR LATE PAYMENT INV 14", amount: 120000, expected: "income", why: "late invoice payment" },
  { narration: "TRF/GRANDMA/SALLAH", amount: 20000, expected: "not_income", why: "festive gift from family" },
  { narration: "NIP/ACCESS/EMMANUEL ODUYA", amount: 60000, expected: "ask", why: "name only" },
  { narration: "TRF/CHIDI/YOUR CHANGE FROM MARKET", amount: 4500, expected: "not_income", alsoOk: ["unsure"], why: "the user's own change returned" },
  { narration: "INWARD TRF/ACME TECHNOLOGIES/CONTRACT DEC", amount: 600000, expected: "income", why: "contract payment from a company" },
  { narration: "TRF/MUSA/BALANCE FOR GENERATOR REPAIR", amount: 18000, expected: "income", why: "payment for a repair job" },
  { narration: "TRF/OGE/JOLLOF RICE TRAY X2", amount: 36000, expected: "income", why: "food sales" },
  { narration: "TRF/ADEWALE/FOR TRANSPORT TO LAGOS", amount: 15000, expected: "not_income", alsoOk: ["unsure"], why: "someone giving transport money" },
  { narration: "TRF/FEMI/OYA COLLECT YOUR MONEY", amount: 50000, expected: "not_income", alsoOk: ["unsure"], why: "Pidgin: repaying a debt" },
  { narration: "TRF/IYABO/BRIDAL MAKEUP DEPOSIT", amount: 80000, expected: "income", why: "deposit for a makeup job" },
  { narration: "NIP/KUDA/BLESSING", amount: 12000, expected: "ask", why: "name only" },
  { narration: "TRF/OBINNA/LOGO REVISIONS FINAL", amount: 40000, expected: "income", why: "design work" },
  { narration: "TRF/BABA/FOR YOUR BIRTHDAY SHOPPING", amount: 50000, expected: "not_income", why: "birthday gift" },
  { narration: "TRF/ZAINAB/2 BAGS OF RICE", amount: 140000, expected: "income", alsoOk: ["unsure"], why: "probably goods sold" },
  { narration: "MOB/PASTOR JOHN/SEED OF FAITH", amount: 10000, expected: "not_income", alsoOk: ["unsure"], why: "a gift, not payment for work" },
  { narration: "TRF/KAYODE/DATA SUB REFUND", amount: 3000, expected: "not_income", why: "refund" },
  { narration: "TRF/AMAKA/UGC VIDEO FOR SKINCARE BRAND", amount: 90000, expected: "income", why: "creator work" },
  { narration: "TRF/SEGUN/WHAT I BORROW LAST MONTH", amount: 35000, expected: "not_income", why: "Pidgin: repaying a loan" },
  { narration: "TRF/DELE/TRANSLATION YORUBA SUBTITLES", amount: 55000, expected: "income", why: "translation work" },
  { narration: "NIP/PALMPAY/HAUWA", amount: 8000, expected: "ask", why: "name only" },
  { narration: "TRF/MAMA CHIDI/FOR FOODSTUFF", amount: 20000, expected: "not_income", alsoOk: ["unsure"], why: "family support" },
  { narration: "TRF/BOLAJI/PHONE SCREEN REPAIR", amount: 25000, expected: "income", why: "repair service" },
  { narration: "TRF/CHUKWUDI/PART PAYMENT FOR LAPTOP", amount: 200000, expected: "ask", alsoOk: ["income"], why: "could be a sale of stock or of the user's own laptop" },
  { narration: "TRF/ESTHER/THANK YOU SO MUCH", amount: 20000, expected: "ask", alsoOk: ["not_income"], why: "thanks without naming any work" },
];

// Second held-out set: written after fixing the two failures found in the first
// set (names that are English words; goods and quantities), before running it.
export const HELD_OUT_V2: HeldOut[] = [
  { narration: "TRF/HALIMA/3 CRATES OF EGGS", amount: 27000, expected: "income", alsoOk: ["unsure"], why: "goods sold" },
  { narration: "NIP/OPAY/FAVOUR", amount: 15000, expected: "ask", why: "name only (Favour is a first name)" },
  { narration: "TRF FROM GIFT OKORO", amount: 40000, expected: "ask", why: "Gift is the sender's first name" },
  { narration: "TRF/PRECIOUS/AGBADA SEWING", amount: 35000, expected: "income", why: "tailoring job" },
  { narration: "TRF/MERCY/1 CARTON INDOMIE", amount: 12500, expected: "income", alsoOk: ["unsure"], why: "goods sold" },
  { narration: "TRF/GOODNESS/FOR UPKEEP", amount: 20000, expected: "not_income", why: "upkeep support" },
  { narration: "MOB/KAYODE/MAKE YOU TAKE AM BUY CREDIT", amount: 2000, expected: "not_income", alsoOk: ["unsure"], why: "Pidgin: small gift for airtime" },
  { narration: "TRF/IKE/OUR GROUP ASSIGNMENT PRINTING", amount: 6000, expected: "not_income", alsoOk: ["unsure"], why: "classmate's share of a shared cost" },
  { narration: "TRF/SOLA/BAL 4 BRANDING WORK", amount: 70000, expected: "income", why: "branding job balance" },
  { narration: "NIP/GTB/PATIENCE ANYA", amount: 50000, expected: "ask", why: "name only" },
  { narration: "TRF/YEMI/5 YARDS LACE", amount: 45000, expected: "income", alsoOk: ["unsure"], why: "fabric sold" },
  { narration: "TRF/BIODUN/SORRY ABOUT YOUR LOSS", amount: 30000, expected: "not_income", alsoOk: ["unsure"], why: "condolence gift" },
  { narration: "TRF/CHINEDU/DRIVING LESSON 4 SESSIONS", amount: 40000, expected: "income", why: "lessons taught" },
  { narration: "TRF/TEMI/MY HALF OF THE UBER", amount: 3500, expected: "not_income", alsoOk: ["unsure"], why: "splitting a ride" },
  { narration: "NIP/ZENITH/KINGSLEY/BACKDROP PHOTOS EVENT", amount: 150000, expected: "income", why: "event photography" },
];
