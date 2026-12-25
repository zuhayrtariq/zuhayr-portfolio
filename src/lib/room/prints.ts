import { CLIENTS, RECORD, REVIEWS } from "@/constants/record";
import { fit, grain, INK, inside, lines, round, sheet, write, type Fonts, type Pen } from "./pen";
import { mazar, palm, hills } from "./scenery";
import type { RoomAbout } from "./types";

const SIZE = 2048;

const quote = (pen: Pen, fonts: Fonts, wide: number, high: number, index: number, ground: string, ink: string, mark: string) => {
  const review = REVIEWS[index];
  pen.fillStyle = ground;
  pen.fillRect(0, 0, wide, high);
  const edge = wide * 0.075;
  pen.textBaseline = "alphabetic";
  pen.textAlign = "left";
  // Five stars, as each of these jobs was rated.
  const star = wide * 0.021;
  for (let i = 0; i < 5; i++) {
    pen.beginPath();
    for (let k = 0; k < 10; k++) {
      const r = k % 2 ? star * 0.45 : star;
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      pen.lineTo(edge + star + i * star * 2.5 + Math.cos(a) * r, edge + star + Math.sin(a) * r);
    }
    pen.closePath();
    pen.fillStyle = mark;
    pen.fill();
  }
  const top = edge + star * 3.4;
  const foot = wide * 0.052;
  const room = high - top - foot * 2.6 - edge * 0.4;
  const font = (size: number) => `500 ${size}px ${fonts.text}`;
  const size = fit(pen, `“${review.quote}”`, font, wide - 2 * edge, room, wide * 0.082, 1.16);
  pen.font = font(size);
  pen.fillStyle = ink;
  write(pen, `“${review.quote}”`, edge, top + size * 0.85, wide - 2 * edge, size * 1.16);
  pen.font = `700 ${foot * 0.72}px ${fonts.text}`;
  pen.fillStyle = ink;
  pen.globalAlpha = 0.8;
  pen.fillText(`${review.job}, ${review.when}`, edge, high - edge * 0.9);
  pen.globalAlpha = 1;
};

const day = (text: string) => Date.parse(text) / 86_400_000;

/** Every contract as a bar on a line of time. */
const contracts = (pen: Pen, fonts: Fonts, wide: number, high: number) => {
  pen.fillStyle = INK.paper;
  pen.fillRect(0, 0, wide, high);
  const [left, right, top] = [wide * 0.035, wide * 0.965, high * 0.27];
  pen.fillStyle = INK.maroon;
  pen.font = `${high * 0.15}px ${fonts.poster}`;
  pen.textBaseline = "alphabetic";
  pen.fillText("Upwork contracts since April 2025", left, high * 0.18);
  const [from, to] = [day("2025-04-01"), day("2026-12-31")];
  const at = (d: number) => left + ((d - from) / (to - from)) * (right - left);
  pen.font = `500 ${high * 0.062}px ${fonts.text}`;
  for (const [name, date] of [["April 2025", "2025-04-01"], ["January 2026", "2026-01-01"], ["September", "2026-09-01"]] as const) {
    pen.fillStyle = "rgba(91,16,35,0.18)";
    pen.fillRect(at(day(date)), top - high * 0.01, 1.5, high * 0.66);
    pen.fillStyle = INK.maroon;
    pen.fillText(name, at(day(date)) + 6, high * 0.965);
  }
  const step = (high * 0.62) / CLIENTS.length;
  CLIENTS.forEach((client, i) => {
    for (const { start, end } of client.contracts) {
      const x = at(day(start));
      const until = end ? at(day(end)) : right;
      round(pen, x, top + i * step, Math.max(step * 0.62, until - x), step * 0.62, step * 0.31, end ? [INK.pine, INK.crimson, INK.blue][i % 3] : INK.marigold);
    }
  });
};

