import { CLIENTS } from "@/constants/record";
import { grain, INK, round, sheet, type Fonts, type Pen } from "./pen";
import { galataTower, hills, mazar, ottomanMosque, palm, tree } from "./scenery";

/** Everything that is printed on or cut out of the paper of the CV. Sizes are in metres for a visitor who is as tall as a finger. */

export interface Piece {
  /** Where it stands in its chapter: across from the left, and from the back (negative) to the front. */
  x: number;
  z: number;
  wide: number;
  high: number;
  draw: (pen: Pen, wide: number, high: number) => void;
  /** Seconds after the chapter opens. */
  wait?: number;
  /** Above the ground, for what hangs or floats. */
  up?: number;
  /** What it does once it stands. */
  move?: "sway" | "waves" | "ferry" | "nod" | "float" | "spin";
  turn?: number;
  /** Whether the paper keeps a pale edge where it was cut. */
  edge?: boolean;
}

export interface Chapter {
  /** Where the visitor stops, so that they hide nothing. */
  stand: number;
  back: (pen: Pen, wide: number, high: number) => void;
  ground: (pen: Pen, wide: number, high: number) => void;
  pieces: Piece[];
}

const fade = (pen: Pen, wide: number, high: number, ...stops: string[]) => {
  const colours = pen.createLinearGradient(0, 0, 0, high);
  stops.forEach((stop, i) => colours.addColorStop(i / (stops.length - 1), stop));
  pen.fillStyle = colours;
  pen.fillRect(0, 0, wide, high);
};

const disc = (pen: Pen, x: number, y: number, r: number, fill: string) => {
  pen.beginPath();
  pen.arc(x, y, r, 0, 7);
  pen.fillStyle = fill;
  pen.fill();
};

const cloud = (pen: Pen, wide: number, high: number, fill = "#fffaf0") => {
  pen.fillStyle = fill;
  pen.beginPath();
  for (const [x, y, r] of [[0.24, 0.66, 0.3], [0.45, 0.42, 0.4], [0.68, 0.56, 0.36], [0.84, 0.72, 0.24]]) {
    pen.moveTo(x * wide + r * high, y * high);
    pen.arc(x * wide, y * high, r * high, 0, 7);
  }
  pen.rect(wide * 0.2, high * 0.66, wide * 0.66, high * 0.3);
  pen.fill();
};

/** The way that the visitor walks, and what the chapter is called, on the ground in front. */
const path = (pen: Pen, wide: number, high: number, fill: string) => {
  pen.fillStyle = fill;
  pen.fillRect(0, high * 0.6, wide, high * 0.17);
  pen.fillStyle = "rgba(80,20,20,0.16)";
  for (let i = 0; i < 12; i++) round(pen, wide * (i / 12 + 0.018), high * 0.683, wide * 0.045, high * 0.006, 4, "rgba(80,20,20,0.22)");
};

const label = (pen: Pen, fonts: Fonts, wide: number, high: number, place: string, years: string, ink: string) => {
  pen.fillStyle = ink;
  pen.textBaseline = "alphabetic";
  pen.font = `${wide * 0.12}px ${fonts.poster}`;
  pen.fillText(place, wide * 0.06, high * 0.885);
  pen.font = `700 ${wide * 0.066}px ${fonts.text}`;
  pen.fillText(years, wide * 0.063, high * 0.948);
};

const sign = (pen: Pen, fonts: Fonts, wide: number, high: number, rows: string[], fill: string, ink: string, post = true) => {
  const h = post ? high * 0.56 : high;
  if (post) {
    pen.fillStyle = "#8a5230";
    pen.fillRect(wide * 0.2, h * 0.9, wide * 0.05, high - h * 0.9);
    pen.fillRect(wide * 0.75, h * 0.9, wide * 0.05, high - h * 0.9);
  }
  round(pen, 0, 0, wide, h, h * 0.12, fill);
  pen.fillStyle = ink;
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  let size = (h * 0.74) / rows.length;
  for (; size > 6; size -= 1) {
    pen.font = `${size}px ${fonts.poster}`;
    if (rows.every((row) => pen.measureText(row).width < wide * 0.88)) break;
  }
  rows.forEach((row, i) => pen.fillText(row, wide / 2, h * 0.52 + (i - (rows.length - 1) / 2) * size * 1.08));
  pen.textAlign = "left";
  pen.textBaseline = "alphabetic";
};

