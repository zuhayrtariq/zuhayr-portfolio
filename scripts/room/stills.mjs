// Takes the pictures of the room that the page shows where there is no 3D: the room before the tour starts, one picture
// for each part of the tour, and the link preview. Run it after finish.py, or after changing how the room looks:
// `node scripts/room/stills.mjs`. `node scripts/room/stills.mjs still cv` makes only those.
import { build } from "esbuild";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { chromium } from "playwright-core";
import sharp from "sharp";
import { siteFonts } from "../fonts.mjs";

/** The scene for each picture, after how many seconds it is taken, and from where if not from the scene's own camera. */
const SCENES = {
  welcome: { scene: ["welcome", 3, 25], look: { eye: [0.3, 1.16, 0.95], at: [-0.04, 1, -0.85], fov: 37 } },
  work: { scene: ["work", 0, 13] },
  why: { scene: ["why", 0, 8.6] },
  cv: { scene: ["cv", 5, 26] },
  claude: { scene: ["claude", 3, 15.5], look: { eye: [-0.1, 1.15, -0.94], at: [-0.22, 0.99, -1.96], fov: 28 } },
  clients: { scene: ["clients", 0, 8.6], look: { eye: [1.9, 1.56, -0.25], at: [2.0, 1.56, 2.48], fov: 38 } },
  contact: { scene: ["contact", 0, 15] },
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

if (wants("still")) {
  // The page behind the room has another colour in each look. What of it shows through is found by drawing the room on two grounds.
  await page.evaluate(() => window.scene());
  const [wide, high] = [1920, 1280];
  const drawn = [];
  for (const ground of ["rgb(40, 40, 40)", "rgb(216, 216, 216)"]) drawn.push(await sharp(await picture(wide / 1.25, high / 1.25, 1.875, ground)).removeAlpha().resize(wide, high, { kernel: "lanczos3" }).raw().toBuffer());
  const [dark, light] = drawn;
  // The corner of the picture is nothing but ground.
  const grounds = drawn.map((pixels) => (pixels[0] + pixels[1] + pixels[2]) / 3);
  const out = Buffer.alloc(wide * high * 4);
  for (let i = 0; i < out.length / 4; i++) {
    const grey = (pixels) => (pixels[i * 3] + pixels[i * 3 + 1] + pixels[i * 3 + 2]) / 3;
    const cover = 1 - (grey(light) - grey(dark)) / (grounds[1] - grounds[0]);
    if (cover < 0.012) continue;
    for (let c = 0; c < 3; c++) out[i * 4 + c] = Math.min(255, Math.max(0, Math.round((dark[i * 3 + c] - (1 - Math.min(1, cover)) * grounds[0]) / Math.min(1, cover))));
    out[i * 4 + 3] = Math.min(255, Math.round((cover > 0.985 ? 1 : cover) * 255));
  }
  await sharp(out, { raw: { width: wide, height: high, channels: 4 } }).webp({ quality: 82, alphaQuality: 90, effort: 6 }).toFile("public/room/still.webp");
  await said("still");
}

for (const [name, { scene, look }] of Object.entries(SCENES)) {
  if (!wants(name)) continue;
  await start();
  await page.evaluate((scene) => window.scene(...scene), scene);
  if (look) await page.evaluate((look) => window.look(look), look);
  await sharp(await picture(1200, 800, 1.5)).removeAlpha().resize(1200, 800, { kernel: "lanczos3" }).webp({ quality: 80, effort: 6 }).toFile(`public/room/${name}.webp`);
  await said(name);
}

if (wants("evening")) {
  await start();
  // For the home page. There is a card over the lower left of it.
  await page.evaluate(() => window.stand({ hour: 0.4, pendant: 0.35, stand: 0.85, desk: 0.7, sign: 0.85, screens: 0.8 }, { x: -1.75, z: -0.35, looks: [-0.55, 1.35, -1] }));
  await page.evaluate(() => window.seat({ perch: "table", x: 1.42, z: 0.84, ground: 0.76, looks: [2.4, 1.5, 2.2] }));
  await page.evaluate(() => window.look({ eye: [2.4, 1.6, 2.2], at: [-1.42, 0.92, -0.72], fov: 43.5, haze: 0.5 }));
  await sharp(await picture(2000, 1100, 1.25)).removeAlpha().resize(2000, 1100, { kernel: "lanczos3" }).webp({ quality: 80, effort: 6 }).toFile("public/room/evening.webp");
  await said("evening");
}

if (wants("preview")) {
  await start();
  await page.evaluate(() => window.scene("welcome", 0, 3.5));
  await page.evaluate(() => window.seat({ perch: "bench", x: 0.1, z: 2.24, ground: 0.46, looks: [8.4, 4.4, 9.6] }));
  await page.evaluate(() => window.look({ eye: [8.4, 5.4, 9.6], at: [0, 0.95, 0], fov: 27 }));
  const room = (await sharp(await picture(1200, 800, 1.5, "#f4a0b7")).png().toBuffer()).toString("base64");
  await page.evaluate(async (room) => {
    document.body.innerHTML = `
      <div style="position:relative;width:1200px;height:630px;overflow:hidden;background:#f4a0b7;color:#3d0a1c">
        <img src="data:image/png;base64,${room}" alt="" style="position:absolute;left:795px;top:322px;height:592px;translate:-50% -50%;mask-image:linear-gradient(90deg,transparent,#000 14%)">
        <p style="position:absolute;left:60px;top:56px;margin:0;font:400 92px/0.93 var(--font-poster)">Walk<br>through<br>my work<br>in 3D</p>
        <p style="position:absolute;left:60px;bottom:52px;margin:0;font:500 38px/1.2 var(--font-text)">Zuhayr Tariq,<br>full-stack developer</p>
      </div>`;
    await document.querySelector("img").decode();
    await document.fonts.ready;
  }, room);
  await page.screenshot({ path: "src/app/(main)/room/opengraph-image.jpg", type: "jpeg", quality: 90 });
  console.log("src/app/(main)/room/opengraph-image.jpg");
}

await browser.close();
server.close();