const score = (pen: Pen, fonts: Fonts, wide: number, high: number) => {
  pen.fillStyle = INK.crimson;
  pen.fillRect(0, 0, wide, high);
  pen.textAlign = "center";
  pen.textBaseline = "alphabetic";
  const middle = wide / 2;
  // A wreath of rays behind the number.
  pen.save();
  pen.translate(middle, high * 0.33);
  for (let i = 0; i < 32; i++) {
    pen.rotate(Math.PI / 16);
    pen.beginPath();
    pen.moveTo(-wide * 0.018, -wide * 0.33);
    pen.lineTo(0, -wide * (i % 2 ? 0.4 : 0.445));
    pen.lineTo(wide * 0.018, -wide * 0.33);
    pen.fillStyle = INK.marigold;
    pen.fill();
  }
  pen.beginPath();
  pen.arc(0, 0, wide * 0.315, 0, 7);
  pen.fillStyle = INK.paper;
  pen.fill();
  pen.restore();
  pen.fillStyle = INK.maroon;
  pen.font = `${wide * 0.215}px ${fonts.poster}`;
  pen.fillText(RECORD.jobSuccess, middle, high * 0.33 + wide * 0.045);
  pen.font = `700 ${wide * 0.052}px ${fonts.text}`;
  pen.fillText("Job Success Score", middle, high * 0.33 + wide * 0.13);
  pen.fillStyle = INK.paper;
  pen.font = `${wide * 0.125}px ${fonts.poster}`;
  pen.fillText("Top Rated Plus", middle, high * 0.715);
  pen.font = `500 ${wide * 0.064}px ${fonts.text}`;
  pen.fillText(`${RECORD.reviews} reviews, ${RECORD.rating} on average`, middle, high * 0.8);
  pen.fillText(`More than ${RECORD.hours} hours`, middle, high * 0.86);
  pen.textAlign = "left";
};

const degree = (pen: Pen, fonts: Fonts, wide: number, high: number) => {
  pen.fillStyle = INK.paper;
  pen.fillRect(0, 0, wide, high);
  pen.strokeStyle = INK.marigold;
  pen.lineWidth = wide * 0.011;
  pen.strokeRect(wide * 0.04, wide * 0.04, wide * 0.92, high - wide * 0.08);
  pen.textAlign = "center";
  pen.fillStyle = INK.maroon;
  pen.font = `${wide * 0.105}px ${fonts.poster}`;
  pen.fillText("BS in Computer", wide / 2, high * 0.31);
  pen.fillText("Science", wide / 2, high * 0.31 + wide * 0.098);
  pen.font = `500 ${wide * 0.05}px ${fonts.text}`;
  pen.fillText("Institute of Business Management", wide / 2, high * 0.67);
  pen.fillText("Karachi, 2023", wide / 2, high * 0.67 + wide * 0.056);
  pen.font = `700 ${wide * 0.05}px ${fonts.text}`;
  pen.fillStyle = INK.crimson;
  pen.fillText("Gold medallist", wide / 2, high * 0.67 + wide * 0.125);
  pen.textAlign = "left";
};

const poster = (pen: Pen, fonts: Fonts, wide: number, high: number) => {
  const sky = pen.createLinearGradient(0, 0, 0, high * 0.8);
  sky.addColorStop(0, INK.crimson);
  sky.addColorStop(0.55, "#f07f4a");
  sky.addColorStop(1, INK.marigold);
  pen.fillStyle = sky;
  pen.fillRect(0, 0, wide, high);
  pen.beginPath();
  pen.arc(wide * 0.5, high * 0.45, wide * 0.23, 0, 7);
  pen.fillStyle = "#ffe0a0";
  pen.fill();
  inside(pen, 0, 0, wide, high * 0.79, () => {
    const h = high * 0.79;
    // The sea, with the sun on it.
    pen.fillStyle = "#b43a55";
    pen.fillRect(0, h * 0.62, wide, h * 0.38);
    pen.fillStyle = "#ffcf8a";
    for (let i = 0; i < 5; i++) pen.fillRect(wide * (0.36 + i * 0.022), h * (0.645 + i * 0.032), wide * (0.28 - i * 0.044), high * 0.007);
    hills(pen, wide, h, [0.12, 0.17, 0.14, 0.17, 0.13, 0.16].map((v) => v * high), "#7c1f3f");
    mazar(pen, wide * 0.5, h - high * 0.05, wide * 0.62, INK.paper, "#e3cfa6", INK.maroon);
    palm(pen, wide * 0.13, h, high * 0.34, INK.pine, INK.maroon);
    palm(pen, wide * 0.89, h, high * 0.27, INK.pine, INK.maroon);
    hills(pen, wide, h, [0.08, 0.05, 0.07, 0.045, 0.075, 0.06].map((v) => v * high), INK.pine);
  });
  pen.fillStyle = INK.maroon;
  pen.fillRect(0, high * 0.79, wide, high * 0.21);
  pen.fillStyle = INK.paper;
  pen.textAlign = "center";
  pen.font = `${wide * 0.2}px ${fonts.poster}`;
  pen.fillText("Karachi", wide / 2, high * 0.92);
  pen.textAlign = "left";
};

