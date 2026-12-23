/** What a visitor picks above the contact form, and the message those picks make. */

export const KINDS = [
  { value: "new", label: "Something new", says: "I have an idea for a new product." },
  { value: "feature", label: "A feature for my product", says: "I have a product already and want to add to it." },
  { value: "stuck", label: "A project that has stalled", says: "I have a project that has stalled and needs finishing." },
] as const;

export const NEEDS = [
  { value: "web", label: "A web app", says: "a web app" },
  { value: "mobile", label: "A mobile app", says: "a mobile app" },
  { value: "accounts", label: "Sign-in", says: "sign-in" },
  { value: "payments", label: "Payments", says: "payments" },
  { value: "admin", label: "A dashboard", says: "a dashboard" },
  { value: "assistant", label: "An AI assistant", says: "an AI assistant" },
  { value: "voice", label: "Voice calls", says: "voice calls" },
  { value: "search", label: "Search", says: "search" },
  { value: "messages", label: "Messaging", says: "messaging between users" },
  { value: "data", label: "Data from other systems", says: "data from other systems" },
] as const;

export const TIMES = [
  { value: "now", label: "Now", says: "I’d like to start as soon as we can." },
  { value: "soon", label: "In a month or two", says: "I’d like to start in the next month or two." },
  { value: "later", label: "No rush", says: "There’s no rush." },
] as const;

export interface Picks {
  kind: string[];
  needs: string[];
  time: string[];
}

export const NO_PICKS: Picks = { kind: [], needs: [], time: [] };

const listOf = (items: string[]) =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

/** The picks, written out as someone would say them. */
export const briefOf = ({ kind, needs, time }: Picks) => {
  const wanted = NEEDS.filter(({ value }) => needs.includes(value)).map(({ says }) => says);
  return [
    KINDS.find(({ value }) => value === kind[0])?.says,
    wanted.length ? `It needs ${listOf(wanted)}.` : undefined,
    TIMES.find(({ value }) => value === time[0])?.says,
  ]
    .filter(Boolean)
    .join(" ");
};

/** Puts a new brief where the old one was in the message, and leaves whatever the visitor typed around it. */
export const placeBrief = (message: string, before: string, after: string) => {
  if (before && message.includes(before)) return message.replace(before, after).trim();
  return [after, message.trim()].filter(Boolean).join("\n\n");
};
