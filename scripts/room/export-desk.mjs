// Writes the desk and everything around it as one GLB, for the Blender scripts beside this file.
// Usage: node scripts/room/export-desk.mjs out.glb
import { build } from "esbuild";
import { writeFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import { siteFonts } from "../fonts.mjs";

const out = process.argv[2] ?? "desk.glb";
const { outputFiles } = await build({
  entryPoints: ["scripts/room/export-desk.ts"],
  bundle: true,
  write: false,
  format: "iife",
  alias: { "@": `${process.cwd()}/src` },
  logLevel: "error",
});
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage();
page.on("pageerror", (error) => console.error(error));
await page.setContent(`<!doctype html><style>${await siteFonts()} :root{--font-poster:"Rakkas"}</style>`);
await page.addScriptTag({ content: outputFiles[0].text });
await writeFile(out, Buffer.from(await page.evaluate(() => window.save()), "base64"));
await browser.close();
console.log(out);
