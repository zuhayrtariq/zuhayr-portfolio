import type { StopId } from "./tour";

/** One part of the silent film of the tour on the home page: the scene it shows, from which second on, and for how long. */
export interface Clip {
  id: StopId;
  beat: number;
  from: number;
  long: number;
  /** The card with the words stands on the left of the film. This is how far the middle of the picture moves out of its way, from 0 to 1. */
  aside: number;
}

/** The film goes through the tour in its own order. After a change here, `npm run trailer` has to film it again. */
export const TRAILER: Clip[] = [
  { id: "welcome", beat: 0, from: 2.9, long: 3.2, aside: 0.24 },
  { id: "work", beat: 2, from: 13.4, long: 4, aside: 0.36 },
  { id: "why", beat: 0, from: 5.6, long: 4, aside: 0.22 },
  { id: "cv", beat: 0, from: 8.6, long: 5, aside: 0.36 },
  { id: "claude", beat: 1, from: 5.2, long: 3.6, aside: 0.4 },
  { id: "clients", beat: 0, from: 7.8, long: 3.2, aside: 0.3 },
  { id: "contact", beat: 0, from: 9.4, long: 3.2, aside: 0.34 },
];

/** The seconds of the film that show a part of the tour. */
export const secondsOf = (id: StopId) => {
  const index = TRAILER.findIndex((clip) => clip.id === id);
  const from = TRAILER.slice(0, index).reduce((sum, { long }) => sum + long, 0);
  return { from, to: from + TRAILER[index].long };
};
