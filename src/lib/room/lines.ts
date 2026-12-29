import { CARE, FULL, THINGS, tourFor, type Beat, type Stop, type ThingWords } from "@/constants/tour";
import type { Scene } from "./director";

/**
 * What Zuhayr says aloud for a text on the page. A review is only read out after his own words have introduced it,
 * because a client's sentence in his voice needs to be announced.
 */
export const spoken = ({ text, quote }: Pick<Beat, "text" | "quote">) => (text && quote ? `${text} “${quote.text}”` : text);

/**
 * The name of the recording of a line, worked out from the line itself. A text that is reworded gets another name, so an
 * old recording is never played over new words: the line stays silent until `npm run voice` has recorded it again.
 */
export const nameOf = (line: string) => {
  let [high, low] = [0xdeadbeef, 0x41c6ce57];
  for (let i = 0; i < line.length; i++) {
    const code = line.charCodeAt(i);
    high = Math.imul(high ^ code, 2654435761);
    low = Math.imul(low ^ code, 1597334677);
  }
  high = Math.imul(high ^ (high >>> 16), 2246822507) ^ Math.imul(low ^ (low >>> 13), 3266489909);
  low = Math.imul(low ^ (low >>> 16), 2246822507) ^ Math.imul(high ^ (high >>> 13), 3266489909);
  return (4294967296 * (2097151 & low) + (high >>> 0)).toString(36);
};

/** The line that belongs to what the page shows now: a moment of the tour, or the thing that the visitor has opened. */
export const lineOf = ({ mode, stop, beat, card, item, doing, full }: Scene, stops: Stop[]) => {
  if (mode === "tour") return spoken(stops[stop].beats[beat]);
  if (!card) return "";
  const words: ThingWords = THINGS[card];
  const part = item === null ? null : words.items?.[item];
  if (part) return spoken(part);
  if (card !== "cat") return words.text;
  return doing === "feed" ? (full ? FULL : CARE.feed.text) : doing === "play" ? CARE.play.text : CARE.stroke.text;
};

/** Every line that can be heard in the room, each of them once. The tour comes first, in its order. */
export const everyLine = () => {
  const tours = [tourFor("direct"), tourFor("upwork")].flatMap((stops) => stops.flatMap(({ beats }) => beats.map(spoken)));
  const things = Object.values<ThingWords>(THINGS).flatMap(({ text, items = [] }) => [text, ...items.map(spoken)]);
  const care = [...Object.values(CARE).map(({ text }) => text), FULL];
  return [...new Set([...tours, ...things, ...care])].filter(Boolean);
};
