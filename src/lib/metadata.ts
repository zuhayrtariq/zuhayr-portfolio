import { HOURLY } from "@/constants/call";
import { getCase } from "@/constants/projects";
import { SITE } from "@/constants/site";
import { OG_ALT, OG_SIZE } from "@/lib/og";
import type { Metadata } from "next";

export const OPEN_GRAPH = { type: "website", locale: "en_US", siteName: SITE.name } as const;

export const HOME_TITLE = `${SITE.name}, full-stack developer for web apps and AI`;

interface PageMetadata {
  title: string;
  description: string;
  path: string;
  type?: "website" | "article";
  /** The route has its own opengraph-image file, which images set here would replace. */
  hasOwnImage?: boolean;
}

/**
 * Metadata for a page below the home page. Next.js replaces nested fields like
 * openGraph wholesale, so each page sets its own canonical URL and link preview.
 */
export const pageMetadata = ({
  title,
  description,
  path,
  type = "website",
  hasOwnImage = false,
}: PageMetadata): Metadata => ({
  title,
  description,
  alternates: { canonical: path },
  openGraph: {
    ...OPEN_GRAPH,
    type,
    title: `${title} | ${SITE.name}`,
    description,
    url: path,
    ...(!hasOwnImage && { images: { url: "/opengraph-image.jpg", ...OG_SIZE, alt: OG_ALT, type: "image/jpeg" } }),
  },
});

/** The pages below the home page. Both copies of the site have them under the same title, except for `hire`, which the Upwork copy does without. */
export const PAGES = {
  work: {
    title: "Web apps and AI products I’ve built",
    description:
      "Products Zuhayr Tariq has built or led, most of them live: a knowledge platform for companies, analytics, video ads, pet adoption, ticketing, and a dashboard that cut missed deadlines to nearly zero.",
    path: "/work",
  },
  about: {
    title: "Full-stack developer in Karachi",
    description:
      "Zuhayr Tariq leads development at Starling MX and has worked for clients on Upwork since 2022. A gold medal in computer science, a semester in Istanbul, and the tools used every day.",
    path: "/about",
  },
  lab: {
    title: "3D mockup tool and experiments",
    description:
      "Small tools and experiments by Zuhayr Tariq. Turn a screenshot into a product picture on a 3D desk, or try an experiment with balance, drawn in three.js.",
    path: "/lab",
  },
  room: {
    title: "Walk through my portfolio in 3D",
    description:
      "Walk through Zuhayr Tariq’s room in 3D, with Zuhayr as your guide: five live products, a CV that unfolds into a city made of paper, client reviews on the wall, and how Zuhayr works with Claude.",
    path: "/room",
  },
  hire: {
    title: "Hire a full-stack developer",
    description: `Freelance full-stack developer for Next.js web apps, AI assistants and internal tools. $${HOURLY} an hour, with a written scope and price before a project starts.`,
    path: "/hire",
  },
} satisfies Record<string, PageMetadata>;

/** Metadata for one project's page. `hasOwnImage` is true where the route draws its own link preview. */
export const caseMetadata = (slug: string, hasOwnImage: boolean): Metadata => {
  const project = getCase(slug);
  if (!project) return {};
  return pageMetadata({
    title: project.searchTitle ?? `${project.title}, ${project.kind}`,
    description: project.summary,
    path: `/work/${slug}`,
    type: "article",
    hasOwnImage,
  });
};

/**
 * The same for the Upwork copy, without the canonical address. Those pages are kept out of search engines with noindex,
 * and Google asks for one signal or the other: a canonical could carry the noindex over to the page it names.
 */
export const withoutCanonical = (metadata: Metadata): Metadata => ({ ...metadata, alternates: undefined });
