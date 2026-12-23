import { defineTheme } from "@astryxdesign/core/theme";
import { casualTheme } from "./casual.mjs";

export const colorModes = ["light"];

/** The other look: the same room as an architect's white model, where only the work is in colour. */
export const professionalTheme = defineTheme({
  name: "professional",
  extends: casualTheme,
  localTokens: {
    "--look-ground": "#cfd6d3",
    "--look-pale": "#e9edeb",
    "--look-strong": "#8f1330",
    "--look-muted": "#5f4a51",
    "--look-second": "#dde3e0",
    "--look-sign": "#8f1330",
    "--look-sign-lit": "#d4486a",
    "--look-night": "#1d2422",

    "--look-display": 'var(--font-plain, sans-serif), "Arial Narrow", Arial, sans-serif',
    "--look-weight": "600",
    "--look-width": "88%",
    "--look-tracking": "-0.012em",
    "--look-h1": "clamp(2.625rem, 1rem + 3.7vw, 5.25rem)",
    "--look-h1-leading": "1",
    "--look-h2": "clamp(2.125rem, 1.45rem + 2.2vw, 3.75rem)",
    "--look-h2-leading": "1.04",
    "--look-h3": "clamp(1.4375rem, 1.25rem + 0.6vw, 1.875rem)",
    "--look-h3-leading": "1.16",

    "--look-tilt": "0",
  },
});
