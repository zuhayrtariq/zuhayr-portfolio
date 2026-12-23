import ConsoleNote from "@/components/site/console-note";
import { UrduNameShapes } from "@/components/site/urdu-name";
import { GROUND_SCRIPT } from "@/constants/grounds";
import { FIRST_LOOK, LOOK_SCRIPT } from "@/constants/looks";
import { SITE } from "@/constants/site";
import { HOME_TITLE, OPEN_GRAPH } from "@/lib/metadata";
import "@/styles/globals.css";
import { Analytics } from "@vercel/analytics/react";
import type { Metadata, Viewport } from "next";
import { Alegreya_Sans, Anek_Latin, Rakkas } from "next/font/google";

const poster = Rakkas({ weight: "400", subsets: ["latin"], variable: "--font-poster" });
// The headings of the professional look. A page only fetches it once something on it is set in it.
const plain = Anek_Latin({ subsets: ["latin"], axes: ["wdth"], variable: "--font-plain", preload: false });
const text = Alegreya_Sans({ weight: ["500", "700"], subsets: ["latin"], variable: "--font-text" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: HOME_TITLE,
    template: `%s | ${SITE.name}`,
  },
  description: SITE.description,
  applicationName: SITE.name,
  authors: [{ name: SITE.name, url: SITE.url }],
  creator: SITE.name,
  publisher: SITE.name,
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  // Only the home page keeps these: every page below it sets its own through pageMetadata,
  // and setting openGraph on the home page itself would drop the app/opengraph-image file.
  openGraph: { ...OPEN_GRAPH, title: HOME_TITLE, description: SITE.description, url: "/" },
  // X falls back to the Open Graph title, description and image.
  twitter: {
    card: "summary_large_image",
    creator: "@zuhayrtariq",
  },
  verification: {
    google: "SDIF20D5qYtRWbuFWvVITF0BYmcj1xvOynhNHPMcWJU",
  },
  category: "technology",
};

export const viewport: Viewport = {
  themeColor: "#f7b027",
  colorScheme: "light",
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-astryx-theme={FIRST_LOOK} className={`${poster.variable} ${plain.variable} ${text.variable}`} suppressHydrationWarning>
      <head>
        {/* Marks the page as scripted before it is painted, so the parts that need scripts can lay out for them. */}
        <script dangerouslySetInnerHTML={{ __html: `document.documentElement.dataset.js='';${GROUND_SCRIPT}${LOOK_SCRIPT}` }} />
        <meta httpEquiv="Content-Security-Policy" content="upgrade-insecure-requests" />
      </head>
      <body className="min-h-screen">
        <UrduNameShapes />
        {children}
        <ConsoleNote />
        <Analytics />
      </body>
    </html>
  );
}