const shop = (fonts: Fonts, name: string, body: string, stripe: string, ink: string, window_: (pen: Pen, x: number, y: number, w: number, h: number) => void) => (pen: Pen, w: number, h: number) => {
  pen.fillStyle = body;
  pen.fillRect(0, h * 0.08, w, h * 0.92);
  pen.fillStyle = INK.paper;
  pen.fillRect(w * 0.08, h * 0.44, w * 0.5, h * 0.4);
  window_(pen, w * 0.11, h * 0.47, w * 0.44, h * 0.34);
  round(pen, w * 0.66, h * 0.46, w * 0.25, h * 0.54, w * 0.03, ink);
  disc(pen, w * 0.7, h * 0.74, w * 0.016, INK.marigold);
  // The sign and the awning.
  pen.fillStyle = ink;
  pen.fillRect(0, h * 0.08, w, h * 0.17);
  pen.fillStyle = INK.paper;
  pen.textAlign = "center";
  let size = h * 0.125;
  do pen.font = `${size--}px ${fonts.poster}`;
  while (pen.measureText(name).width > w * 0.9);
  pen.fillText(name, w / 2, h * 0.205);
  pen.textAlign = "left";
  const parts = 8;
  for (let i = 0; i < parts; i++) {
    pen.beginPath();
    const x = (i * w) / parts;
    pen.moveTo(x, h * 0.25);
    pen.lineTo(x + w / parts, h * 0.25);
    pen.lineTo(x + w / parts, h * 0.37);
    pen.arc(x + w / parts / 2, h * 0.37, w / parts / 2, 0, Math.PI);
    pen.fillStyle = i % 2 ? INK.paper : stripe;
    pen.fill();
  }
  pen.fillStyle = "#4a2418";
  pen.fillRect(0, h * 0.975, w, h * 0.025);
};

/** Windows that are lit here and there, on the side of a tower. */
export const towerSkin = (pen: Pen, wide: number, high: number, colour: string, seed: number) => {
  pen.fillStyle = colour;
  pen.fillRect(0, 0, wide, high);
  const [cols, rows] = [4, Math.max(2, Math.round((high / wide) * 4.6))];
  let s = seed * 7919 + 13;
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      s = (s * 16807) % 2147483647;
      round(pen, wide * (0.1 + (x * 0.84) / cols), high * (0.03 + (y * 0.94) / rows), (wide * 0.52) / cols, (high * 0.52) / rows, 2, s % 10 > 3 ? "#ffe9b0" : "rgba(40,10,20,0.35)");
    }
};

/** One tower for each client whose hours the record gives, as tall as the hours, and a house for each of the others. */
export const TOWERS = (() => {
  const hours = (text?: string) => Number((text ?? "0").replace(/[^\d]/g, ""));
  const colours = [INK.marigold, INK.crimson, INK.paper, INK.pink, INK.blue, "#e2803a"];
  const all = CLIENTS.map((client, i) => ({ work: client.work, hours: hours(client.hours), running: client.contracts.some(({ end }) => !end), colour: colours[i % colours.length] }));
  const most = Math.max(...all.map((client) => client.hours));
  // The tallest stands right of the middle, and the others fall away from it.
  const tall = all.filter((client) => client.hours).sort((a, b) => b.hours - a.hours);
  const spots = [2.35, 1.72, 3.0, 1.2, 3.42];
  return {
    tall: tall.map((client, i) => ({ ...client, x: spots[i], z: [-1.0, -0.9, -0.7, -0.75, -0.55][i], wide: [0.74, 0.6, 0.5, 0.44, 0.38][i], high: Math.max(0.2, (client.hours / most) * 2.75) })),
    houses: all.filter((client) => !client.hours).length,
  };
})();

