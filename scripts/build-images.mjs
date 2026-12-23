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
await page.evaluate(() => document.fonts.ready);
await page.addStyleTag({
  content: `
    header, nextjs-portal, main > section > div > div:last-child > :not(:first-child), h1 ~ p:last-of-type { display: none !important }
    main > section:first-child > div { height: 630px; min-height: 0 !important }
  `,
});
// "Scroll down through it" makes no sense on a picture.
await page.evaluate(() => (document.querySelector("h1 + p").textContent = "Full-stack developer in Islamabad"));
await page.waitForTimeout(1500);
await page.screenshot({ path: path.join(root, "src/app/opengraph-image.jpg"), type: "jpeg", quality: 88 });

/** A Z in the site's own type and colours. */
const icon = async (size, letter) => {
  await page.setViewportSize({ width: size, height: size });
  await page.evaluate(
    ([size, letter]) => {
      document.body.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 100 100" style="display:block;background:#a8cbff"><text x="50" y="50" text-anchor="middle" dominant-baseline="central" font-family="${getComputedStyle(document.documentElement).getPropertyValue("--font-wide")}" font-size="${letter}" fill="#0b1440">Z</text></svg>`;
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
