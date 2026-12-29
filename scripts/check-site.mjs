// Loads every page of a running copy of the site in a real browser, at a laptop and a phone
// size and in both looks, and reports anything broken. It also proves the promise the /upwork pages make:
// that nothing on them gives a way to reach Zuhayr outside Upwork, and no link leaves them.
//
// Usage: npm run build && npm start, then: npm run check -- [base] [start of the path]
//        (base defaults to http://localhost:3000, and every page is checked unless a path such as /upwork is given. A single / is the home page)
import { chromium } from "playwright-core";
import { readFile } from "node:fs/promises";

const base = (process.argv[2] ?? process.env.BASE ?? "http://localhost:3000").replace(/\/$/, "");

const slugs = [...(await readFile("src/constants/projects.ts", "utf8")).matchAll(/^\s+slug: "([^"]+)"/gm)].map((m) => m[1]);
const focuses = [...(await readFile("src/constants/focus.ts", "utf8")).matchAll(/^\s+slug: "([^"]+)"/gm)].map((m) => m[1]);

const only = process.argv[3];
const pages = ["/", "/work", ...slugs.map((slug) => `/work/${slug}`), "/about", "/lab", "/room"];
// The page about hiring Zuhayr directly has no copy for Upwork.
const upworkPages = [...pages.map((path) => (path === "/" ? "/upwork" : `/upwork${path}`)), ...focuses.map((slug) => `/upwork/${slug}`)];
const routes = [...pages, "/hire", ...upworkPages, "/no-such-page", "/upwork/no-such-page"].filter(
  (path) => !only || (only === "/" ? path === "/" : path.startsWith(only))
);

/** Anything that would let a client get in touch outside Upwork, as it could appear in a page's HTML. */
const CONTACT = [
  /mailto:/i,
  /\btel:/i,
  /@gmail|gmail\.com/i,
  /zuhayrtariq4/i,
  /\+92|304[\s-]?1420123/,
  /wa\.link|wa\.me|whatsapp/i,
  /linkedin/i,
  /github\.com/i,
  /@zuhayrtariq|twitter\.com\//i,
  /cv\.pdf|résumé/i,
  /name="(email|phone)"/i,
];

// CHROMIUM_PATH points at another copy of Chromium where Chrome is not installed.
const executablePath = process.env.CHROMIUM_PATH;
// The 3D is drawn by the processor, so the check needs no graphics card.
const args = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
const browser = await chromium.launch(executablePath ? { executablePath, args } : { channel: "chrome", args });
let problems = 0;
const fail = (where, what) => {
  problems++;
  console.log(`FAIL ${where}\n     ${[].concat(what).join("\n     ")}`);
};

/** Waits until the server answers, for when it is restarted while the check runs. */
const serverUp = async () => {
  for (let i = 0; i < 60; i++) {
    if (await fetch(base + "/robots.txt").then((r) => r.ok, () => false)) return;
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`Nothing is answering at ${base}.`);
};
const unreachable = (text) => /ERR_CONNECTION|ERR_EMPTY_RESPONSE|Failed to fetch|fetch failed|ECONNREFUSED/i.test(text);