export const chapters = (fonts: Fonts): Chapter[] => [
  // ------------------------------------------------------------ Karachi: the first degree
  {
    stand: 0.62,
    back: (pen, w, h) => {
      fade(pen, w, h, "#f58f5e", "#fbc66d", "#ffe7b5");
      disc(pen, w * 0.72, h * 0.4, w * 0.13, "#fff3d0");
      hills(pen, w, h, [h * 0.1, h * 0.16, h * 0.13, h * 0.2, h * 0.12, h * 0.15], "#e79a55");
      pen.fillStyle = "#c9743f";
      for (let i = 0; i < 16; i++) {
        const tall = h * (0.06 + ((i * 37) % 11) * 0.012);
        pen.fillRect(w * (i / 16), h - tall, w / 17, tall);
      }
    },
    ground: (pen, w, h) => {
      fade(pen, w, h, "#d99a55", "#efc07c", "#efc07c");
      path(pen, w, h, "#fbe6bd");
      label(pen, fonts, w, h, "Karachi", "2019 to 2023", INK.maroon);
    },
    pieces: [
      { x: 1.0, z: -1.35, wide: 1.95, high: 1.75, wait: 0.1, draw: (pen, w, h) => mazar(pen, w / 2, h, w * 0.98) },
      { x: 0.24, z: -0.55, wide: 0.75, high: 1.35, wait: 0.35, move: "sway", edge: false, draw: (pen, w, h) => palm(pen, w / 2, h, h * 0.98, INK.pine, "#8a5230") },
      {
        x: 2.62,
        z: -0.95,
        wide: 1.75,
        high: 1.3,
        wait: 0.25,
        draw: (pen, w, h) => {
          pen.fillStyle = "#b9573a";
          pen.fillRect(0, h * 0.26, w, h * 0.74);
          pen.fillStyle = INK.paper;
          pen.fillRect(0, h * 0.22, w, h * 0.06);
          pen.beginPath();
          pen.moveTo(w * 0.32, h * 0.24);
          pen.lineTo(w * 0.5, 0);
          pen.lineTo(w * 0.68, h * 0.24);
          pen.fillStyle = "#a54a30";
          pen.fill();
          for (let i = 0; i < 6; i++) {
            const x = w * (0.045 + i * 0.158);
            pen.beginPath();
            pen.roundRect(x, h * 0.55, w * 0.1, h * 0.45, [w * 0.05, w * 0.05, 0, 0]);
            pen.fillStyle = i === 2 || i === 3 ? INK.maroon : "#ffe9b0";
            pen.fill();
          }
          pen.fillStyle = INK.paper;
          pen.textAlign = "center";
          pen.font = `${h * 0.105}px ${fonts.poster}`;
          pen.fillText("Institute of Business", w / 2, h * 0.385);
          pen.fillText("Management", w / 2, h * 0.49);
          pen.textAlign = "left";
        },
      },
      {
        x: 3.38,
        z: -0.05,
        wide: 0.56,
        high: 1.02,
        wait: 0.6,
        move: "sway",
        // The gold medal, as it hangs under the degree in the room: a striped ribbon, and a laurel around the year.
        draw: (pen, w, h) => {
          for (const side of [-1, 1]) {
            const x = (share: number) => w * (0.5 + side * share);
            pen.save();
            pen.beginPath();
            pen.moveTo(x(0.38), 0);
            pen.lineTo(x(0.08), 0);
            pen.lineTo(x(-0.08), h * 0.48);
            pen.lineTo(x(0.08), h * 0.52);
            pen.clip();
            pen.fillStyle = side < 0 ? INK.crimson : "#b31c33";
            pen.fillRect(0, 0, w, h);
            pen.lineWidth = w * 0.036;
            for (const [across, colour] of [[-0.1, INK.marigold], [0, "#fff3d6"], [0.1, INK.marigold]] as const) {
              pen.beginPath();
              pen.moveTo(x(0.23 + across), 0);
              pen.lineTo(x(across), h * 0.5);
              pen.strokeStyle = colour;
              pen.stroke();
            }
            pen.restore();
          }
          disc(pen, w / 2, h * 0.72, w * 0.44, "#d18f1c");
          disc(pen, w / 2, h * 0.72, w * 0.38, INK.marigold);
          pen.fillStyle = "#c27f12";
          for (const side of [-1, 1])
            for (let i = 0; i < 6; i++) {
              const angle = Math.PI / 2 + side * (0.3 + i * 0.4);
              pen.beginPath();
              pen.ellipse(w / 2 + Math.cos(angle) * w * 0.28, h * 0.72 + Math.sin(angle) * w * 0.28, w * 0.07, w * 0.028, angle + side * 1.05, 0, 7);
              pen.fill();
            }
          pen.textAlign = "center";
          pen.font = `${w * 0.2}px ${fonts.poster}`;
          pen.fillText("2023", w / 2, h * 0.72 + w * 0.07);
          pen.textAlign = "left";
        },
      },
      {
        x: 1.92,
        z: 0.05,
        wide: 0.72,
        high: 0.72,
        wait: 0.75,
        draw: (pen, w, h) => {
          // Two silos and a chimney.
          for (const [x, tall] of [[0.04, 0.68], [0.34, 0.78]]) {
            round(pen, w * x, h * (1 - tall), w * 0.27, h * tall, [w * 0.12, w * 0.12, 0, 0] as unknown as number, "#d9d3c7");
            pen.fillStyle = "#bdb5a6";
            pen.fillRect(w * (x + 0.19), h * (1 - tall + 0.12), w * 0.08, h * (tall - 0.12));
          }
          pen.fillStyle = "#a54a30";
          pen.fillRect(w * 0.7, h * 0.04, w * 0.11, h * 0.96);
          pen.fillStyle = INK.paper;
          pen.fillRect(w * 0.7, h * 0.12, w * 0.11, h * 0.07);
          round(pen, w * 0.02, h * 0.7, w * 0.96, h * 0.3, 6, INK.pine);
          pen.fillStyle = INK.paper;
          pen.textAlign = "center";
          pen.font = `${h * 0.15}px ${fonts.poster}`;
          pen.fillText("Lucky Cement", w / 2, h * 0.9);
          pen.textAlign = "left";
        },
      },
    ],
  },
  // ------------------------------------------------------------ Istanbul: a semester abroad
  {
    stand: 1.2,
    back: (pen, w, h) => {
      fade(pen, w, h, "#4aa3b8", "#a9dcd9", "#fdeccb");
      disc(pen, w * 0.26, h * 0.3, w * 0.09, "#fff8de");
      hills(pen, w, h, [h * 0.2, h * 0.27, h * 0.22, h * 0.3, h * 0.21], "#7cbcc0");
      hills(pen, w, h, [h * 0.13, h * 0.1, h * 0.17, h * 0.11, h * 0.15], "#4f9aa6");
    },
    ground: (pen, w, h) => {
      fade(pen, w, h, "#2f7f95", "#3f97a8", "#3f97a8");
      pen.strokeStyle = "rgba(255,255,255,0.55)";
      pen.lineWidth = w * 0.008;
      for (let i = 0; i < 9; i++) {
        pen.beginPath();
        const y = h * (0.1 + i * 0.05);
        for (let x = 0; x <= w; x += 8) pen.lineTo(x, y + Math.sin(x * 0.03 + i * 2) * h * 0.006);
        pen.stroke();
      }
      pen.fillStyle = "#f3dcae";
      pen.fillRect(0, h * 0.56, w, h * 0.44);
      path(pen, w, h, "#fff3d6");
      label(pen, fonts, w, h, "Istanbul", "Spring 2022", INK.maroon);
    },
    pieces: [
      { x: 2.05, z: -1.4, wide: 2.55, high: 2.25, wait: 0.1, draw: (pen, w, h) => ottomanMosque(pen, w / 2, h, w * 0.97, "#f6e6c6", "#4f8f9c", "#c9775a") },
      { x: 0.55, z: -1.05, wide: 0.72, high: 1.95, wait: 0.3, draw: (pen, w, h) => galataTower(pen, w / 2, h, h * 0.99, "#e6c593", "#3f6f86", "#8a5230") },
      { x: 1.85, z: -0.72, wide: 4.0, high: 0.42, wait: 0.35, move: "waves", edge: false, draw: (pen, w, h) => waves(pen, w, h, "#2c8197") },
      {
        x: 2.2,
        z: -0.52,
        wide: 1.15,
        high: 0.72,
        up: 0.1,
        wait: 0.6,
        move: "ferry",
        draw: (pen, w, h) => {
          pen.beginPath();
          pen.moveTo(0, h * 0.62);
          pen.lineTo(w, h * 0.62);
          pen.lineTo(w * 0.9, h);
          pen.lineTo(w * 0.09, h);
          pen.fillStyle = INK.maroon;
          pen.fill();
          pen.fillStyle = INK.paper;
          pen.fillRect(w * 0.12, h * 0.36, w * 0.74, h * 0.27);
          pen.fillRect(w * 0.26, h * 0.16, w * 0.4, h * 0.2);
          pen.fillStyle = INK.marigold;
          pen.fillRect(w * 0.5, 0, w * 0.1, h * 0.17);
          for (let i = 0; i < 7; i++) round(pen, w * (0.16 + i * 0.096), h * 0.43, w * 0.055, h * 0.1, 3, "#3f97a8");
        },
      },
      { x: 1.85, z: -0.3, wide: 4.1, high: 0.34, wait: 0.45, move: "waves", edge: false, draw: (pen, w, h) => waves(pen, w, h, "#48a3b2") },
      { x: 3.1, z: 0.02, wide: 0.95, high: 0.86, wait: 0.8, draw: (pen, w, h) => sign(pen, fonts, w, h, ["Istanbul Aydin", "University"], INK.crimson, INK.paper) },
      { x: 1.2, z: -1.5, wide: 0.85, high: 0.4, up: 2.45, wait: 0.5, move: "float", draw: (pen, w, h) => cloud(pen, w, h) },
    ],
  },
  // ------------------------------------------------------------ Karachi: the first clients
  {
    stand: 1.27,
    back: (pen, w, h) => {
      fade(pen, w, h, "#e0607f", "#f4a0b7", "#ffe0d2");
      pen.fillStyle = "rgba(91,16,35,0.22)";
      for (let i = 0; i < 12; i++) {
        const tall = h * (0.3 + ((i * 53) % 13) * 0.018);
        pen.fillRect((w * i) / 12, h - tall, w / 12.6, tall);
      }
      // A string of lamps across the street.
      pen.strokeStyle = INK.maroon;
      pen.lineWidth = 2;
      pen.beginPath();
      pen.moveTo(0, h * 0.2);
      pen.quadraticCurveTo(w * 0.5, h * 0.42, w, h * 0.18);
      pen.stroke();
      for (let i = 0; i < 9; i++) {
        const t = (i + 0.5) / 9;
        const y = (1 - t) ** 2 * h * 0.2 + 2 * (1 - t) * t * h * 0.42 + t * t * h * 0.18;
        disc(pen, t * w, y + h * 0.018, w * 0.014, INK.marigold);
      }
    },
    ground: (pen, w, h) => {
      fade(pen, w, h, "#c4566f", "#e58a94", "#f3b3ab");
      path(pen, w, h, "#fbdccd");
      label(pen, fonts, w, h, "First clients", "2022 to 2023", INK.maroon);
    },
    pieces: [
      {
        x: 0.68,
        z: -0.95,
        wide: 1.12,
        high: 1.52,
        wait: 0.1,
        draw: shop(fonts, "Upwork", INK.pine, INK.pine, "#0a3f30", (pen, x, y, w, h) => {
          // The booking site: a calendar with one day taken.
          for (let i = 0; i < 15; i++) round(pen, x + ((i % 5) * w) / 5 + 2, y + (Math.floor(i / 5) * h) / 3 + 2, w / 5 - 4, h / 3 - 4, 3, i === 8 ? INK.crimson : "#cfe6d6");
        }),
      },
      {
        x: 1.88,
        z: -1.05,
        wide: 1.12,
        high: 1.68,
        wait: 0.3,
        draw: shop(fonts, "TFM Digital", INK.marigold, INK.crimson, INK.maroon, (pen, x, y, w, h) => {
          round(pen, x, y, w, h * 0.26, 3, INK.maroon);
          round(pen, x, y + h * 0.36, w * 0.45, h * 0.6, 3, INK.pink);
          round(pen, x + w * 0.53, y + h * 0.36, w * 0.47, h * 0.26, 3, INK.sky);
          round(pen, x + w * 0.53, y + h * 0.7, w * 0.47, h * 0.26, 3, INK.sky);
        }),
      },
      {
        x: 3.06,
        z: -0.95,
        wide: 1.08,
        high: 1.48,
        wait: 0.5,
        draw: shop(fonts, "EZ Solvers", INK.blue, INK.marigold, "#1c3680", (pen, x, y, w, h) => {
          // Search results, with the first one ahead.
          for (let i = 0; i < 4; i++) round(pen, x, y + (i * h) / 4 + 2, w * [1, 0.7, 0.55, 0.42][i], h / 4 - 6, 4, i ? "#c4d0f2" : INK.marigold);
        }),
      },
      { x: 0.18, z: 0.0, wide: 0.42, high: 0.85, wait: 0.7, move: "sway", edge: false, draw: (pen, w, h) => tree(pen, w / 2, h, h * 0.98, "#2c7a4f", "#8a5230") },
      { x: 3.52, z: 0.0, wide: 0.4, high: 0.76, wait: 0.75, move: "sway", edge: false, draw: (pen, w, h) => tree(pen, w / 2, h, h * 0.98, "#3a8f5e", "#8a5230") },
    ],
  },
  // ------------------------------------------------------------ Karachi: oil and gas, and the second degree
  {
    stand: 1.6,
    back: (pen, w, h) => {
      fade(pen, w, h, "#7c2a3f", "#e2653d", "#fbc15f");
      disc(pen, w * 0.36, h * 0.62, w * 0.16, "#ffe3a1");
      hills(pen, w, h, [h * 0.12, h * 0.18, h * 0.11, h * 0.2, h * 0.14], "#b9573a");
    },
    ground: (pen, w, h) => {
      fade(pen, w, h, "#a9623a", "#cf8f55", "#dba468");
      path(pen, w, h, "#f6d9a8");
      label(pen, fonts, w, h, "Oil and gas", "2023 to 2024", INK.maroon);
    },
    pieces: [
      {
        x: 0.85,
        z: -1.2,
        wide: 1.3,
        high: 1.25,
        wait: 0.1,
        draw: (pen, w, h) => {
          pen.strokeStyle = INK.maroon;
          pen.lineWidth = w * 0.045;
          pen.lineJoin = "round";
          pen.beginPath();
          pen.moveTo(w * 0.3, h * 0.96);
          pen.lineTo(w * 0.5, h * 0.12);
          pen.lineTo(w * 0.7, h * 0.96);
          pen.moveTo(w * 0.38, h * 0.62);
          pen.lineTo(w * 0.62, h * 0.62);
          pen.stroke();
          round(pen, w * 0.02, h * 0.9, w * 0.96, h * 0.1, 5, "#3a1a18");
          disc(pen, w * 0.86, h * 0.74, w * 0.12, INK.crimson);
          disc(pen, w * 0.86, h * 0.74, w * 0.04, INK.paper);
          disc(pen, w * 0.5, h * 0.12, w * 0.045, INK.marigold);
        },
      },
      {
        // The beam of the pump, which nods.
        x: 0.85,
        z: -1.12,
        wide: 1.75,
        high: 0.52,
        up: 0.86,
        wait: 0.3,
        move: "nod",
        draw: (pen, w, h) => {
          round(pen, w * 0.1, h * 0.38, w * 0.78, h * 0.2, 5, INK.crimson);
          pen.beginPath();
          pen.arc(w * 0.17, h * 0.48, h * 0.44, Math.PI * 0.62, Math.PI * 1.38);
          pen.lineTo(w * 0.17, h * 0.48);
          pen.fillStyle = INK.crimson;
          pen.fill();
          round(pen, w * 0.8, h * 0.3, w * 0.13, h * 0.42, 5, INK.maroon);
        },
      },
      {
        // How many deadlines were missed, before and after.
        x: 2.35,
        z: -0.85,
        wide: 1.3,
        high: 1.72,
        wait: 0.5,
        draw: (pen, w, h) => {
          round(pen, 0, 0, w, h, w * 0.05, INK.paper);
          pen.fillStyle = INK.maroon;
          pen.font = `${w * 0.115}px ${fonts.poster}`;
          pen.fillText("Missed contract", w * 0.08, h * 0.115);
          pen.fillText("deadlines", w * 0.08, h * 0.195);
          round(pen, w * 0.14, h * 0.36, w * 0.28, h * 0.5, 6, INK.crimson);
          round(pen, w * 0.485, h * 0.845, w * 0.28, h * 0.015, 2, INK.pine);
          pen.font = `${w * 0.132}px ${fonts.poster}`;
          pen.textAlign = "center";
          pen.fillText("20%", w * 0.28, h * 0.335);
          pen.fillStyle = INK.pine;
          pen.fillText("near 0", w * 0.625, h * 0.815);
          pen.font = `700 ${w * 0.075}px ${fonts.text}`;
          pen.fillStyle = INK.maroon;
          pen.fillText("before", w * 0.28, h * 0.925);
          pen.fillText("with my dashboard", w * 0.69, h * 0.925, w * 0.52);
          pen.textAlign = "left";
        },
      },
      {
        x: 3.32,
        z: -0.12,
        wide: 0.78,
        high: 1.0,
        wait: 0.8,
        draw: (pen, w, h) => {
          sign(pen, fonts, w, h, ["MS in Computer", "Science, 3.89 of 4"], INK.blue, INK.paper);
          // A mortar board on top of the sign.
          pen.fillStyle = INK.deep;
          pen.beginPath();
          pen.moveTo(w * 0.5, 0);
          pen.lineTo(w * 0.78, h * 0.055);
          pen.lineTo(w * 0.5, h * 0.11);
          pen.lineTo(w * 0.22, h * 0.055);
          pen.fill();
        },
      },
      { x: 0.36, z: 0.0, wide: 0.36, high: 0.44, wait: 0.65, draw: (pen, w, h) => barrel(pen, w, h, INK.pine) },
      { x: 0.14, z: -0.2, wide: 0.36, high: 0.44, wait: 0.7, draw: (pen, w, h) => barrel(pen, w, h, INK.marigold) },
    ],
  },
  // ------------------------------------------------------------ Upwork: a city to scale
  {
    stand: 1.3,
    back: (pen, w, h) => {
      fade(pen, w, h, "#0b4c3c", "#2f8f6b", "#d9efc0");
      disc(pen, w * 0.2, h * 0.24, w * 0.08, "#fdf6d8");
      pen.fillStyle = "rgba(6,50,38,0.35)";
      for (let i = 0; i < 18; i++) {
        const tall = h * (0.12 + ((i * 41) % 17) * 0.013);
        pen.fillRect((w * i) / 18, h - tall, w / 19, tall);
      }
    },
    ground: (pen, w, h) => {
      fade(pen, w, h, "#17614a", "#3f9a72", "#79bd8c");
      path(pen, w, h, "#e6f1cd");
      label(pen, fonts, w, h, "Upwork", "2025 to now", INK.deep);
    },
    pieces: [
      { x: 0.8, z: -1.5, wide: 0.9, high: 0.42, up: 2.5, wait: 0.5, move: "float", draw: (pen, w, h) => cloud(pen, w, h) },
      { x: 0.62, z: -0.02, wide: 1.02, high: 0.92, wait: 0.9, draw: (pen, w, h) => sign(pen, fonts, w, h, ["Top Rated Plus", "100% Job Success"], INK.pine, INK.paper) },
      { x: 3.42, z: 0.03, wide: 0.4, high: 0.7, wait: 0.95, move: "sway", edge: false, draw: (pen, w, h) => tree(pen, w / 2, h, h * 0.98, "#0f5f48", "#8a5230") },
    ],
  },
  // ------------------------------------------------------------ Karachi: today
  {
    stand: 1.95,
    back: (pen, w, h) => {
      fade(pen, w, h, "#2c1f5c", "#a8456f", "#ffb169");
      disc(pen, w * 0.6, h * 0.5, w * 0.12, "#ffe3a6");
      pen.fillStyle = "#fff6e2";
      for (let i = 0; i < 26; i++) pen.fillRect(((i * 97) % 100) * 0.01 * w, ((i * 61) % 40) * 0.01 * h * 0.8, 3, 3);
    },
    ground: (pen, w, h) => {
      fade(pen, w, h, "#24503f", "#3f7d57", "#6da36b");
      path(pen, w, h, "#e9e2b8");
      label(pen, fonts, w, h, "Karachi", "2026 to now", INK.deep);
    },
    pieces: [
      { x: 1.85, z: -1.72, wide: 3.7, high: 1.3, wait: 0.05, edge: false, draw: (pen, w, h) => skyline(pen, w, h) },
      { x: 1.85, z: -1.4, wide: 3.7, high: 0.62, wait: 0.2, move: "float", edge: false, draw: (pen, w, h) => waves(pen, w, h, "#3b4a86") },
      { x: 1.28, z: -1.05, wide: 2.1, high: 1.88, wait: 0.4, draw: (pen, w, h) => mazar(pen, w / 2, h, w * 0.98, INK.paper, "#e6d3ad", "#3a2a5c") },
      { x: 1.85, z: -0.75, wide: 3.7, high: 0.3, wait: 0.3, edge: false, draw: (pen, w, h) => hills(pen, w, h, [0.7, 0.45, 0.6, 0.4, 0.75, 0.9].map((v) => v * h), "#1f5b47") },
      {
        x: 3.12,
        z: -0.22,
        wide: 1.05,
        high: 1.12,
        wait: 0.75,
        draw: (pen, w, h) => sign(pen, fonts, w, h, ["Lead developer", "Starling MX"], "#e2803a", "#1f1109"),
      },
      { x: 0.3, z: -0.2, wide: 0.75, high: 1.25, wait: 0.6, move: "sway", edge: false, draw: (pen, w, h) => palm(pen, w / 2, h, h * 0.98, "#2f7d55", "#6b3b2a") },
    ],
  },
];

