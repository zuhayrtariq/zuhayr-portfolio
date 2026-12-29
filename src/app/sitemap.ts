import { CASES } from "@/constants/projects";
import { SITE } from "@/constants/site";
import type { MetadataRoute } from "next";

// No lastModified: nothing here records when a page really changed, and a date
// that moves on every deploy teaches crawlers to ignore it.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE.url, images: [`${SITE.url}/images/zuhayr-tariq.jpg`] },
    { url: `${SITE.url}/work` },
    ...CASES.map(({ slug, image }) => ({
      url: `${SITE.url}/work/${slug}`,
      ...(image && { images: [`${SITE.url}${image}`] }),
    })),
    { url: `${SITE.url}/hire` },
    { url: `${SITE.url}/about` },
    { url: `${SITE.url}/lab` },
    { url: `${SITE.url}/room`, images: [`${SITE.url}/room/evening.webp`] },
  ];
}
