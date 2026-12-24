// Films the silent preview of the tour that the home page shows, from the scenes in src/constants/trailer.ts. Needs ffmpeg.
// Run it after changing how the room or the people look: `npm run trailer`. `npm run trailer work cv` films only those two
// again, and takes the others from the last time. DRAFT=1 makes a small and quick one, to see whether the scenes are right.
import { build } from "esbuild";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { siteFonts } from "../fonts.mjs";

const draft = Boolean(process.env.DRAFT);
const [WIDE, HIGH, FPS] = draft ? [640, 360, 12] : [1600, 900, 24];
/** How many scenes are filmed at the same time. */
const AT_ONCE = Number(process.env.AT_ONCE ?? 3);
const parts = join(tmpdir(), draft ? "trailer-draft" : "trailer");
await mkdir(parts, { recursive: true });

const { outputFiles } = await build({
  entryPoints: ["scripts/room/trailer.ts"],
  bundle: true,
  write: false,
  format: "esm",
  alias: { "@": `${process.cwd()}/src` },
  logLevel: "error",
});
const fonts = `${await siteFonts("&family=Anek+Latin:wght@500..700")} :root{--font-poster:"Rakkas";--font-text:"Alegreya Sans";--font-plain:"Anek Latin"}`;
const server = createServer(async ({ url }, response) => {
  const { pathname } = new URL(url, "http://localhost");
  if (pathname === "/") return response.setHeader("content-type", "text/html").end(`<!doctype html><title>room</title><style>${fonts} body{margin:0}</style><canvas></canvas><script type="module" src="/trailer.js"></script>`);
  if (pathname === "/trailer.js") return response.setHeader("content-type", "text/javascript").end(outputFiles[0].text);
  response.end(await readFile(`public${pathname}`).catch(() => ""));
}).listen(0);

/** Starts ffmpeg, and gives what ends it. */
const ffmpeg = (...args) => {
  const run = spawn("ffmpeg", ["-y", "-loglevel", "error", ...args], { stdio: ["pipe", "inherit", "inherit"], env: { ...process.env, SVT_LOG: "1" } });
  const closed = once(run, "close").then(([code]) => {
    if (code) throw new Error(`ffmpeg stopped with ${code}`);
  });
  return { input: run.stdin, closed };
};

const open = async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  });
  const page = await browser.newPage({ viewport: { width: WIDE, height: HIGH } });
  page.setDefaultTimeout(300_000);
  page.on("pageerror", (error) => console.error(error));
  /** Where people stand depends on the scene before, so every scene starts from the beginning. */
  const start = async () => {
    await page.goto(`http://localhost:${server.address().port}/`);
    await page.waitForFunction(() => window.frame);
  };
  return { page, start, close: () => browser.close() };
};

const first = await open();
await first.start();
const clips = await first.page.evaluate(() => window.clips);
await first.close();

/** A piece that has changed in the list gets another name, so it is filmed again. */
const file = (clip) => join(parts, `${Object.values(clip).join("-")}.mkv`);
const wanted = process.argv.slice(2);
const there = async (clip) => Boolean(await stat(file(clip)).catch(() => null));
const queue = [];
for (const clip of clips) if (!wanted.length || wanted.includes(clip.id) || !(await there(clip))) queue.push(clip);

await Promise.all(
  Array.from({ length: Math.min(AT_ONCE, queue.length) }, async () => {
    const { page, start, close } = await open();
    for (let clip = queue.shift(); clip; clip = queue.shift()) {
      const began = Date.now();
      await start();
      await page.evaluate((all) => window.begin(...all), [clip, WIDE, HIGH]);
      const { input, closed } = ffmpeg("-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(FPS), "-i", "-", "-c:v", "libx264", "-crf", "8", "-preset", "fast", "-pix_fmt", "yuv420p", file(clip));
      for (let left = Math.round(clip.long * FPS); left > 0; left--) {
        const picture = Buffer.from(await page.evaluate((seconds) => window.frame(seconds), 1 / FPS), "base64");
        if (!input.write(picture)) await once(input, "drain");
      }
      input.end();
      await closed;
      console.log(`${clip.id} from ${clip.from} s, ${Math.round((Date.now() - began) / 1000)} s`);
    }
    await close();
  }),
);
server.close();

const inputs = clips.flatMap((clip) => ["-i", file(clip)]);
const joined = `${clips.map((_, index) => `[${index}:v]`).join("")}concat=n=${clips.length}:v=1`;
const out = draft ? parts : "public/room";
/** AV1 for the browsers that can play it, and H.264 for the others, each in a size for a phone and one for a wide window. */
const AV1 = ["-c:v", "libsvtav1", "-crf", "46", "-preset", draft ? "8" : "4"];
const H264 = ["-c:v", "libx264", "-crf", "28", "-preset", draft ? "fast" : "slow", "-movflags", "+faststart"];
const FILMS = [
  ["trailer.webm", HIGH, AV1],
  ["trailer.mp4", HIGH, H264],
  ["trailer-small.webm", 540, AV1],
  ["trailer-small.mp4", 540, H264],
];
for (const [name, high, how] of draft ? FILMS.slice(0, 2) : FILMS) {
  const path = join(out, name);
  await ffmpeg(...inputs, "-filter_complex", `${joined},scale=-2:${high}:flags=lanczos[film]`, "-map", "[film]", "-an", "-pix_fmt", "yuv420p", ...how, "-g", String(FPS * 2), path).closed;
  console.log(`${path}, ${Math.round((await stat(path)).size / 1000)} kB`);
}
