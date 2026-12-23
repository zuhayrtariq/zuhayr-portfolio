// Draws the pictures of the desk that are made ahead of time, into public/desk: the soft shadows under
// everything on it, the still view that shows until the 3D has loaded, the pile of laptops, and each product on a laptop.
// Run `npm run bake` again after changing anything in src/lib/desk or the products on the screens. It takes some minutes.
// `npm run bake floor still` makes only those. The parts are desk, floor, still, pile and products.
import { build } from "esbuild";
import { existsSync } from "node:fs";
import { mkdir, readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { chromium } from "playwright-core";
import sharp from "sharp";
import { siteFonts } from "./fonts.mjs";

const SCREENS = ["starling-mx", "runes", "analytra", "hypecaster", "yip"].map((slug) => `/work/${slug}-long.webp`);
/** The size of the room in the still picture, and the picture's size in units of it. See desk.module.css. */
const UNIT = 1530;
const STILL = { width: Math.round(UNIT * 1.44), height: Math.round(UNIT * 1.2) };
const parts = process.argv.slice(2);
const wants = (part) => !parts.length || parts.includes(part);

const bundle = async (entry) => {
  const { outputFiles } = await build({
    entryPoints: [entry],
    bundle: true,
    write: false,
    format: "iife",
    alias: { "@": `${process.cwd()}/src` },
    logLevel: "error",
  });
  return outputFiles[0].text;
};

// The names on the lids of the pile are set in the site's own type.
const fonts = `${await siteFonts()} :root{--font-poster:"Rakkas"}`;

// The scene asks for its pictures the way it does on the site, so this answers in Next's place.
const server = createServer(async (request, response) => {
  const url = new URL(request.url, "http://localhost");
  if (url.pathname === "/") {
    response.setHeader("content-type", "text/html");
    return response.end(
      `<!doctype html><title>desk</title><style>${fonts} html{background:none}body{margin:0}canvas{display:block;width:100vw;height:100vh}</style><canvas></canvas>`
    );
  }
  const path = url.pathname === "/_next/image" ? url.searchParams.get("url") : url.pathname;
  response.end(await readFile(`public${path}`).catch(() => ""));
}).listen(0);

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: STILL });
page.on("pageerror", (error) => console.error(error));
const open = async (entry) => {
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.addScriptTag({ content: await bundle(entry) });
};
await mkdir("public/desk", { recursive: true });

const samples = Number(process.env.SAMPLES ?? 480);
for (const [surface, name, width, soft] of [
  ["desk", "shadows", 2048, 1.6],
  ["floor", "floor", 1408, 2],
]) {
  if (wants(surface)) {
    await open("scripts/bake-desk.shadows.ts");
    const url = await page.evaluate((from) => window.bake(...from), [surface, width, samples]);
    const { size } = await sharp(Buffer.from(url.split(",")[1], "base64")).blur(soft).webp({ quality: 92 }).toFile(`public/desk/${name}.webp`);
    console.log(`public/desk/${name}.webp, ${Math.round(size / 1000)} kB`);
  }
}

// What is left of the shadow on the floor goes out towards the sides, where the picture ends.
const sides = `<svg width="${STILL.width}" height="${STILL.height}"><linearGradient id="g"><stop offset="0" stop-opacity="0"/><stop offset="0.06"/><stop offset="0.94"/><stop offset="1" stop-opacity="0"/></linearGradient><rect width="100%" height="100%" fill="url(#g)"/></svg>`;
for (const [look, name] of wants("still") ? [["casual", "room"], ["professional", "room-professional"]] : []) {
  await open("scripts/bake-desk.stills.ts");
  await page.evaluate(() => document.fonts.load("100px Rakkas"));
  await page.evaluate(([pictures, unit, look]) => window.still(pictures, unit, look), [SCREENS, UNIT, look]);
  const drawn = await page.locator("canvas").screenshot({ omitBackground: true });
  const still = await sharp(drawn).composite([{ input: Buffer.from(sides), blend: "dest-in" }]).webp({ quality: 88, alphaQuality: 90 }).toFile(`public/desk/${name}.webp`);
  console.log(`public/desk/${name}.webp, ${still.width} by ${still.height}, ${Math.round(still.size / 1000)} kB`);
}

if (wants("pile")) {
  await page.setViewportSize({ width: 1400, height: 1400 });
  await open("scripts/bake-desk.stills.ts");
  await page.evaluate(() => document.fonts.load("100px Rakkas"));
  await page.evaluate(() => window.pile());
  const heap = await sharp(await page.locator("canvas").screenshot({ omitBackground: true }))
    .webp({ quality: 88, alphaQuality: 90 })
    .toFile("public/desk/pile.webp");
  console.log(`public/desk/pile.webp, ${Math.round(heap.size / 1000)} kB`);
}

const products = [...(await readFile("src/constants/projects.ts", "utf8")).matchAll(/image: "\/work\/([\w-]+)\.jpg"/g)].map((match) => match[1]);
await page.setViewportSize({ width: 1500, height: 1120 });
for (const slug of wants("products") ? products : []) {
  const long = `/work/${slug}-long.webp`;
  const picture = existsSync(`public${long}`) ? long : `/work/${slug}.jpg`;
  await open("scripts/bake-desk.stills.ts");
  await page.evaluate((src) => window.product(src), picture);
  const { size } = await sharp(await page.locator("canvas").screenshot({ omitBackground: true }))
    .webp({ quality: 90, alphaQuality: 90 })
    .toFile(`public/desk/${slug}.webp`);
  console.log(`public/desk/${slug}.webp, ${Math.round(size / 1000)} kB`);
}

await browser.close();
server.close();
