// Draws the gold medal on its ribbon that hangs on the home page and the About page: `npm run medal`.
import { build } from "esbuild";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { chromium } from "playwright-core";
import sharp from "sharp";
import { siteFonts } from "./fonts.mjs";

const { outputFiles } = await build({ entryPoints: ["scripts/medal.ts"], bundle: true, write: false, format: "esm", logLevel: "error" });
const fonts = await siteFonts();
const server = createServer(({ url }, response) => {
  if (url === "/medal.js") return response.setHeader("content-type", "text/javascript").end(outputFiles[0].text);
  response.setHeader("content-type", "text/html").end(`<!doctype html><title>medal</title><style>${fonts}</style><canvas></canvas><script type="module" src="/medal.js"></script>`);
}).listen(0);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage();
page.setDefaultTimeout(120_000);
page.on("pageerror", (error) => console.error(error));
await page.goto(`http://localhost:${server.address().port}/`);
await page.waitForFunction(() => window.medal);

/** The size of the picture. It is drawn twice as large, so that its edges are smooth. */
const [WIDE, HIGH] = [640, 1420];
const drawn = Buffer.from(await page.evaluate((size) => window.medal(...size), [WIDE * 2, HIGH * 2]), "base64");
const file = "public/images/medal.webp";
await sharp(drawn).resize(WIDE, HIGH, { kernel: "lanczos3" }).webp({ quality: 86, alphaQuality: 90, effort: 6 }).toFile(file);
console.log(`${file}, ${Math.round((await readFile(file)).length / 1000)} kB`);

await browser.close();
server.close();
