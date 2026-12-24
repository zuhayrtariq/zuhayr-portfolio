// Draws the site's icons and the home page's link preview from the site itself.
// Usage: npm run dev, then: npm run images [base]   (base defaults to http://localhost:3000)
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import sharp from "sharp";

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const executablePath = process.env.CHROMIUM_PATH;
const browser = await chromium.launch(executablePath ? { executablePath } : { channel: "chrome" });

/** The name in Urdu, as the casual look draws it. */
const [, shape] = (await readFile(path.join(root, "src/components/site/urdu-name.tsx"), "utf8")).match(/id="name-casual"\s+d="([^"]+)"/);
const sign = `<svg viewBox="0 0 1000 286" width="100%" fill="currentColor"><path d="${shape}"/></svg>`;

const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: "reduce" });
// Only the page's fonts and styles are wanted. Its scripts would put the page back.
await page.route("**/*.js*", (route) => route.abort());
await page.goto(base, { waitUntil: "load" });
await page.evaluate(async (sign) => {
  // The middle of the room and its size, with the name and the picture placed from there as desk.module.css does.
  const [x, y, unit] = [826, 368, 602];
  document.body.innerHTML = `
    <div style="position:relative;width:1200px;height:630px;overflow:hidden;background:#f7b027;color:#3d0a1c">
      <div style="position:absolute;left:${x - 0.475 * unit}px;top:${y - 0.57 * unit}px;width:${0.785 * unit}px;color:#d6233d">${sign}</div>
      <img src="/desk/room.webp" alt="" style="position:absolute;left:${x - 0.72 * unit}px;top:${y - 0.6 * unit}px;width:${1.44 * unit}px;max-width:none">
      <p style="position:absolute;left:60px;top:60px;margin:0;font:400 100px/0.93 var(--font-poster)">Zuhayr<br>Tariq</p>
      <p style="position:absolute;left:60px;bottom:52px;margin:0;font:500 38px/1.2 var(--font-text)">I build your<br>product from<br>research to launch</p>
    </div>`;
  await document.querySelector("img").decode();
  await document.fonts.ready;
}, sign);
await page.screenshot({ path: path.join(root, "src/app/opengraph-image.jpg"), type: "jpeg", quality: 90 });

/** Zuhayr's initials in the site's own type and colours. */
const icon = async (size, letter) => {
  await page.setViewportSize({ width: size, height: size });
  await page.evaluate(
    ([size, letter]) => {
      document.body.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 100 100" style="display:block;background:#f7b027"><text x="50" y="50" text-anchor="middle" dominant-baseline="central" style="font-family:var(--font-poster)" font-size="${letter}" letter-spacing="-2" fill="#3d0a1c">ZT</text></svg>`;
    },
    [size, letter]
  );
  return page.screenshot({ type: "png" });
};

await mkdir(path.join(root, "public/icons"), { recursive: true });
await writeFile(path.join(root, "public/icons/icon-192.png"), await icon(192, 62));
await writeFile(path.join(root, "public/icons/icon-512.png"), await icon(512, 62));
await writeFile(path.join(root, "src/app/apple-icon.png"), await icon(180, 62));
await writeFile(path.join(root, "src/app/icon.png"), await icon(96, 68));

// A .ico file is a short header in front of a PNG.
const png = await sharp(await icon(48, 68)).ensureAlpha().png({ palette: false }).toBuffer();
const header = Buffer.alloc(22);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(1, 4);
header.writeUInt8(48, 6);
header.writeUInt8(48, 7);
header.writeUInt16LE(1, 10);
header.writeUInt16LE(32, 12);
header.writeUInt32LE(png.length, 14);
header.writeUInt32LE(22, 18);
await writeFile(path.join(root, "src/app/favicon.ico"), Buffer.concat([header, png]));

await browser.close();
