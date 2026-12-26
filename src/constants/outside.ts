/** Life outside work, in Zuhayr's own words: they play padel and travel. */

const list = new Intl.ListFormat("en-GB", { type: "conjunction" });

/** One place Zuhayr has travelled to, as a sticker on a suitcase. */
export interface Stamp {
  name: string;
  /** What it is called in the middle of a sentence, where that is different. */
  inText?: string;
  ground: string;
  text: string;
  shape: "round" | "strip";
  /** The middle of it, in hundredths of the suitcase, how wide it is, and how far it is turned. */
  x: number;
  y: number;
  size: number;
  turn: number;
}

const stamp = (name: string, [ground, text]: [string, string], shape: Stamp["shape"], [x, y, size, turn]: [number, number, number, number], inText?: string): Stamp => ({
  name,
  inText,
  ground,
  text,
  shape,
  x,
  y,
  size,
  turn,
});

const [MARIGOLD, CREAM, PINK, CRIMSON, MAROON, BLUE]: [string, string][] = [
  ["#ffb92e", "#24060f"],
  ["#fff3dc", "#7a2434"],
  ["#f2a3b8", "#24060f"],
  ["#d6233d", "#fffaf2"],
  ["#5b1730", "#ffd9a0"],
  ["#2d4fb8", "#ffffff"],
];

/** Every country Zuhayr has travelled to, in the order they are named in a sentence. */
export const TRAVELS: Stamp[] = [
  stamp("Germany", MARIGOLD, "strip", [21, 13, 33, -5]),
  stamp("Switzerland", CRIMSON, "strip", [70, 11, 40, 3]),
  stamp("Austria", CREAM, "round", [15, 34, 20, -9]),
  stamp("Belgium", MAROON, "strip", [49, 27, 31, -3]),
  stamp("Netherlands", BLUE, "strip", [47, 45, 39, 4], "the Netherlands"),
  stamp("France", PINK, "round", [85, 32, 21, 8]),
  stamp("Turkey", CRIMSON, "strip", [18, 56, 29, 6]),
  stamp("Georgia", CREAM, "strip", [80, 53, 30, -6]),
  stamp("Azerbaijan", PINK, "strip", [51, 62, 36, -4]),
  stamp("Dubai", MARIGOLD, "round", [86, 73, 20, 10]),
  stamp("Malaysia", BLUE, "strip", [21, 76, 32, -7]),
  stamp("Thailand", MAROON, "round", [59, 82, 22, 5]),
  stamp("USA", CREAM, "strip", [27, 92, 24, 4], "the USA"),
];

/** All of them in one sentence. */
export const COUNTRIES = list.format(TRAVELS.map(({ name, inText }) => inText ?? name));
