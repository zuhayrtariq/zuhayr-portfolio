// Draws the site's icons and the home page's link preview from the site itself.
// Usage: npm run dev, then: npm run images [base]   (base defaults to http://localhost:3000)
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const executablePath = process.env.CHROMIUM_PATH;
const browser = await chromium.launch(executablePath ? { executablePath } : { channel: "chrome" });

const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: "reduce" });
await page.goto(base, { waitUntil: "load" });
await page.evaluate(async () => {
  document.body.innerHTML = `
    <div style="position:relative;width:1200px;height:630px;overflow:hidden;background:#a8cbff;color:#0b1440">
      <img src="/desk/desk.webp" alt="" style="position:absolute;left:304px;top:-84px;width:1160px;max-width:none">
      <p style="position:absolute;left:64px;top:60px;margin:0;font:400 66px/1 var(--font-wide);letter-spacing:-0.02em">Zuhayr Tariq<br>builds whole<br>products.</p>
      <p style="position:absolute;left:64px;bottom:58px;margin:0;font-size:32px;line-height:1.3">Full-stack developer<br>in Islamabad</p>
    </div>`;
  await document.querySelector("img").decode();
  await document.fonts.ready;
});
await page.screenshot({ path: path.join(root, "src/app/opengraph-image.jpg"), type: "jpeg", quality: 90 });

/** A Z in the site's own type and colours. */
const icon = async (size, letter) => {
  await page.setViewportSize({ width: size, height: size });
  await page.evaluate(
    ([size, letter]) => {
      document.body.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 100 100" style="display:block;background:#a8cbff"><text x="50" y="50" text-anchor="middle" dominant-baseline="central" style="font-family:var(--font-wide)" font-size="${letter}" fill="#0b1440">Z</text></svg>`;
    },
    [size, letter]
  );
  return page.screenshot({ type: "png" });
};

await mkdir(path.join(root, "public/icons"), { recursive: true });
await writeFile(path.join(root, "public/icons/icon-192.png"), await icon(192, 88));
await writeFile(path.join(root, "public/icons/icon-512.png"), await icon(512, 88));
await writeFile(path.join(root, "src/app/apple-icon.png"), await icon(180, 88));
await writeFile(path.join(root, "src/app/icon.png"), await icon(96, 96));

// A .ico file is a short header in front of a PNG.
const png = await icon(48, 96);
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
