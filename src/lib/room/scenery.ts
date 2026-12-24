import { INK, type Pen } from "./pen";

/** Pictures of places, drawn as flat shapes. The poster on the wall and the pop-up book share them. */

/** A row of hills that ends `low` above the bottom. */
export const hills = (pen: Pen, wide: number, high: number, tops: number[], fill: string) => {
  pen.beginPath();
  pen.moveTo(0, high);
  pen.lineTo(0, high - tops[0]);
  const step = wide / (tops.length - 1);
  for (let i = 0; i < tops.length - 1; i++) {
    const [x, next] = [i * step, (i + 1) * step];
    pen.bezierCurveTo(x + step * 0.45, high - tops[i], next - step * 0.45, high - tops[i + 1], next, high - tops[i + 1]);
  }
  pen.lineTo(wide, high);
  pen.closePath();
  pen.fillStyle = fill;
  pen.fill();
};

/** The Faisal Mosque, `size` wide from minaret to minaret, standing on y. */
export const faisalMosque = (pen: Pen, x: number, y: number, size: number, light: string = INK.paper, dark = "#e3cfa6") => {
  const u = size / 100;
  const shape = (points: [number, number][], fill: string) => {
    pen.beginPath();
    points.forEach(([a, b], i) => (i ? pen.lineTo(x + a * u, y - b * u) : pen.moveTo(x + a * u, y - b * u)));
    pen.closePath();
    pen.fillStyle = fill;
    pen.fill();
  };
  for (const side of [-1, 1]) {
    for (const [at, tall] of [[47, 88], [36, 78]] as const) {
      shape([[side * at - 1.3, 0], [side * at - 1.1, tall * 0.82], [side * at, tall], [side * at + 1.1, tall * 0.82], [side * at + 1.3, 0]], light);
      shape([[side * at, 0], [side * at, tall], [side * at + 1.1, tall * 0.82], [side * at + 1.3, 0]], dark);
    }
    // The outer sheets of the tent.
    shape([[side * 6, 0], [side * 22, 25], [side * 34, 0]], side > 0 ? dark : light);
    shape([[side * 22, 25], [side * 34, 0], [side * 27, 0]], side > 0 ? light : dark);
  }
  shape([[-24, 0], [0, 46], [24, 0]], light);
  shape([[0, 46], [24, 0], [7, 0]], dark);
  shape([[-24, 0], [0, 46], [-13, 0]], dark);
  pen.fillStyle = INK.marigold;
  pen.beginPath();
  pen.arc(x, y - 48 * u, 1.4 * u, 0, 7);
  pen.fill();
  shape([[-56, 0], [56, 0], [56, -3], [-56, -3]], light);
};

/** A mosque of the Ottoman kind: a great dome on half domes, and thin minarets. */
export const ottomanMosque = (pen: Pen, x: number, y: number, size: number, body: string, dome: string, trim: string) => {
  const u = size / 100;
  const box = (a: number, b: number, w: number, h: number, fill: string) => {
    pen.fillStyle = fill;
    pen.fillRect(x + a * u, y - (b + h) * u, w * u, h * u);
  };
  const half = (a: number, b: number, r: number, fill: string, tall = 0.86) => {
    pen.beginPath();
    pen.ellipse(x + a * u, y - b * u, r * u, r * tall * u, 0, Math.PI, 0);
    pen.fillStyle = fill;
    pen.fill();
  };
  for (const at of [-46, 46, -31, 31]) {
    const tall = Math.abs(at) > 40 ? 74 : 66;
    box(at - 1.7, 0, 3.4, tall, body);
    box(at - 2.7, tall * 0.55, 5.4, 1.8, trim);
    box(at - 2.7, tall * 0.8, 5.4, 1.8, trim);
    pen.beginPath();
    pen.moveTo(x + (at - 2) * u, y - tall * u);
    pen.lineTo(x + at * u, y - (tall + 13) * u);
    pen.lineTo(x + (at + 2) * u, y - tall * u);
    pen.fillStyle = dome;
    pen.fill();
  }
  box(-28, 0, 56, 20, body);
  for (const at of [-21, 21]) half(at, 20, 8, dome);
  half(0, 24, 17, dome, 0.7);
  box(-15, 24, 30, 9, body);
  half(0, 33, 15, dome, 0.92);
  box(-0.4, 46, 0.8, 6, trim);
  for (let i = 0; i < 7; i++) {
    const a = -21 + i * 7;
    pen.beginPath();
    pen.moveTo(x + (a - 1.7) * u, y);
    pen.lineTo(x + (a - 1.7) * u, y - 8 * u);
    pen.quadraticCurveTo(x + (a - 1.5) * u, y - 11.5 * u, x + a * u, y - 12.5 * u);
    pen.quadraticCurveTo(x + (a + 1.5) * u, y - 11.5 * u, x + (a + 1.7) * u, y - 8 * u);
    pen.lineTo(x + (a + 1.7) * u, y);
    pen.fillStyle = trim;
    pen.fill();
  }
  for (let i = 0; i < 9; i++) box(-12.6 + i * 3, 26, 1.5, 4.6, trim);
};