/** One page at one size. Returns what is wrong with it, as a list of sentences. */
const visit = async (route, width, height) => {
  const missing = route.includes("no-such");
  const inUpwork = route.startsWith("/upwork");
  const phone = width < 700;
  const context = await browser.newContext({ viewport: { width, height }, isMobile: phone, hasTouch: phone });
  try {
    // The analytics script may load, but these visits are not counted as visitors.
    await context.route(/\/_vercel\/(insights\/(view|event)|speed-insights\/vitals)/, (r) => r.fulfill({ status: 200, body: "" }));
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(`page error: ${e.message.slice(0, 200)}`));
    page.on("console", (m) => {
      const text = m.text();
      if (m.type() === "error" && !/_vercel\//.test(text + m.location().url) && !(missing && /404/.test(text))) errors.push(`console: ${text.slice(0, 200)}`);
    });
    page.on("response", (r) => {
      if (r.status() >= 400 && !/_vercel\//.test(r.url()) && !(missing && r.url() === base + route)) errors.push(`http ${r.status()}: ${r.url().replace(base, "")}`);
    });

    const response = await page.goto(base + route, { waitUntil: "networkidle" });
    await page.waitForTimeout(300);
    const total = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < total; y += height * 0.9) {
      await page.evaluate((to) => window.scrollTo({ top: to, behavior: "instant" }), y);
      await page.waitForTimeout(60);
    }
    await page.waitForLoadState("networkidle");

    const expected = missing ? 404 : 200;
    if (response.status() !== expected) errors.push(`status ${response.status()}, expected ${expected}`);

    for (const look of ["casual", "professional"]) {
      const wrong = (what) => errors.push(`${look}: ${what}`);
      await page.evaluate((next) => (document.documentElement.dataset.astryxTheme = next), look);
      await page.waitForTimeout(400);
      const seen = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - innerWidth,
        h1: [...document.querySelectorAll("h1")].filter((h) => h.checkVisibility()).length,
        links: [...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")),
        text: document.body.innerText,
        forms: [...document.querySelectorAll("form")].map((f) => [...f.querySelectorAll("[name]")].map((el) => el.getAttribute("name")).join(",")),
      }));
      if (seen.h1 !== 1) wrong(`${seen.h1} h1 elements`);
      if (seen.overflow > 0) wrong(`scrolls sideways by ${seen.overflow}px`);

      if (inUpwork) {
        // Every link is to Upwork, to a live product or employer, to a picture, or to another page of this copy.
        const leaving = seen.links.filter((href) => href.startsWith("/") && !/^\/(upwork|_next)([/#]|$)|^\/work\/[\w-]+\.webp$/.test(href));
        if (leaving.length) wrong(`links that leave the Upwork copy: ${[...new Set(leaving)].join(", ")}`);
        for (const pattern of CONTACT)
          if (pattern.test(seen.text) || seen.links.some((href) => pattern.test(href))) wrong(`the page shows something matching ${pattern}`);
        if (seen.forms.some((names) => /email|phone/.test(names))) wrong("a form asks for an email or a phone number");
      }
    }
    return [...new Set(errors)];
  } finally {
    await context.close();
  }
};

/** Runs a check again if the server went away under it, which a restart in another terminal can do. */
const steady = async (check) => {
  for (let attempt = 0; ; attempt++) {
    const errors = await check().catch((e) => [String(e.message ?? e).slice(0, 200)]);
    if (attempt === 3 || !errors.some(unreachable)) return errors;
    await serverUp();
  }
};

const SIZES = [
  [1440, 900],
  [390, 844],
];

const checks = routes.flatMap((route) => [
  // The page as it is served, before any script runs.
  ...(route.startsWith("/upwork")
    ? [
        async () => {
          const found = await steady(async () => {
            const html = await (await fetch(base + route)).text();
            return CONTACT.filter((pattern) => pattern.test(html)).map((pattern) => `the HTML matches ${pattern}`);
          });
          if (found.length) fail(`${route} (served HTML)`, found);
        },
      ]
    : []),
  ...SIZES.map(([width, height]) => async () => {
    const errors = await steady(() => visit(route, width, height));
    if (errors.length) fail(`${route} at ${width}px`, errors);
    else console.log(`ok   ${route} at ${width}px`);
  }),
]);

// A few at a time: enough to be quick, few enough that pages still load at a normal speed.
const worker = async () => {
  for (let check = checks.shift(); check; check = checks.shift()) await check();
};
await Promise.all([worker(), worker(), worker(), worker()]);

await browser.close();
console.log(problems ? `\n${problems} problems` : `\nAll ${routes.length} pages are clean at both sizes and in both looks${routes.some((path) => path.startsWith("/upwork")) ? ", and the Upwork copy shows no contact details" : ""}.`);
process.exit(problems ? 1 : 0);
