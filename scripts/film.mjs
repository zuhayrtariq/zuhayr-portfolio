// Films a walk past the five screens on the desk, for a profile or a post. Needs ffmpeg.
// Usage: npm run film [out.mp4]   (FPS=30, STILLS=0,3,8 draws only those seconds, as pictures)
import { build } from "esbuild";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { chromium } from "playwright-core";
import { siteFonts } from "./fonts.mjs";

const out = process.argv[2] ?? "film.mp4";
const fps = Number(process.env.FPS ?? 30);
const SIZE = { width: 1920, height: 1080 };
const SCREENS = [
  { slug: "starling-mx", title: "Starling MX", kind: "A knowledge platform for companies. I’m the lead developer." },
  { slug: "runes", title: "Runes", kind: "The website of a card game app with more than 60,000 players." },
  { slug: "analytra", title: "Analytra", kind: "Analytics for marketing teams. Ask it a question in plain English." },
  { slug: "hypecaster", title: "Hypecaster", kind: "Makes short video ads, from the script to the captions." },
  { slug: "yip", title: "Yip", kind: "A pet adoption platform. I built all of it on my own." },
];

/** The name in Urdu, as the site draws it. */
const sign = (await readFile("src/components/site/urdu-name.tsx", "utf8")).match(/<svg[\s\S]*<\/svg>/)[0].replace("className={className}", "");

const html = `<!doctype html><title>film</title><style>${await siteFonts()}
  body { margin: 0; background: #f7b027; color: #3d0a1c; font: 500 44px/1.28 "Alegreya Sans", sans-serif; overflow: hidden }
  canvas { position: fixed; inset: 0; width: 100vw; height: 100vh }
  h1, h2 { margin: 0; font: 400 124px/0.93 Rakkas, serif }
  p { margin: 32px 0 0 }
  div { position: fixed; opacity: 0 }
  #wall { inset: 0; opacity: 1; transform-origin: 0 0 }
  #sign { color: #d6233d }
  #sign svg { display: block; width: 100% }
  #start { left: 96px; top: 340px; width: 780px }
  #card { left: 96px; bottom: 96px; width: 520px; padding: 40px 44px 44px; background: #3d0a1c; color: #fff }
  #card h2 { font-size: 80px }
  #card p { margin-top: 18px; font-size: 34px }
  #end { left: 0; right: 0; top: 72px; text-align: center }
  #end h2 { font-size: 120px }
  #end p { margin-top: 14px }
</style><div id="wall"><div id="sign">${sign}</div></div><canvas></canvas>
<div id="start"><h1>I’m Zuhayr Tariq, and this is my desk</h1></div>
<div id="card"><h2></h2><p></p></div>
<div id="end"><h2>Zuhayr Tariq</h2><p>Full-stack developer</p></div>`;

const server = createServer(async (request, response) => {
  const url = new URL(request.url, "http://localhost");
  if (url.pathname === "/") {
    response.setHeader("content-type", "text/html; charset=utf-8");
    return response.end(html);
  }
  const path = url.pathname === "/_next/image" ? url.searchParams.get("url") : url.pathname;
  response.end(await readFile(`public${path}`).catch(() => ""));
}).listen(0);

const { outputFiles } = await build({
  entryPoints: ["scripts/film.ts"],
  bundle: true,
  write: false,
  format: "iife",
  alias: { "@": `${process.cwd()}/src` },
  logLevel: "error",
});
/** Opens the film in a browser of its own, and returns how long it lasts and what draws one moment of it. */
const open = async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  });
  const page = await browser.newPage({ viewport: SIZE });
  page.on("pageerror", (error) => console.error(error));
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.addScriptTag({ content: outputFiles[0].text });
  const length = await page.evaluate(([pictures, names]) => window.film(pictures, names), [SCREENS.map(({ slug }) => `/work/${slug}-long.webp`), SCREENS]);
  const at = async (seconds, options = {}) => {
    await page.evaluate((time) => window.draw(time), seconds);
    return page.screenshot({ type: "jpeg", quality: 95, ...options });
  };
  return { length, at, close: () => browser.close() };
};

if (process.env.STILLS) {
  const { at, close } = await open();
  for (const second of process.env.STILLS.split(",")) await at(Number(second), { path: out.replace(/\.\w+$/, `-${second}.jpg`) });
  await close();
} else {
  const video = spawn(
    "ffmpeg",
    ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out],
    { stdio: ["pipe", "inherit", "inherit"] }
  );
  // A few browsers draw at once, each its own share of the frames, and the frames are put back in order.
  const cameras = await Promise.all(Array.from({ length: 3 }, open));
  const [{ length }] = cameras;
  const frames = Math.round(length * fps);
  for (let frame = 0; frame < frames; frame += cameras.length) {
    const drawn = await Promise.all(cameras.map(({ at }, index) => (frame + index < frames ? at((frame + index) / fps) : undefined)));
    for (const picture of drawn) if (picture && !video.stdin.write(picture)) await once(video.stdin, "drain");
    if (frame % 60 === 0) console.log(`${frame} of ${frames} frames`);
  }
  video.stdin.end();
  await once(video, "close");
  await Promise.all(cameras.map(({ close }) => close()));
  console.log(`${out}, ${length.toFixed(1)} seconds`);
}
server.close();