/** The board above the desk: how a project goes, from the first question to the month after launch. */
const board = (pen: Pen, fonts: Fonts, wide: number, high: number) => {
  pen.fillStyle = "#c08a55";
  pen.fillRect(0, 0, wide, high);
  grain(pen, wide, high, 0.22, 91);
  const cards: [name: string, x: number, y: number, turn: number, fill: string, ink: string][] = [
    ["Research", 0.05, 0.08, -0.05, INK.paper, INK.maroon],
    ["Plan and price", 0.37, 0.06, 0.03, INK.pink, INK.deep],
    ["Build in stages", 0.69, 0.1, -0.03, INK.paper, INK.maroon],
    ["Test and review", 0.67, 0.57, 0.04, INK.marigold, INK.deep],
    ["Launch", 0.36, 0.56, -0.03, INK.crimson, INK.paper],
    ["30 days of free fixes", 0.05, 0.54, 0.05, INK.paper, INK.maroon],
  ];
  const [w, h] = [wide * 0.27, high * 0.33];
  pen.strokeStyle = INK.crimson;
  pen.lineWidth = wide * 0.006;
  pen.beginPath();
  cards.forEach(([, x, y], i) => pen[i ? "lineTo" : "moveTo"](x * wide + w / 2, y * high + h * 0.12));
  pen.stroke();
  for (const [name, x, y, turn, fill, ink] of cards) {
    pen.save();
    pen.translate(x * wide + w / 2, y * high + h / 2);
    pen.rotate(turn);
    pen.shadowColor = "rgba(40,10,5,0.4)";
    pen.shadowBlur = 8;
    pen.shadowOffsetY = 4;
    pen.fillStyle = fill;
    pen.fillRect(-w / 2, -h / 2, w, h);
    pen.shadowColor = "transparent";
    pen.fillStyle = ink;
    pen.textAlign = "center";
    pen.font = `${w * 0.17}px ${fonts.poster}`;
    const rows = lines(pen, name, w * 0.86);
    rows.forEach((row, i) => pen.fillText(row, 0, h * 0.1 + (i - (rows.length - 1) / 2) * w * 0.17));
    pen.beginPath();
    pen.arc(0, -h * 0.38, w * 0.045, 0, 7);
    pen.fillStyle = INK.crimson;
    pen.fill();
    pen.restore();
  }
  pen.textAlign = "left";
};

const clock = (pen: Pen, fonts: Fonts, wide: number) => {
  pen.fillStyle = INK.paper;
  pen.fillRect(0, 0, wide, wide);
  pen.save();
  pen.translate(wide / 2, wide / 2);
  pen.fillStyle = INK.maroon;
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  for (let i = 0; i < 60; i++) {
    const a = (i * Math.PI) / 30;
    const r = wide * 0.44;
    pen.fillRect(Math.sin(a) * r - 1, -Math.cos(a) * r - 1, i % 5 ? 2 : 4, i % 5 ? 2 : 4);
  }
  pen.font = `${wide * 0.13}px ${fonts.poster}`;
  for (let i = 1; i <= 12; i++) pen.fillText(String(i), Math.sin((i * Math.PI) / 6) * wide * 0.35, -Math.cos((i * Math.PI) / 6) * wide * 0.35);
  pen.restore();
  pen.textAlign = "left";
  pen.textBaseline = "alphabetic";
};

/** Draws everything that hangs on the walls on one sheet. */
export const drawPrints = (about: RoomAbout, fonts: Fonts) => {
  const { canvas, pen } = sheet(SIZE, SIZE);
  pen.fillStyle = INK.paper;
  pen.fillRect(0, 0, SIZE, SIZE);
  const draw: Record<string, (wide: number, high: number) => void> = {
    score: (w, h) => score(pen, fonts, w, h),
    contracts: (w, h) => contracts(pen, fonts, w, h),
    degree: (w, h) => degree(pen, fonts, w, h),
    poster: (w, h) => poster(pen, fonts, w, h),
    board: (w, h) => board(pen, fonts, w, h),
    clock: (w) => clock(pen, fonts, w),
    "review-0": (w, h) => quote(pen, fonts, w, h, 0, INK.paper, INK.maroon, INK.crimson),
    "review-1": (w, h) => quote(pen, fonts, w, h, 1, INK.pine, INK.paper, INK.marigold),
    "review-2": (w, h) => quote(pen, fonts, w, h, 2, INK.pink, INK.deep, INK.crimson),
    "review-3": (w, h) => quote(pen, fonts, w, h, 3, INK.marigold, INK.deep, INK.crimson),
  };
  for (const [name, [x, y, wide, high]] of Object.entries(about.prints)) {
    inside(pen, x, y, wide, high, () => {
      draw[name]?.(wide, high);
      grain(pen, wide, high);
    });
  }
  return canvas;
};
