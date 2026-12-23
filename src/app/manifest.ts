import { SITE } from "@/constants/site";
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE.name,
    short_name: "Zuhayr",
    description: SITE.description,
    start_url: "/",
    display: "browser",
    background_color: "#f7b027",
    theme_color: "#f7b027",
    // Drawn by scripts/build-images.mjs.
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    lang: "en",
  };
}
