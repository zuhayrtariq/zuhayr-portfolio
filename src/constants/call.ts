/** A paid call. Zuhayr charges the hourly rate on their Upwork profile for it, wherever it is booked. */

export const HOURLY = 40;

export const CALLS = [
  {
    minutes: 30,
    name: "30 minutes",
    says: "For one question. Can this idea work, what would it cost, or which tool fits.",
    inText: "a 30-minute call",
  },
  {
    minutes: 60,
    name: "An hour",
    says: "We share a screen and go through your plan, your code or the part that’s stuck.",
    inText: "an hour",
  },
  {
    minutes: 120,
    name: "Two hours",
    says: "For your AI setup. We go through what you send to the model, what it costs and what to change.",
    inText: "two hours",
  },
] as const;

export const priceOf = (minutes: number) => (HOURLY * minutes) / 60;
