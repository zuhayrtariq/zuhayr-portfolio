/**
 * The Upwork copy of the home page can be fitted to the kind of job a proposal answers:
 * /upwork/ai-agents and so on. That changes the introduction and which products are on the
 * desk first. Nothing is said there that the general page does not say.
 */
export interface Focus {
  slug: string;
  /** Used for the tab of the browser and the preview of the link. */
  title: string;
  intro: string;
  /** Slugs from PROJECTS, most relevant first. The rest follow in their usual order. */
  order: string[];
}

export const FOCUSES: Focus[] = [
  {
    slug: "ai-agents",
    title: "AI products",
    intro:
      "I’m a full-stack developer in Islamabad. The first three products on my desk run on AI models. I lead engineering on one, and the others write video ads and answer questions about a company’s numbers.",
    order: ["starling-mx", "hypecaster", "analytra"],
  },
  {
    slug: "web-apps",
    title: "Web apps",
    intro:
      "I’m a full-stack developer in Islamabad. These are five web apps I’ve built or led, starting with one I made alone for an app with more than 60,000 players. All of them are live.",
    order: ["runes", "starling-mx", "analytra"],
  },
  {
    slug: "prototype-to-production",
    title: "From prototype to launch",
    intro:
      "I’m a full-stack developer in Islamabad. All five products on my desk are live. If you have a prototype, share the repository on Upwork and I’ll tell you what is solid and what it still needs before launch.",
    order: ["starling-mx", "runes", "analytra"],
  },
];

export const getFocus = (slug: string) => FOCUSES.find((focus) => focus.slug === slug);
