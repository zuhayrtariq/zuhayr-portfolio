/**
 * The Upwork copy of the home page can be fitted to the kind of job a proposal answers:
 * /upwork/ai-agents and so on. That changes the introduction and which products come first. Nothing is said there that the general page does not say.
 */
export interface Focus {
  slug: string;
  /** Used for the tab of the browser and the preview of the link. */
  title: string;
  /** Comes after a sentence that says who this is. One sentence, because the opening has to fit in the window. */
  intro: string;
  /** Slugs from PROJECTS, most relevant first. The rest follow in their usual order. */
  order: string[];
}

export const FOCUSES: Focus[] = [
  {
    slug: "ai-agents",
    title: "AI products",
    intro:
      "The first three products here run on AI models, and I’m the lead developer of one.",
    order: ["starling-mx", "hypecaster", "analytra"],
  },
  {
    slug: "web-apps",
    title: "Web apps",
    intro:
      "I built the first product here on my own, for an app with more than 60,000 players.",
    order: ["runes", "starling-mx", "analytra"],
  },
  {
    slug: "prototype-to-production",
    title: "From prototype to launch",
    intro:
      "Send me your prototype, and I’ll tell you what it needs before launch.",
    order: ["starling-mx", "runes", "analytra"],
  },
];

export const getFocus = (slug: string) => FOCUSES.find((focus) => focus.slug === slug);
