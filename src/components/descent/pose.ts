/** How far apart the layers sit, in hundredths of a slab's width. */
export const GAP = 27;

interface Pose {
  /** The layer the view is centred on. Fractions fall between two. */
  layer: number;
  tilt: number;
  turn: number;
  zoom: number;
  /** How far the stack stands to the side of the words, and below them. 0 is the middle of the window. */
  aside: number;
  below: number;
}

/** The view at each stop on the way down: the whole stack, then one stop for each of the four layers. */
const STOPS: Pose[] = [
  { layer: 1.3, tilt: 58, turn: -37, zoom: 0.8, aside: 1.34, below: 1 },
  { layer: 0, tilt: 40, turn: -20, zoom: 0.98, aside: 1, below: 1 },
  { layer: 1, tilt: 52, turn: -34, zoom: 1, aside: 1, below: 1 },
  { layer: 2, tilt: 52, turn: -46, zoom: 1, aside: 1, below: 1 },
  { layer: 3, tilt: 0, turn: 0, zoom: 1, aside: 0, below: 0 },
];

export const LAST_STOP = STOPS.length - 1;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Rests at each stop, and eases between them. */
const settle = (t: number) => {
  const x = Math.min(1, Math.max(0, (t - 0.18) / 0.64));
  return x * x * x * (x * (x * 6 - 15) + 10);
};

interface View {
  /** The zoom at which the last layer fills its part of the window, and how far below the middle that is. */
  cover?: number;
  coverBelow?: number;
  leanX?: number;
  leanY?: number;
}

const k = (n: number) => `calc(var(--k) * ${n.toFixed(3)})`;

/** Where everything is after `progress` stops. Used for the first paint on the server and for every frame after it. */
export function poseAt(progress: number, { cover = 1, coverBelow = 0, leanX = 0, leanY = 0 }: View = {}) {
  const stop = Math.min(Math.floor(progress), LAST_STOP - 1);
  const t = settle(progress - stop);
  const from = STOPS[stop];
  const to = stop + 1 === LAST_STOP ? { ...STOPS[LAST_STOP], zoom: cover, below: coverBelow } : STOPS[stop + 1];

  const layer = mix(from.layer, to.layer, t);
  const aside = mix(from.aside, to.aside, t);
  const below = mix(from.below, to.below, t);
  // The last layer lies square to the window, so it does not follow the pointer.
  const free = Math.min(1, aside);
  const tilt = mix(from.tilt, to.tilt, t) + leanY * free;
  const turn = mix(from.turn, to.turn, t) + leanX * free;
  const zoom = mix(from.zoom, to.zoom, t);

  const reached = stop + t;
  // A layer that has been read slides up and away before the next one is reached.
  const away = [0, 1, 2, 3].map((index) => Math.min(1, Math.max(0, reached - index - 1) * 1.5));
  return {
    camera: `translate(calc(var(--dx) * ${aside.toFixed(4)}), calc(var(--dy) * ${below.toFixed(4)})) scale(${zoom.toFixed(4)}) rotateX(${tilt.toFixed(3)}deg) rotateZ(${turn.toFixed(3)}deg) translateZ(${k(layer * GAP)})`,
    slabs: away.map((gone, index) => ({
      transform: `translate3d(${k(gone * 40)}, ${k(gone * -260)}, ${k(-index * GAP + gone * 50)})`,
      gone: gone === 1,
      /** How much shadow the layer above still throws on this one. */
      shade: index === 0 ? 0 : 1 - away[index - 1],
    })),
    /** How much of the introduction, and of each layer's words, shows. */
    words: STOPS.map((_, index) => Math.max(0, 1 - Math.abs(progress - index) * 2.6)),
  };
}
