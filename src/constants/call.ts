/** A paid call. Zuhayr charges the hourly rate on their Upwork profile for it, wherever it is booked. */

export const HOURLY = 40;

export const CALLS = [
  {
    minutes: 30,
    name: "30 minutes",
    says: "For one question: whether an idea can work, what it would cost to build or which tool fits.",
    inText: "a 30-minute call",
  },
  {
    minutes: 60,
    name: "An hour",
    says: "We share a screen and review your plan, your code or a part that has stalled.",
    inText: "an hour",
  },
  {
    minutes: 120,
    name: "Two hours",
    says: "For your AI setup. We review what you send to the model, what it costs and what to change.",
    inText: "two hours",
  },
] as const;

export const priceOf = (minutes: number) => (HOURLY * minutes) / 60;
