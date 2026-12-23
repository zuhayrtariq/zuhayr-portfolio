import type { Look } from "@/constants/looks";

/** What the desk and the things on it are painted. The laptops and screens are the grey they come in. */
export const DESK_COLOURS = {
  top: "#7a2434",
  legs: "#4d0f20",
  shell: "#dcdad6",
  edge: "#b9b5b0",
  key: "#2b2526",
  ink: "#24060f",
  white: "#fffaf2",
  board: "#0f5f48",
  lamp: "#0f5f48",
  mug: "#fff3dc",
  pot: "#c21f45",
  leaf: "#1c7a4c",
  cover: "#f2a3b8",
  gold: "#ffb92e",
  /** The cord of the standing lamp, and the dark fittings of the lamp and the suitcase. */
  cord: "#ffb92e",
  trim: "#24060f",
  /** The chair is the grey and black that it is. */
  leather: "#444349",
  velvet: "#1d1b1e",
  frame: "#232226",
  rubber: "#161518",
  /** The letter on its pillows. */
  letter: "#ffb12b",
  shade: "#f2a3b8",
  /** What the shade is like with its lamp on. */
  lit: "#ff8a63",
  case: "#0f5f48",
  rib: "#0b4c39",
  rug: "#f2a3b8",
  rugEdge: "#7a2434",
  rugLine: "#fff0d2",
  rugLetters: ["#7a2434", "#fff6e6", "#0f5f48"],
  /** The stickers on the suitcase: the ground of each and its letters. */
  stickers: { Istanbul: ["#7a2434", "#fffaf2"], Paris: ["#f2a3b8", "#24060f"], Karachi: ["#ffb92e", "#24060f"], Islamabad: ["#fff3dc", "#7a2434"] },
  /** Lamplight on the floor. */
  pool: "#c8671d",
  /** What the room gives back to them, from above and from below. */
  above: "#fff6e2",
  below: "#e9a53a",
  shadow: "#1c0409",
};

export type RoomColours = typeof DESK_COLOURS;

const [PLASTER, CARD, SLATE] = ["#f4f5f3", "#dfe2df", "#c3c9c5"];

/**
 * The room in the professional look: the same one as an architect's white model. What is on the screens, the photo and
 * the medal keep their colours, so they are what is looked at.
 */
const MODEL: RoomColours = {
  top: PLASTER,
  legs: CARD,
  shell: PLASTER,
  edge: CARD,
  key: SLATE,
  ink: "#2a2c2c",
  white: "#ffffff",
  board: CARD,
  lamp: PLASTER,
  mug: PLASTER,
  pot: CARD,
  leaf: PLASTER,
  cover: PLASTER,
  gold: "#e2a93a",
  cord: SLATE,
  trim: SLATE,
  leather: PLASTER,
  velvet: SLATE,
  frame: CARD,
  rubber: CARD,
  letter: "#ffffff",
  shade: PLASTER,
  lit: "#ffc48a",
  case: PLASTER,
  rib: CARD,
  rug: PLASTER,
  rugEdge: SLATE,
  rugLine: PLASTER,
  rugLetters: [CARD, "#ffffff", SLATE],
  stickers: {
    Istanbul: ["#ffffff", "#8d9792"],
    Paris: ["#ffffff", "#8d9792"],
    Karachi: ["#ffffff", "#8d9792"],
    Islamabad: ["#ffffff", "#8d9792"],
  },
  pool: "#ffd9a0",
  above: "#ffffff",
  below: "#cfd6d2",
  shadow: "#1c2b27",
};

export const ROOM_COLOURS: Record<Look, RoomColours> = { casual: DESK_COLOURS, professional: MODEL };
