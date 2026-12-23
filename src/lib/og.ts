export const OG_SIZE = { width: 1200, height: 630 };

export const OG_ALT = "Zuhayr Tariq builds whole products. Beside the words, a desk with two monitors and three laptops, each showing one of the products.";

/**
 * Loads a TrueType copy of a Google font with only the letters in `text`, for next/og,
 * which cannot read WOFF2 or variable fonts.
 */
export async function loadGoogleFont(family: string, text: string) {
  const url = `https://fonts.googleapis.com/css2?family=${family}&text=${encodeURIComponent(text)}`;
  const css = await (await fetch(url)).text();
  const match = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/);
  if (!match) throw new Error(`Could not load font: ${family}`);
  return (await fetch(match[1])).arrayBuffer();
}
