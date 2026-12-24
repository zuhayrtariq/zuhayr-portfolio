/** Helpers for drawing on a canvas what hangs, stands and shines in the room. */

export type Pen = CanvasRenderingContext2D;

export interface Fonts {
  poster: string;
  text: string;
  plain: string;
}

/** The fonts of the site, by the names that Next.js gives them. */
export const siteFonts = (): Fonts => {
  const style = getComputedStyle(document.documentElement);
  const family = (name: string, other: string) => style.getPropertyValue(name).trim() || other;
  return { poster: family("--font-poster", "serif"), text: family("--font-text", "sans-serif"), plain: family("--font-plain", "sans-serif") };
};

/** A canvas can only write in a font that has arrived. */
export const loadFonts = async (fonts: Fonts) => {
  const all = [`40px ${fonts.poster}`, ...[500, 700].map((weight) => `${weight} 40px ${fonts.text}`), ...[500, 600, 700].map((weight) => `${weight} 40px ${fonts.plain}`)];
  await Promise.allSettled(all.map((font) => document.fonts.load(font)));
};

export const INK = { cream: "#fbeccb", paper: "#fff6e2", maroon: "#5b1023", deep: "#33060f", crimson: "#d6233d", marigold: "#f7b027", pine: "#0f5f48", pink: "#f4a0b7", blue: "#2b4fb8", sky: "#a9d3ec", clay: "#b9573a" } as const;

export const sheet = (wide: number, high: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = wide;
  canvas.height = high;
  const pen = canvas.getContext("2d");
  if (!pen) throw new Error("no canvas");
  return { canvas, pen };
};

/** Breaks a text into lines that fit. */
export const lines = (pen: Pen, text: string, wide: number) => {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (line && pen.measureText(next).width > wide) {
      out.push(line);
      line = word;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
};

/** Writes a text in lines and returns where the next one goes. */
export const write = (pen: Pen, text: string, x: number, y: number, wide: number, step: number) => {
  for (const line of lines(pen, text, wide)) {
    pen.fillText(line, x, y);
    y += step;
  }
  return y;
};

/** The largest size at which a text fits into a box, up to `most`. */
export const fit = (pen: Pen, text: string, font: (size: number) => string, wide: number, high: number, most: number, spacing = 1.2) => {
  let size = most;
  for (; size > 8; size -= 1) {
    pen.font = font(size);
    const rows = lines(pen, text, wide);
    if (rows.length * size * spacing <= high && rows.every((row) => pen.measureText(row).width <= wide)) break;
  }
  return size;
};

/** Draws in its own corner of the canvas, and nowhere else. */
export const inside = (pen: Pen, x: number, y: number, wide: number, high: number, draw: () => void) => {
  pen.save();
  pen.beginPath();
  pen.rect(x, y, wide, high);
  pen.clip();
  pen.translate(x, y);
  draw();
  pen.restore();
};

export const round = (pen: Pen, x: number, y: number, wide: number, high: number, radius: number, fill?: string) => {
  pen.beginPath();
  pen.roundRect(x, y, wide, high, radius);
  if (fill) {
    pen.fillStyle = fill;
    pen.fill();
  }
};

/** The grain of printed paper: a few thousand specks, hardly to be seen. */
export const grain = (pen: Pen, wide: number, high: number, strength = 0.05, seed = 7) => {
  let s = seed;
  const next = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < (wide * high) / 260; i++) {
    pen.fillStyle = next() > 0.5 ? `rgba(255,255,255,${strength})` : `rgba(60,10,20,${strength})`;
    pen.fillRect(next() * wide, next() * high, 1 + next() * 2, 1 + next() * 2);
  }
};