/** The Galata Tower. */
export const galataTower = (pen: Pen, x: number, y: number, high: number, body: string, roof: string, trim: string) => {
  const u = high / 100;
  const box = (a: number, b: number, w: number, h: number, fill: string) => {
    pen.fillStyle = fill;
    pen.fillRect(x + a * u, y - (b + h) * u, w * u, h * u);
  };
  box(-13, 0, 26, 62, body);
  box(-15, 60, 30, 3, trim);
  box(-12, 63, 24, 9, body);
  box(-15, 71, 30, 2.4, trim);
  pen.beginPath();
  pen.moveTo(x - 14 * u, y - 73 * u);
  pen.lineTo(x, y - 100 * u);
  pen.lineTo(x + 14 * u, y - 73 * u);
  pen.fillStyle = roof;
  pen.fill();
  for (let i = 0; i < 5; i++) {
    pen.beginPath();
    pen.roundRect(x + (-10 + i * 4.4) * u, y - 71 * u, 2.6 * u, 6.4 * u, [1.3 * u, 1.3 * u, 0, 0]);
    pen.fillStyle = trim;
    pen.fill();
  }
  for (const [a, b] of [[-7, 46], [4, 46], [-1.5, 32], [-7, 18], [4, 18]]) {
    pen.beginPath();
    pen.roundRect(x + a * u, y - (b + 7) * u, 3 * u, 7 * u, [1.5 * u, 1.5 * u, 0, 0]);
    pen.fillStyle = trim;
    pen.fill();
  }
};

/** The mausoleum in Karachi, the Mazar-e-Quaid. */
export const mazar = (pen: Pen, x: number, y: number, size: number, light: string = INK.paper, dark = "#e6d3ad", hole: string = INK.pine) => {
  const u = size / 100;
  const shape = (points: [number, number][], fill: string) => {
    pen.beginPath();
    points.forEach(([a, b], i) => (i ? pen.lineTo(x + a * u, y - b * u) : pen.moveTo(x + a * u, y - b * u)));
    pen.closePath();
    pen.fillStyle = fill;
    pen.fill();
  };
  shape([[-50, 0], [50, 0], [47, 5], [-47, 5]], dark);
  shape([[-42, 5], [42, 5], [40, 9], [-40, 9]], light);
  shape([[-34, 9], [34, 9], [28, 48], [-28, 48]], light);
  shape([[14, 9], [34, 9], [28, 48], [14, 48]], dark);
  pen.beginPath();
  pen.ellipse(x, y - 48 * u, 25 * u, 27 * u, 0, Math.PI, 0);
  pen.fillStyle = light;
  pen.fill();
  pen.beginPath();
  pen.ellipse(x, y - 48 * u, 25 * u, 27 * u, 0, -Math.PI * 0.42, 0);
  pen.lineTo(x + 9 * u, y - 48 * u);
  pen.fillStyle = dark;
  pen.fill();
  // The pointed arch.
  pen.beginPath();
  pen.moveTo(x - 11 * u, y - 9 * u);
  pen.lineTo(x - 11 * u, y - 25 * u);
  pen.quadraticCurveTo(x - 10 * u, y - 36 * u, x, y - 41 * u);
  pen.quadraticCurveTo(x + 10 * u, y - 36 * u, x + 11 * u, y - 25 * u);
  pen.lineTo(x + 11 * u, y - 9 * u);
  pen.fillStyle = hole;
  pen.fill();
};

/** A round-topped tree. */
export const tree = (pen: Pen, x: number, y: number, high: number, crown: string, trunk: string) => {
  pen.fillStyle = trunk;
  pen.fillRect(x - high * 0.035, y - high * 0.45, high * 0.07, high * 0.45);
  pen.beginPath();
  pen.ellipse(x, y - high * 0.66, high * 0.3, high * 0.34, 0, 0, 7);
  pen.fillStyle = crown;
  pen.fill();
};

/** A palm. */
export const palm = (pen: Pen, x: number, y: number, high: number, leaf: string, trunk: string) => {
  pen.strokeStyle = trunk;
  pen.lineCap = "round";
  pen.lineWidth = high * 0.055;
  pen.beginPath();
  pen.moveTo(x, y);
  pen.quadraticCurveTo(x + high * 0.05, y - high * 0.4, x - high * 0.02, y - high * 0.74);
  pen.stroke();
  pen.fillStyle = leaf;
  for (const [dx, dy] of [[-0.42, 0.02], [0.42, 0.04], [-0.32, -0.2], [0.33, -0.18], [-0.1, -0.28], [0.14, -0.28]]) {
    const [cx, cy] = [x - high * 0.02, y - high * 0.75];
    const [ex, ey] = [cx + dx * high, cy + dy * high + high * 0.08];
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.quadraticCurveTo(cx + dx * high * 0.5, cy + (dy - 0.16) * high, ex, ey);
    pen.quadraticCurveTo(cx + dx * high * 0.5, cy + (dy - 0.02) * high, cx, cy);
    pen.fill();
  }
};
