/** The fonts of the casual look as CSS with the files inside it, for pages drawn by scripts, so nothing is drawn before they are there. `more` adds others. */
export const siteFonts = async (more = "") => {
  // Google answers a browser with WOFF2 files.
  const headers = { "User-Agent": "Mozilla/5.0 (Macintosh) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36" };
  const url = `https://fonts.googleapis.com/css2?family=Rakkas&family=Alegreya+Sans:wght@500;700${more}&display=block`;
  let css = await (await fetch(url, { headers })).text();
  for (const [, file] of [...css.matchAll(/url\((https:[^)]+)\)/g)]) {
    const data = Buffer.from(await (await fetch(file)).arrayBuffer()).toString("base64");
    css = css.replace(file, `data:font/woff2;base64,${data}`);
  }
  return css;
};
