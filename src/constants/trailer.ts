import type { StopId } from "./tour";

/** A piece of the silent film of the tour on the home page: the scene it shows, from which second on, and for how long. */
export interface Clip {
  id: StopId;
  beat: number;
  from: number;
  long: number;
  /** The card with the words stands on the left of the film. This is how far the middle of the picture moves out of its way, from 0 to 1. */
  aside: number;
}

/** The film goes through the tour in its own order, and a part can have several pieces. After a change here, `npm run trailer` has to film it again. */
export const TRAILER: Clip[] = [
  { id: "welcome", beat: 0, from: 3.6, long: 4.2, aside: 0.24 },
  { id: "welcome", beat: 0, from: 11, long: 2.6, aside: 0.24 },
  { id: "welcome", beat: 1, from: 8.4, long: 2.4, aside: 0.24 },
  { id: "work", beat: 0, from: 9.4, long: 2.6, aside: 0.24 },
  { id: "work", beat: 1, from: 14.8, long: 4, aside: 0.36 },
  { id: "claude", beat: 0, from: 23.4, long: 4, aside: 0.3 },
  { id: "cv", beat: 0, from: 11.4, long: 5, aside: 0.24 },
  { id: "clients", beat: 0, from: 8, long: 3, aside: 0.34 },
  { id: "contact", beat: 0, from: 11.4, long: 2.6, aside: 0.3 },
  { id: "contact", beat: 1, from: 12, long: 3.4, aside: 0.34 },
];

const together = (clips: Clip[]) => clips.reduce((sum, { long }) => sum + long, 0);

/** The seconds of the film that show a part of the tour. */
export const secondsOf = (id: StopId) => {
  const from = together(TRAILER.slice(0, TRAILER.findIndex((clip) => clip.id === id)));
  return { from, to: from + together(TRAILER.filter((clip) => clip.id === id)) };
};