/** The towers of Karachi in the evening. */
const skyline = (pen: Pen, w: number, h: number) => {
  const tall = [0.42, 0.7, 0.5, 0.86, 0.6, 0.34, 0.3, 0.38, 0.55, 0.95, 0.66, 0.8, 0.46];
  const step = w / tall.length;
  tall.forEach((v, i) => {
    pen.fillStyle = i % 2 ? "#4b3568" : "#5a3f78";
    pen.fillRect(i * step, h * (1 - v), step * 1.02, h * v);
    pen.fillStyle = "#ffd58a";
    for (let row = 0; row < 9; row++)
      for (let col = 0; col < 3; col++) {
        const y = h * (1 - v) + h * (0.05 + row * 0.085);
        if (y < h * 0.94 && (i * 7 + row * 5 + col * 3) % 4 < 2) pen.fillRect(i * step + step * (0.16 + col * 0.26), y, step * 0.13, h * 0.036);
      }
  });
};

const waves = (pen: Pen, w: number, h: number, fill: string) => {
  const count = 11;
  pen.beginPath();
  pen.moveTo(0, h);
  for (let i = 0; i < count; i++) {
    const [x, step] = [(i * w) / count, w / count];
    pen.quadraticCurveTo(x + step * 0.1, h * 0.55, x + step * 0.55, h * 0.12);
    pen.quadraticCurveTo(x + step * 0.62, h * 0.5, x + step, h * 0.52);
  }
  pen.lineTo(w, h);
  pen.fillStyle = fill;
  pen.fill();
  pen.strokeStyle = "rgba(255,255,255,0.8)";
  pen.lineWidth = h * 0.05;
  pen.stroke();
};

