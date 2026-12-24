import { QUESTIONS } from "@/constants/tour";
import { about, whole } from "@/lib/ai-bill";
import { INK, lines, round, sheet, write, type Fonts, type Pen } from "./pen";
import { BILLS } from "./receipt";
import { faisalMosque, hills } from "./scenery";

const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

/** One line of the session on the left monitor. */
interface Line {
  /** When it appears, in seconds from the start of its part. */
  at: number;
  kind: "me" | "claude" | "tool" | "more" | "add" | "drop" | "good" | "head";
  text: string;
}

/**
 * A working session with Claude Code, played back. It is an example: a small dashboard that warns people before a
 * contract expires, which is the kind of tool described on the site's own pages.
 */
export const SESSION: Record<"research" | "plan" | "build" | "review", { lines: Line[]; long: number }> = {
  research: {
    long: 7,
    lines: [
      { at: 0.2, kind: "me", text: "Compare three ways to email people before a contract expires. List what each costs." },
      { at: 1.6, kind: "tool", text: "Read  db/schema.sql, docs/contracts.md" },
      { at: 2.4, kind: "tool", text: "Search  scheduled jobs, queues, database triggers" },
      { at: 3.3, kind: "claude", text: "A daily job is enough here. It costs least and is the easiest to test." },
      { at: 4.2, kind: "more", text: "Queue: adds a service to run." },
      { at: 4.7, kind: "more", text: "Trigger: hard to test and to change." },
      { at: 5.2, kind: "more", text: "Daily job: one file, no new service." },
    ],
  },
  plan: {
    long: 6,
    lines: [
      { at: 0.2, kind: "me", text: "Use the daily job. Write the plan first. No code yet." },
      { at: 1.5, kind: "head", text: "Plan" },
      { at: 1.9, kind: "more", text: "1  Find contracts that end within 30 days" },
      { at: 2.3, kind: "more", text: "2  Send one email to each owner, with the PDF" },
      { at: 2.7, kind: "more", text: "3  Record what was sent, so nobody gets it twice" },
      { at: 3.1, kind: "more", text: "4  Test with a fixed date" },
      { at: 4.2, kind: "me", text: "Add a second reminder after 7 days. Then go ahead." },
    ],
  },
  build: {
    long: 7.5,
    lines: [
      { at: 0.2, kind: "tool", text: "Write  jobs/expiring-contracts.ts" },
      { at: 0.7, kind: "add", text: "+ const due = await db.contract.findMany({" },
      { at: 1.0, kind: "add", text: "+   where: { endsAt: { lte: addDays(today, 30) } }," },
      { at: 1.3, kind: "add", text: "+ });" },
      { at: 1.7, kind: "add", text: "+ for (const contract of due) await remind(contract);" },
      { at: 2.6, kind: "tool", text: "Write  jobs/expiring-contracts.test.ts" },
      { at: 3.5, kind: "tool", text: "Run  npm test" },
      { at: 4.7, kind: "drop", text: "  1 failed: a reminder is sent twice" },
      { at: 5.6, kind: "claude", text: "The log is written after the email. I will write it first." },
      { at: 6.6, kind: "good", text: "  6 passed" },
    ],
  },
  review: {
    long: 6.5,
    lines: [
      { at: 0.2, kind: "me", text: "Show me the changes. I will read them before they go live." },
      { at: 1.2, kind: "tool", text: "3 files changed" },
      { at: 1.7, kind: "add", text: "+ await log.create({ contractId, sentAt });" },
      { at: 2.1, kind: "add", text: "+ await sendReminder(owner, contract.pdf);" },
      { at: 3.0, kind: "me", text: "Rename remind to sendReminder, and test an owner with no email address." },
      { at: 4.3, kind: "good", text: "  7 passed" },
      { at: 5.2, kind: "good", text: "Approved and deployed" },
    ],
  },
};

export type Part = keyof typeof SESSION;

const COLOUR: Record<Line["kind"], string> = {
  me: "#fff3dc",
  claude: "#ffd9b0",
  tool: "#8fd0ff",
  more: "#d9c5b4",
  add: "#9fe0a8",
  drop: "#ff9b8f",
  good: "#9fe0a8",
  head: "#f7b027",
};

