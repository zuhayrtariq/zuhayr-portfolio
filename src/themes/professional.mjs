import { defineTheme } from "@astryxdesign/core/theme";
import { casualTheme } from "./casual.mjs";

export const colorModes = ["light"];

/**
 * The other look: maroon and white, one plain typeface, and the work itself in colour. It has its own sections in
 * src/components/plain, so what is here only has to serve the parts that both looks share.
 */
export const professionalTheme = defineTheme({
  name: "professional",
  extends: casualTheme,
  localTokens: {
    "--look-ground": "#e3e7e4",
    "--look-pale": "#f0f2f0",
    "--look-strong": "#8f1330",
    "--look-muted": "#5f4a51",
    "--look-second": "#e3e7e4",

    "--look-text": 'var(--font-plain, sans-serif), "Segoe UI", Arial, sans-serif',
    "--look-text-weight": "430",
    "--look-small": "1rem",
    "--look-small-leading": "1.45",
    "--look-body": "1.125rem",
    "--look-body-leading": "1.55",
    "--look-lead": "clamp(1.25rem, 1.1rem + 0.55vw, 1.625rem)",
    "--look-lead-leading": "1.42",

    "--look-display": 'var(--font-plain, sans-serif), "Segoe UI", Arial, sans-serif',
    "--look-weight": "550",
    "--look-tracking": "-0.022em",
    "--look-h1": "max(clamp(2.25rem, 10.2vw, 2.75rem), min(0.6rem + 5.2vw, 7rem))",
    "--look-h1-leading": "1",
    "--look-h2": "clamp(2.125rem, 1.35rem + 2.4vw, 4rem)",
    "--look-h2-leading": "1.05",
    "--look-h3": "clamp(1.375rem, 1.2rem + 0.55vw, 1.75rem)",
    "--look-h3-leading": "1.2",

    /** How wide the page gets before it stops growing with the window. */
    "--look-shell": "1920px",
  },
});
