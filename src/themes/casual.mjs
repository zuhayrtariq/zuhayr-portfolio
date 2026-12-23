import { defineTheme } from "@astryxdesign/core/theme";

export const colorModes = ["light"];

/**
 * The first of the site's two looks: the hand-painted shop sign. The tokens are named by what they are for,
 * and globals.css hands them to Tailwind. Run `npm run looks` after a change here or in professional.mjs.
 */
export const casualTheme = defineTheme({
  name: "casual",
  localTokens: {
    // A visitor can repaint these two on the Play page.
    "--look-ground": "var(--paint-ground, #f7b027)",
    "--look-pale": "var(--paint-pale, #ffe5ae)",
    "--look-strong": "#0d5742",
    "--look-ink": "#3d0a1c",
    "--look-muted": "#6e4450",
    "--look-second": "#f4a0b7",
    "--look-sign": "#d6233d",
    /** The sign once the room is dark. */
    "--look-sign-lit": "#d6233d",
    "--look-night": "#270812",

    "--look-display": 'var(--font-poster, serif), "Rockwell", Georgia, serif',
    "--look-weight": "400",
    "--look-width": "100%",
    "--look-tracking": "-0.005em",
    "--look-h1": "clamp(3.125rem, 0.6rem + 5.6vw, 7.25rem)",
    "--look-h1-leading": "0.93",
    "--look-h2": "clamp(2.625rem, 1.45rem + 4.1vw, 5.75rem)",
    "--look-h2-leading": "0.96",
    "--look-h3": "clamp(1.625rem, 1.3rem + 1.1vw, 2.375rem)",
    "--look-h3-leading": "1.08",

    /** How far something that was put down by hand is turned: 1 is all the way, and 0 is straight. */
    "--look-tilt": "1",
  },
});