/** Draws the session as it stands `t` seconds into one of its parts. */
export const drawSession = (pen: Pen, part: Part, t: number, fonts: Fonts) => {
  const { width: w, height: h } = pen.canvas;
  pen.fillStyle = "#1a0b12";
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = "#2b131d";
  pen.fillRect(0, 0, w, h * 0.085);
  pen.font = `600 ${h * 0.038}px ${fonts.plain}`;
  pen.fillStyle = "#f3d9c4";
  pen.textBaseline = "middle";
  pen.fillText("Claude Code", w * 0.03, h * 0.045);
  pen.textAlign = "right";
  pen.fillStyle = "#a98791";
  pen.fillText("contracts-dashboard", w * 0.97, h * 0.045);
  pen.textAlign = "left";
  pen.textBaseline = "alphabetic";
  const size = h * 0.047;
  const step = size * 1.42;
  const [left, wide] = [w * 0.075, w * 0.88];
  let y = h * 0.165;
  for (const line of SESSION[part].lines) {
    if (t < line.at) break;
    const since = t - line.at;
    const code = line.kind === "add" || line.kind === "drop" || line.kind === "good" || line.kind === "tool";
    pen.font = `${line.kind === "me" || line.kind === "head" ? 700 : 500} ${code ? size * 0.8 : size}px ${code ? MONO : fonts.text}`;
    // What I write is typed; the rest appears at once.
    const text = line.kind === "me" ? line.text.slice(0, Math.floor(since * 60)) : line.text;
    if (line.kind === "me") {
      const rows = lines(pen, line.text, wide).length;
      round(pen, w * 0.03, y - size * 1.12, w * 0.94, step * rows + size * 0.42, size * 0.3, "#3a1a27");
      pen.fillStyle = INK.marigold;
      pen.fillText(">", w * 0.045, y);
    } else if (line.kind === "claude" || line.kind === "tool") {
      pen.beginPath();
      pen.arc(w * 0.052, y - size * 0.3, size * 0.2, 0, 7);
      pen.fillStyle = line.kind === "claude" ? "#d97757" : "#8fd0ff";
      pen.fill();
    }
    pen.fillStyle = COLOUR[line.kind];
    y = write(pen, text, left, y, wide, step);
    if (line.kind === "me") y += size * 0.45;
  }
  // The place where I write.
  pen.strokeStyle = "#5b2a3a";
  pen.lineWidth = 2;
  pen.strokeRect(w * 0.03, h * 0.895, w * 0.94, h * 0.075);
  pen.fillStyle = INK.marigold;
  pen.font = `700 ${size}px ${fonts.text}`;
  pen.fillText(">", w * 0.045, h * 0.948);
  if (t % 1 < 0.55) pen.fillRect(w * 0.072, h * 0.912, size * 0.09, size * 0.95);
};

/** The dashboard that is being built, on the right monitor. `done` goes from 0, an empty page, to 1. */
export const drawDashboard = (pen: Pen, done: number, fonts: Fonts) => {
  const { width: w, height: h } = pen.canvas;
  const show = (from: number, to: number) => Math.min(1, Math.max(0, (done - from) / (to - from)));
  pen.fillStyle = "#fbf3e6";
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = INK.maroon;
  pen.fillRect(0, 0, w * 0.17, h);
  for (let i = 0; i < 5; i++) round(pen, w * 0.025, h * (0.17 + i * 0.085), w * (0.075 + ((i * 7) % 4) * 0.012), h * 0.022, 6, i ? "#8f4a5c" : INK.marigold);
  pen.fillStyle = INK.deep;
  pen.font = `700 ${h * 0.062}px ${fonts.plain}`;
  pen.textBaseline = "alphabetic";
  pen.fillText("Contracts", w * 0.2, h * 0.12);
  const cards: [string, string, string][] = [["Active", "128", INK.pine], ["End within 30 days", "9", "#d98a12"], ["Missed this year", "0", INK.crimson]];
  cards.forEach(([name, value, colour], i) => {
    const on = show(0.05 + i * 0.07, 0.2 + i * 0.07);
    if (!on) return;
    pen.globalAlpha = on;
    const x = w * (0.2 + i * 0.262);
    round(pen, x, h * 0.17, w * 0.245, h * 0.19, 10, "#ffffff");
    pen.fillStyle = colour;
    pen.font = `700 ${h * 0.095}px ${fonts.plain}`;
    pen.fillText(value, x + w * 0.016, h * 0.275);
    pen.fillStyle = "#6b4a50";
    pen.font = `500 ${h * 0.036}px ${fonts.plain}`;
    pen.fillText(name, x + w * 0.016, h * 0.332);
    pen.globalAlpha = 1;
  });
  const rows: [string, string, number, string][] = [
    ["Drilling services", "12 Jan", 0.86, INK.crimson],
    ["Pump maintenance", "20 Jan", 0.7, "#d98a12"],
    ["Site catering", "2 Feb", 0.55, "#d98a12"],
    ["Pipe inspection", "18 Mar", 0.4, INK.pine],
    ["Transport", "30 Apr", 0.25, INK.pine],
  ];
  round(pen, w * 0.2, h * 0.4, w * 0.769, h * 0.55, 10, "#ffffff");
  rows.forEach(([name, date, part, colour], i) => {
    const on = show(0.3 + i * 0.08, 0.42 + i * 0.08);
    if (!on) return;
    const y = h * (0.485 + i * 0.1);
    pen.globalAlpha = on;
    pen.fillStyle = INK.deep;
    pen.font = `500 ${h * 0.042}px ${fonts.plain}`;
    pen.fillText(name, w * 0.22, y);
    pen.fillStyle = "#6b4a50";
    pen.fillText(date, w * 0.86, y);
    round(pen, w * 0.5, y - h * 0.03, w * 0.32, h * 0.028, h * 0.014, "#f1e4d2");
    round(pen, w * 0.5, y - h * 0.03, w * 0.32 * part * on, h * 0.028, h * 0.014, colour);
    pen.globalAlpha = 1;
  });
  const sent = show(0.86, 0.95);
  if (sent) {
    pen.globalAlpha = sent;
    round(pen, w * 0.6, h * (0.86 + 0.05 * (1 - sent)), w * 0.36, h * 0.095, 10, INK.pine);
    pen.fillStyle = INK.paper;
    pen.font = `600 ${h * 0.04}px ${fonts.plain}`;
    pen.fillText("Reminders sent to 9 owners", w * 0.62, h * (0.918 + 0.05 * (1 - sent)));
    pen.globalAlpha = 1;
  }
};

