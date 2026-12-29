import { defineTheme } from "@astryxdesign/core/theme";

export const colorModes = ["light"];

/**
 * The first of the site's two looks: navy on warm paper, in the type of a hand-painted shop sign. The tokens are named by what they are for,
 * and globals.css hands them to Tailwind. Run `npm run looks` after a change here or in professional.mjs.
 */
export const casualTheme = defineTheme({
  name: "casual",
  localTokens: {
    // A visitor can repaint these two on the Lab page.
    "--look-ground": "var(--paint-ground, #f4ecdc)",
    "--look-pale": "var(--paint-pale, #fbf6ea)",
    "--look-strong": "#2447b8",
    "--look-ink": "#14213d",
    "--look-muted": "#4b5570",
    "--look-second": "#cfdaf0",
    "--look-sign": "#d6233d",
    "--look-night": "#0b1428",
    // The one bright thing on a page: the main button.
    "--look-bright": "#f7b027",
    "--look-bright-hover": "#ffc94d",

    "--look-display": 'var(--font-poster, serif), "Rockwell", Georgia, serif',
    "--look-weight": "400",
    "--look-tracking": "-0.005em",
    "--look-h1": "clamp(3.125rem, 0.6rem + 5.6vw, 7.25rem)",
    "--look-h1-leading": "0.93",
    "--look-h2": "clamp(2.625rem, 1.45rem + 4.1vw, 5.75rem)",
    "--look-h2-leading": "0.96",
    "--look-h3": "clamp(1.625rem, 1.3rem + 1.1vw, 2.375rem)",
    "--look-h3-leading": "1.08",
  },
});
