/**
 * The Upwork copy of the home page can be fitted to the kind of job a proposal answers:
 * /upwork/ai-agents and so on. That changes which products come first and how the work is
 * introduced. Nothing is said there that the general page does not say.
 */
export interface Focus {
  slug: string;
  title: string;
  intro: string;
  /** Slugs from PROJECTS, most relevant first. The rest follow in their usual order. */
  order: string[];
}

export const FOCUSES: Focus[] = [
  {
    slug: "ai-agents",
    title: "Four more products, starting with the AI ones",
    intro:
      "I lead engineering on the first of these. The next two write video ads and answer questions about a company’s numbers. All four are live, so you can open them and try them.",
    order: ["starling-mx", "hypecaster", "analytra"],
  },
  {
    slug: "web-apps",
    title: "Four more products you can open",
    intro: "I built the first one alone, for an app with more than 60,000 players. All four are live, so you can open them and try them.",
    order: ["runes", "starling-mx", "analytra"],
  },
  {
    slug: "prototype-to-production",
    title: "Four more products you can open",
    intro:
      "Every one of these is live and in use. If you already have a prototype, share the repository in your Upwork message and I’ll tell you what is solid and what it still needs before launch.",
    order: ["starling-mx", "runes", "analytra"],
  },
];

export const getFocus = (slug: string) => FOCUSES.find((focus) => focus.slug === slug);
