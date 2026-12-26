/** A paid call. Zuhayr charges the hourly rate on their Upwork profile for it, wherever it is booked. */

export const HOURLY = 40;

export const CALLS = [
  {
    minutes: 30,
    name: "30 minutes",
    says: "For a single question, such as whether an idea can work, what it would cost or which tool to use.",
    inText: "a 30-minute call",
  },
  {
    minutes: 60,
    name: "An hour",
    says: "We share a screen and go through your plan, your code or a part that has stalled.",
    inText: "an hour",
  },
  {
    minutes: 120,
    name: "Two hours",
    says: "For a deeper review, such as your whole codebase or how your product uses AI.",
    inText: "two hours",
  },
] as const;

export const priceOf = (minutes: number) => (HOURLY * minutes) / 60;
