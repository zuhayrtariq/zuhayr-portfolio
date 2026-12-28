/** The public record on Upwork, as the profile showed it in December 2026. */
export const RECORD = {
  hours: "2,400",
  reviews: 13,
  rating: "5.0",
  jobSuccess: "100%",
};

export interface Review {
  quote: string;
  /** The job it was left for. */
  job: string;
  when: string;
}

/** Word for word from Upwork. “…” marks where a sentence is left out. */
export const REVIEWS: Review[] = [
  {
    quote:
      "What stood out most was their ability to quickly understand requirements and translate them into clean, functional solutions. Communication was clear and proactive, which made the entire process smooth and efficient. … Deadlines were respected, and expectations were managed professionally.",
    job: "Long-term product work, 132 hours",
    when: "April 2026",
  },
  {
    quote:
      "Supported in building features for a fullstack app using Next.js & Supabase with clean, efficient code. Delivered on time, communicated excellently throughout, and went above & beyond with helpful suggestions.",
    job: "Analytics product, 210 hours",
    when: "August 2025",
  },
  {
    quote: "He did everything I asked, and was patient even though my client was very slow to give feedback.",
    job: "HTML, CSS and JavaScript pages",
    when: "May 2025",
  },
  {
    quote:
      "The communication was great and he helped me navigate web development with my limited experience. … I would work with him again.",
    job: "Booking site on WordPress",
    when: "September 2022",
  },
];

interface Contract {
  start: string;
  /** Left out while the contract is still running. */
  end?: string;
}

/** Every Upwork contract since April 2025, one row for each client. Clients are not named. */
export const CLIENTS: { work: string; hours?: string; contracts: Contract[]; /** Word for word from the review of it. */ said?: string }[] = [
  {
    work: "Next.js app and its backend",
    contracts: [
      { start: "2025-04-19", end: "2025-04-23" },
      { start: "2025-07-03", end: "2025-07-14" },
    ],
  },
  { work: "HTML, CSS and JavaScript pages", contracts: [{ start: "2025-04-23", end: "2025-05-20" }], said: REVIEWS[2].quote },
  { work: "Analytics product", hours: "210 hours", contracts: [{ start: "2025-04-28", end: "2025-08-15" }], said: REVIEWS[1].quote.slice(REVIEWS[1].quote.indexOf("Delivered on time")) },
  { work: "Website fixes", contracts: [{ start: "2025-05-06", end: "2025-05-27" }] },
  { work: "Next.js product", hours: "1,490 hours so far", contracts: [{ start: "2025-08-04" }] },
  {
    work: "Automation product",
    hours: "104 hours",
    contracts: [{ start: "2025-08-07", end: "2025-11-29" }],
  },
  { work: "Design and build of a web app", contracts: [{ start: "2025-08-12", end: "2025-09-01" }] },
  { work: "Two products on Next.js and Supabase", contracts: [{ start: "2025-08-14", end: "2025-11-18" }] },
  {
    work: "Long-term product work",
    hours: "150 hours so far",
    contracts: [{ start: "2025-09-26" }],
    said: REVIEWS[0].quote.slice(REVIEWS[0].quote.indexOf("Deadlines were")),
  },
  { work: "Web platform", hours: "504 hours", contracts: [{ start: "2026-03-05", end: "2026-09-11" }] },
  { work: "A one-hour consultation", contracts: [{ start: "2026-04-05", end: "2026-04-05" }] },
];
