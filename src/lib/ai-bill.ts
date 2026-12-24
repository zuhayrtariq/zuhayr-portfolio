/** What a month of questions to an assistant costs, with and without the things that make it cheaper. */

/** Dollars for a million tokens, from platform.claude.com/docs/en/about-claude/pricing. */
export const PRICES = {
  checked: "December 2026",
  source: "https://platform.claude.com/docs/en/about-claude/pricing",
  large: { name: "Claude Opus 5.6", read: 4, store: 5, reread: 0.2, write: 20 },
  small: { name: "Claude Haiku 5.5", read: 0.1, store: 0.125, reread: 0.01, write: 0.5 },
};

/** One question to an assistant inside a product, in tokens. */
export const QUESTION = { instructions: 6000, asked: 500, answered: 400 };

/** Out of every ten questions: how many are easy, and how many are the same few that everybody asks. */
export const EASY = 7;
export const COMMON = 3;

/** Claude forgets stored instructions five minutes after they were last read. */
const WINDOWS_IN_A_MONTH = (30 * 24 * 60) / 5;

export interface Savings {
  remember: boolean;
  small: boolean;
  written: boolean;
}

export interface Bill {
  /** How many questions a model answers. */
  answered: number;
  instructions: number;
  questions: number;
  answers: number;
  total: number;
}

type Model = (typeof PRICES)["large"];

const priceOf = (count: number, model: Model, remember: boolean) => {
  // Questions that come at random: this is the share that finds the instructions still stored.
  const stored = remember ? 1 - Math.exp(-count / WINDOWS_IN_A_MONTH) : 0;
  const perToken = remember ? stored * model.reread + (1 - stored) * model.store : model.read;
  const million = 1_000_000;
  return {
    instructions: (count * QUESTION.instructions * perToken) / million,
    questions: (count * QUESTION.asked * model.read) / million,
    answers: (count * QUESTION.answered * model.write) / million,
  };
};

export const billFor = (count: number, { remember, small, written }: Savings): Bill => {
  const answered = Math.round(written ? count * (1 - COMMON / 10) : count);
  const easy = small ? Math.round(answered * (EASY / 10)) : 0;
  const parts = [priceOf(answered - easy, PRICES.large, remember), priceOf(easy, PRICES.small, remember)];
  const sum = (key: "instructions" | "questions" | "answers") => parts.reduce((total, part) => total + part[key], 0);
  // The small model also reads every question once, to say whether it is an easy one.
  const sorting = small ? (answered * QUESTION.asked * PRICES.small.read) / 1_000_000 : 0;
  const bill = { answered, instructions: sum("instructions"), questions: sum("questions") + sorting, answers: sum("answers") };
  return { ...bill, total: bill.instructions + bill.questions + bill.answers };
};

/** How many questions a month the slider stops at. */
export const STOPS = [1_000, 2_500, 5_000, 10_000, 25_000, 50_000, 100_000, 250_000, 500_000];

export const SAVINGS: { key: keyof Savings; name: string; says: string }[] = [
  {
    key: "remember",
    name: "Store the instructions",
    says: `Every question carries the same rules and documents. Claude can store them, and Opus rereads them for a twentieth of the price.`,
  },
  {
    key: "small",
    name: "Send simple questions to a smaller model",
    says: `Haiku reads for a fortieth of what Opus charges. This example counts ${EASY} questions in 10 as simple.`,
  },
  {
    key: "written",
    name: "Write the common answers in advance",
    says: `This example counts ${COMMON} questions in 10 as common ones. The suggested questions in the chat on this site work this way and cost nothing.`,
  },
];

export const whole = new Intl.NumberFormat("en-US");
export const cents = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
/** In a sentence, a large amount is easier to read without its cents. */
export const about = (amount: number) => (amount >= 100 ? `$${whole.format(Math.round(amount))}` : cents.format(amount));
