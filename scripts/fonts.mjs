/** The site's two fonts as CSS with the files inside it, for pages drawn by scripts, so nothing is drawn before they are there. */
export const siteFonts = async () => {
  // Google answers a browser with WOFF2 files.
  const headers = { "User-Agent": "Mozilla/5.0 (Macintosh) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36" };
  const url = "https://fonts.googleapis.com/css2?family=Special+Gothic+Expanded+One&family=Special+Gothic:wght@400..700&display=block";
  let css = await (await fetch(url, { headers })).text();
  for (const [, file] of [...css.matchAll(/url\((https:[^)]+)\)/g)]) {
    const data = Buffer.from(await (await fetch(file)).arrayBuffer()).toString("base64");
    css = css.replace(file, `data:font/woff2;base64,${data}`);
  }
  return css;
};
