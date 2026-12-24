// Takes the pictures of the room that the page shows where there is no 3D: the room before the tour starts, one picture
// for each part of the tour, and the link preview. Run it after finish.py, or after changing how the room looks:
// `node scripts/room/stills.mjs`. `node scripts/room/stills.mjs still cv` makes only those.
import { build } from "esbuild";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { chromium } from "playwright-core";
import sharp from "sharp";
import { siteFonts } from "../fonts.mjs";

/** The scene for each picture, and after how many seconds it is taken. */
const SCENES = {
  welcome: ["welcome", 0, 4.6],
  work: ["work", 0, 13],
  why: ["why", 0, 10],
  cv: ["cv", 4, 15],
  claude: ["claude", 1, 9],
  clients: ["clients", 0, 5.6],
  contact: ["contact", 0, 11],
};
const parts = process.argv.slice(2);
const wants = (part) => !parts.length || parts.includes(part);

const { outputFiles } = await build({
  entryPoints: ["scripts/room/stills.ts"],
  bundle: true,
  write: false,
  format: "esm",
  alias: { "@": `${process.cwd()}/src` },
  logLevel: "error",
});
const fonts = `${await siteFonts("&family=Anek+Latin:wght@500..700")} :root{--font-poster:"Rakkas";--font-text:"Alegreya Sans";--font-plain:"Anek Latin"}`;
const server = createServer(async ({ url }, response) => {
  const { pathname } = new URL(url, "http://localhost");
  if (pathname === "/") return response.setHeader("content-type", "text/html").end(`<!doctype html><title>room</title><style>${fonts} body{margin:0}</style><canvas></canvas><script type="module" src="/stills.js"></script>`);
  if (pathname === "/stills.js") return response.setHeader("content-type", "text/javascript").end(outputFiles[0].text);
  response.end(await readFile(`public${pathname}`).catch(() => ""));
}).listen(0);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
page.setDefaultTimeout(300_000);
page.on("pageerror", (error) => console.error(error));
/** Where people stand depends on the scene before, so every picture starts from the beginning. */
const start = async () => {
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.scene);
};
await start();

const picture = async (...size) => Buffer.from(await page.evaluate((size) => window.picture(...size), size), "base64");
const said = async (name) => console.log(`public/room/${name}.webp, ${Math.round((await readFile(`public/room/${name}.webp`)).length / 1000)} kB`);


const [w, h] = (process.env.SIZE ?? "600x400").split("x").map(Number);
for (const one of parts) {
  const [stop, beat, ...times] = one.split(":");
  let was = 0;
  for (const time of times.map(Number)) {
    if (was) await page.evaluate((s) => window.scene(undefined, 0, s), time - was);
    else await page.evaluate((all) => window.scene(...all), [stop, Number(beat), time]);
    was = time;
    await sharp(await picture(w, h, 1)).removeAlpha().jpeg({ quality: 88 }).toFile("/tmp/w-" + stop + beat + "-" + String(time * 10).padStart(3, "0") + ".jpg");
  }
}
await browser.close(); server.close();