const barrel = (pen: Pen, w: number, h: number, fill: string) => {
  round(pen, w * 0.06, h * 0.03, w * 0.88, h * 0.94, w * 0.1, fill);
  pen.fillStyle = "rgba(255,255,255,0.35)";
  for (const y of [0.18, 0.5, 0.82]) pen.fillRect(w * 0.03, h * y - 2, w * 0.94, 4);
};

/** Points of a canvas for each metre of the paper world. */
export const FINE = 230;

/** A piece of card cut out along what is drawn on it, with a pale edge. */
export const cutOut = ({ wide, high, draw, edge = true }: Piece, detail: number) => {
  const by = FINE * detail;
  const rim = edge ? Math.max(3, by * 0.028) : 0;
  const [w, h] = [Math.ceil(wide * by), Math.ceil(high * by)];
  const inner = sheet(w, h);
  inner.pen.lineJoin = "round";
  draw(inner.pen, w, h);
  inner.pen.globalCompositeOperation = "source-atop";
  grain(inner.pen, w, h, 0.07);
  const outer = sheet(w + 2 * rim, h + rim);
  const { pen, canvas } = outer;
  if (rim) {
    const dyed = sheet(w, h);
    dyed.pen.drawImage(inner.canvas, 0, 0);
    dyed.pen.globalCompositeOperation = "source-in";
    dyed.pen.fillStyle = "#fffaf0";
    dyed.pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 20; i++) pen.drawImage(dyed.canvas, rim + Math.cos((i / 20) * 6.2832) * rim, rim + Math.sin((i / 20) * 6.2832) * rim);
  }
  pen.drawImage(inner.canvas, rim, rim);
  return { canvas, wide: (w + 2 * rim) / by, high: (h + rim) / by };
};