/** The four bills on the right monitor, while the printer prints them. `done` counts how many have been printed. */
export const drawBills = (pen: Pen, done: number, fonts: Fonts) => {
  const { width: w, height: h } = pen.canvas;
  pen.fillStyle = INK.deep;
  pen.fillRect(0, 0, w, h);
  pen.textBaseline = "alphabetic";
  pen.textAlign = "left";
  pen.fillStyle = INK.cream;
  pen.font = `${h * 0.1}px ${fonts.poster}`;
  pen.fillText(`${whole.format(QUESTIONS)} questions a month`, w * 0.055, h * 0.17);
  const most = BILLS[0].bill.total;
  BILLS.forEach(({ name, bill }, i) => {
    const on = Math.min(1, Math.max(0, done - i));
    if (!on) return;
    const y = h * (0.265 + i * 0.178);
    const last = i === BILLS.length - 1;
    pen.globalAlpha = Math.min(1, on * 2);
    pen.fillStyle = INK.cream;
    pen.font = `500 ${h * 0.047}px ${fonts.text}`;
    pen.fillText(name, w * 0.055, y + h * 0.02);
    const wide = w * 0.52 * (bill.total / most) * on;
    round(pen, w * 0.055, y + h * 0.045, wide, h * 0.07, 4, i ? INK.marigold : INK.crimson);
    pen.fillStyle = last ? INK.marigold : INK.cream;
    pen.font = `700 ${h * 0.068}px ${fonts.text}`;
    pen.fillText(about(bill.total), w * 0.055 + wide + w * 0.016, y + h * 0.103);
    pen.globalAlpha = 1;
  });
};

/** The small screens and the photo on the desk, which stay as they are. */
export const drawStills = (fonts: Fonts) => {
  const side = sheet(640, 400);
  drawSession(side.pen, "plan", 99, fonts);

  const far = sheet(640, 400);
  far.pen.fillStyle = "#fbf3e6";
  far.pen.fillRect(0, 0, 640, 400);
  far.pen.fillStyle = INK.deep;
  far.pen.font = `700 34px ${fonts.plain}`;
  far.pen.fillText("Cost of each question", 34, 60);
  [0.92, 0.86, 0.61, 0.58, 0.32, 0.27, 0.19, 0.16].forEach((v, i) => round(far.pen, 36 + i * 72, 360 - v * 250, 46, v * 250, 6, i < 2 ? INK.crimson : i < 4 ? INK.marigold : INK.pine));

  const mini = sheet(64, 64);
  mini.pen.fillStyle = "#f3efe8";
  mini.pen.fillRect(0, 0, 64, 64);

  const photo = sheet(360, 460);
  const { pen } = photo;
  const sky = pen.createLinearGradient(0, 0, 0, 460);
  sky.addColorStop(0, "#5fa6dc");
  sky.addColorStop(1, "#ffe9c4");
  pen.fillStyle = sky;
  pen.fillRect(0, 0, 360, 460);
  hills(pen, 360, 460, [210, 270, 220, 280, 240], "#6f8fa6");
  hills(pen, 360, 460, [120, 170, 150, 190, 130], "#3f6e58");
  faisalMosque(pen, 180, 396, 230);
  hills(pen, 360, 460, [70, 52, 66, 48, 64], INK.pine);
  return { side: side.canvas, far: far.canvas, mini: mini.canvas, photo: photo.canvas };
};
