import { block, camera, fit, hull, open, poly, project, rad, ringAt, roundRect, type Point } from "@/lib/hairline";

/** A laptop, in the units that the drawing is made in: how wide, deep and high it is, and how thick its lid is. */
const [WIDE, DEEP, HIGH, LID] = [46, 32, 3.6, 1.5];
/** From the left side of one laptop to the left side of the next. */
const STEP = WIDE + 15;

/** How far each lid stands open, in degrees. */
export const OPEN = [16, 56, 84, 112];
/** How far the lids after the chosen laptop stand open, how far the chosen one does at least, and how far it rises. */
export const [SHUT, READ, RISE] = [4, 34, 11];

/** What is on each screen: lines, from and to and how high, in parts of the screen. */
const SCREENS: [number, number, number][][] = [
  [],
  [
    [0.08, 0.52, 0.78],
    [0.08, 0.36, 0.62],
  ],
  [
    [0.08, 0.52, 0.8],
    [0.08, 0.4, 0.66],
    [0.08, 0.92, 0.42],
    [0.08, 0.92, 0.28],
  ],
  [
    [0.08, 0.22, 0.88],
    [0.7, 0.92, 0.88],
    [0.08, 0.6, 0.68],
    [0.08, 0.46, 0.56],
    [0.08, 0.92, 0.34],
    [0.08, 0.92, 0.22],
    [0.08, 0.7, 0.1],
  ],
];

/** The size of the drawing. */
export const SHEET = { wide: 300, high: 168 };

const CAMERA = fit(
  camera(45, 0.5, 1.5),
  [
    [0, DEEP, 0],
    [0, 0, 20],
    [STEP * 3 + WIDE, 0, 0],
    [STEP * 3 + WIDE, DEEP, 0],
    [STEP * 3, -12, 45],
  ],
  SHEET.wide / 2,
  SHEET.high / 2
);
const at = project(CAMERA);

/** Which laptop a point of the drawing belongs to. They are told apart by where they stand, so nothing changes hands while one moves. */
export const laptopAt = ([x, y]: Point) => {
  const away = OPEN.map((_, index) => at(STEP * index + WIDE / 2, DEEP / 2, 8)).map(([left, top]) => [Math.abs(left - x), Math.abs(top - y)]);
  const nearest = away.reduce((best, [left], index) => (left < away[best][0] ? index : best), 0);
  return away[nearest][0] < 46 && away[nearest][1] < 74 ? nearest : undefined;
};

/** Where a laptop stands on the table. */
export const place = (index: number) => poly(ringAt(at, roundRect(STEP * index, 0, STEP * index + WIDE, DEEP, 3), 0));

/** The lines of one laptop with its lid open at an angle, some way above the table. They are drawn in this order. */
export const laptop = (index: number, angle: number, up: number) => {
  const left = STEP * index;
  const deck = up + HIGH;
  const [c, s] = [Math.cos(rad(angle)), Math.sin(rad(angle))];
  const flat = (u0: number, v0: number, u1: number, v1: number) =>
    poly(ringAt(at, roundRect(left + u0, v0, left + u1, v1, 1.4), deck));

  /** A point on the lid, or on its back. */
  const lid = (u: number, v: number, back = 0) => at(left + u, v * c - back * s, deck + v * s + back * c);
  const screen = (a: number, b: number) => lid(2.4 + a * (WIDE - 4.8), 2.4 + b * (DEEP - 4.4));
  const shape = roundRect(0, 0, WIDE, DEEP, 2.4);
  const front = shape.map(({ u, v }) => lid(u, v));
  const whole = poly(hull([...front, ...shape.map(({ u, v }) => lid(u, v, LID))]));
  // The screen can be seen once the lid is past the way the camera looks.
  const seen = s * Math.sqrt(3) > c * Math.SQRT2;

  const { outline, fold } = block(CAMERA, [left, 0, left + WIDE, DEEP], 3, 1.1, up, deck);
  return {
    body: outline,
    keys: fold + flat(5, 4.5, WIDE - 5, 17) + flat(16, 20.5, WIDE - 16, 28.5),
    lid: whole,
    face: seen ? poly(front) : whole,
    page: seen
      ? poly([screen(0, 0), screen(1, 0), screen(1, 1), screen(0, 1)]) + SCREENS[index].map(([from, to, high]) => open([screen(from, high), screen(to, high)])).join("")
      : open([lid(WIDE * 0.44, DEEP * 0.5, LID), lid(WIDE * 0.56, DEEP * 0.5, LID)]),
  };
};
