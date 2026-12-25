import { getCase } from "@/constants/projects";
import { SITE } from "@/constants/site";
import { OG_ALT, OG_SIZE } from "@/lib/og";
import type { Metadata } from "next";

export const OPEN_GRAPH = { type: "website", locale: "en_US", siteName: SITE.name } as const;

export const HOME_TITLE = `${SITE.name}, full-stack developer`;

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

/** The pages below the home page. Both copies of the site have each of them, under the same title. */
export const PAGES = {
  work: {
    title: "Work",
    description:
      "Products Zuhayr Tariq has built or led, most of them live: a knowledge platform for companies, analytics, video ads, pet adoption, ticketing, and a dashboard that cut missed deadlines to nearly zero.",
    path: "/work",
  },
  about: {
    title: "About",
    description:
      "What Zuhayr Tariq does best for clients, the products that show it, and the background: a gold medal in computer science, a semester in Istanbul on a scholarship, work for clients since 2022, and life in Karachi.",
    path: "/about",
  },
  lab: {
    title: "Lab",
    description:
      "Small tools and experiments by Zuhayr Tariq. Turn a screenshot into a product picture on a 3D desk, or try an experiment with balance, drawn in three.js.",
    path: "/lab",
  },
  room: {
    title: "Walk through my work in 3D",
    description:
      "Walk through Zuhayr Tariq’s room in 3D, with Zuhayr as your guide: five live products, a CV that unfolds into a city made of paper, client reviews on the wall, and how Zuhayr works with Claude.",
    path: "/room",
  },
} satisfies Record<string, PageMetadata>;

/** Metadata for one project's page. `hasOwnImage` is true where the route draws its own link preview. */
export const caseMetadata = (slug: string, hasOwnImage: boolean): Metadata => {
  const project = getCase(slug);
  if (!project) return {};
  return pageMetadata({
    title: `${project.title}, ${project.kind}`,
    description: project.summary,
    path: `/work/${slug}`,
    type: "article",
    hasOwnImage,
  });
};
