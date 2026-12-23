/** The places Zuhayr's story goes through, as points on public/images/land.svg, which is 1600 by 900. */
export interface Place {
  name: string;
  /** What to put under the name. */
  note?: string;
  x: number;
  y: number;
}

const KARACHI: Place = { name: "Karachi", note: "2019, and back again in 2022", x: 1195, y: 686 };
const ISTANBUL: Place = { name: "Istanbul", note: "Spring 2022", x: 639, y: 403 };
const ISLAMABAD: Place = { name: "Islamabad", note: "Now", x: 1284, y: 538 };
/** Where the photo under the map was taken. */
export const PARIS: Place = { name: "Paris", x: 249, y: 240 };

export const PLACES = [KARACHI, ISTANBUL, ISLAMABAD, PARIS];

/** The moves between them, in order. */
export const MOVES: [Place, Place][] = [
  [KARACHI, ISTANBUL],
  [ISTANBUL, KARACHI],
  [KARACHI, ISLAMABAD],
];
