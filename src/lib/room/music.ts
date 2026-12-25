/** One sound in the file that scripts/room/sounds.py makes. Times are in seconds, pitches in hertz. */
export interface Note {
  at: number;
  long: number;
  pitch?: number;
  /** The part that repeats while the note is held, counted from its start. */
  repeat?: [number, number];
}

export type Notes = Record<string, Note>;

export interface Bank {
  buffer: AudioBuffer;
  notes: Notes;
  /** By how much the browser has shifted everything while it unpacked the file. */
  shift: number;
}

/** The scale of each piece: the names of the notes in a raga, and how many half steps they lie above the first one. */
const SARGAM = { S: 0, r: 1, R: 2, g: 3, G: 4, m: 5, M: 6, P: 7, d: 8, D: 9, n: 10, N: 11 } as const;

/** Reads notes such as "S.5 R2 ,N1 G'1 -2": a name, "," for the octave below and "'" for the one above, and how many beats. The first note of the scale is `sa`. */
const read = (sa: number) => (text: string) =>
  text
    .split(/[\s|]+/)
    .filter(Boolean)
    .map((word) => {
      const [, low, name, high, beats] = /^(,?)([a-zA-Z-])('?)([\d.]+)$/.exec(word) ?? [];
      return { key: name === "-" ? null : sa + SARGAM[name as keyof typeof SARGAM] + (low ? -12 : 0) + (high ? 12 : 0), beats: Number(beats) };
    });

type Phrase = ReturnType<ReturnType<typeof read>>;

/** One bar of harmony: what the bass plays (beat, note, strength), the chord from low to high, and what is held under it. */
interface Chord {
  bass: [number, number, number][];
  keys: number[];
  hold: number[];
}

/** The instruments whose notes die away. "piano" is the electric one. */
type Plucked = "piano" | "santoor" | "grand" | "guitar" | "sitar" | "marimba";

/** Who plays the tune: how many half steps above what is written, how strongly, and whether a long note is many quick strokes. */
interface Voice {
  kind: Plucked | "flute";
  up?: number;
  loud?: number;
  rolls?: boolean;
}

export const LAYERS = ["drone", "keys", "chords", "hold", "bass", "drums", "lead", "bells"] as const;
export type Layer = (typeof LAYERS)[number];

/** How loud each layer is while the tour is at a stop. What is said for the keys also goes for the chords of a piece without an electric piano. */
export type Mix = Record<Layer, number>;

interface Piece {
  /** What the page calls it. */
  name: string;
  /** Beats in a minute, how many of them make a bar, and how late every second sixteenth comes: 0.5 is not late at all. */
  tempo: number;
  beats: number;
  swing: number;
  chords: Chord[];
  /** Tunes of two bars. */
  phrases: Phrase[];
  /** What plays the chords in a bar: the beat, which notes of the chord, how strongly. */
  keys: [number, number[], number][][];
  /** The drums, in `grid` parts of a beat: two bars that take turns, one that leads into the next eight bars, and what goes on over all of them. */
  grid: number;
  drums: { theka: string[]; fill: string; over: string[] };
  /** Who plays: the chords, the tune and the answer to it, what is held, the first note of the drone in half steps above D, and the quick notes of the small world. */
  band: { keys: Plucked; lead: Voice; answer: Voice; hold: "strings" | "harmonium"; drone: number | null; small: Plucked };
  /** How loud its layers are next to those of the other pieces. */
  mix: Partial<Mix>;
}

/** The same harmony, higher or lower. */
const moved = (chords: Chord[], by: number): Chord[] =>
  chords.map(({ bass, keys, hold }) => ({ bass: bass.map(([beat, key, strength]) => [beat, key + by, strength]), keys: keys.map((key) => key + by), hold: hold.map((key) => key + by) }));

const D = read(62);
const SANTOOR: Voice = { kind: "santoor", up: 12, loud: 0.75, rolls: true };

/**
 * Six records, each with its own instruments, speed and key, so that nobody takes one for another. Three are on a raga for a
 * time of the day: Brindavani Sarang for the afternoon, Yaman for the evening and Bageshri for the late night. "Mountain road"
 * is a tune in the manner of Pahadi, in six. The harmony under them is written for this page.
 */
export const PIECES: Piece[] = [
  {
    // Dulcimer, flute and tabla over an electric piano, in D.
    name: "Afternoon sun",
    tempo: 78,
    beats: 4,
    swing: 0.53,
    chords: [
      { bass: [[0, 38, 0.8], [2, 45, 0.55], [3.5, 50, 0.4]], keys: [57, 62, 64, 69], hold: [57, 62, 69] },
      { bass: [[0, 36, 0.8], [1.5, 36, 0.4], [2.5, 43, 0.55]], keys: [52, 60, 62, 67], hold: [55, 60, 64] },
      { bass: [[0, 43, 0.8], [2, 38, 0.5], [3.5, 43, 0.4]], keys: [55, 57, 62, 67], hold: [55, 62, 67] },
      { bass: [[0, 45, 0.8], [1.5, 45, 0.4], [2.5, 40, 0.55], [3.5, 36, 0.4]], keys: [55, 62, 64, 69], hold: [57, 62, 64] },
    ],
    phrases: ["N.5 S.5 R2 -1 | m1 R1 S2", "R.5 m.5 P2 -1 | n.5 P.5 m.5 R.5 S2", "m.5 P.5 N1 S'2 | -1 R'.5 S'.5 n1 P1", "S'1 n.5 P.5 m1 R1 | m.5 R.5 ,n1 S2", "P3 -1 | m.5 P.5 m.5 R.5 S2", "R2 m1 P1 | m1 R1 -2", "-2 S.5 R.5 m.5 P.5 | n1 P3", "S'3 -1 | n1 P1 m1 R1"].map(D),
    keys: [
      [[0, [0], 0.7], [0.5, [2], 0.42], [1, [1], 0.5], [1.5, [3], 0.46], [2, [2], 0.55], [2.5, [1], 0.4], [3, [3], 0.5], [3.5, [2], 0.38]],
      [[0, [0, 2], 0.62], [1, [1], 0.44], [1.5, [3], 0.5], [2.5, [2], 0.46], [3, [1], 0.4], [3.5, [3], 0.42]],
    ],
    grid: 4,
    drums: { theka: ["D.G.N.t.N.K.d.N.", "D.GtN.t.N.Ktd.N."], fill: "D.tKN.tKN.tKDtDt", over: ["s.a.s.a.s.a.s.a."] },
    band: { keys: "piano", lead: { kind: "flute" }, answer: SANTOOR, hold: "strings", drone: 0, small: "santoor" },
    mix: {},
  },
  {
    // A slow flute over the drone and the strings, without drums, in D.
    name: "Evening flute",
    tempo: 60,
    beats: 4,
    swing: 0.5,
    chords: [
      { bass: [[0, 38, 0.8], [2.5, 45, 0.45]], keys: [54, 61, 64, 69], hold: [57, 61, 66] },
      { bass: [[0, 38, 0.8], [2, 50, 0.4], [3, 40, 0.42]], keys: [56, 59, 64, 71], hold: [56, 59, 64] },
      { bass: [[0, 35, 0.8], [2.5, 42, 0.45]], keys: [57, 61, 62, 66], hold: [54, 61, 66] },
      { bass: [[0, 33, 0.8], [2, 45, 0.4], [3, 40, 0.42]], keys: [57, 59, 61, 64], hold: [57, 61, 64] },
    ],
    phrases: [",N1 R1 G2 | R1 G.5 R.5 S2", "G1 M1 D1 N1 | D1 P3", "P1 M.5 G.5 R2 | G1 R1 ,N.5 R.5 S1", "M.5 D.5 N1 S'2 | -1 N1 D1 P1", "N1 D1 P1 M1 | G2 R2", "S'3 N1 | R'1 S'1 N1 D1", "G3 -1 | M1 G1 R1 G1", "-2 ,N.5 R.5 G.5 M.5 | P4"].map(D),
    keys: [
      [[0, [0, 1, 2, 3], 0.56], [2.5, [1, 3], 0.36]],
      [[0, [0, 1, 2], 0.54], [2, [3], 0.38], [3, [1, 2], 0.32]],
    ],
    grid: 4,
    drums: { theka: ["................"], fill: "................", over: [] },
    band: { keys: "piano", lead: { kind: "flute" }, answer: { kind: "flute" }, hold: "strings", drone: 0, small: "santoor" },
    mix: { drone: 1.5, keys: 0.8, hold: 1.4, bass: 0.8, drums: 0, lead: 1 },
  },
  {
    // A slow beat from a drum kit under an electric piano and a guitar, in C.
    name: "Night shift",
    tempo: 80,
    beats: 4,
    swing: 0.6,
    chords: moved(
      [
        { bass: [[0, 38, 0.85], [1.5, 38, 0.45], [2.75, 45, 0.5]], keys: [53, 57, 60, 64], hold: [57, 60, 65] },
        { bass: [[0, 41, 0.85], [2.5, 41, 0.4], [3, 40, 0.42], [3.5, 38, 0.42]], keys: [57, 60, 64, 67], hold: [57, 60, 64] },
        { bass: [[0, 36, 0.85], [1.5, 36, 0.45], [2.75, 43, 0.5]], keys: [52, 59, 62, 67], hold: [55, 59, 64] },
        { bass: [[0, 43, 0.85], [2.5, 38, 0.45], [3.5, 36, 0.45]], keys: [53, 57, 59, 64], hold: [55, 59, 65] },
      ],
      -2,
    ),
    phrases: [",D1 ,n1 S2 | m1 g1 R.5 S1.5", "g1 m1 D2 | n1 D1 m2", "m.5 D.5 n1 S'2 | -1 n1 D1 m1", "S'1 n1 D1 m1 | P.5 D.5 m.5 g.5 R1 S1", "S3 -1 | ,n.5 S.5 g1 m2", "D3 n1 | D1 m1 g2", "-2 g.5 m.5 g.5 R.5 | S4", "S'2 g'1 R'1 | S'1 n1 D2"].map(read(60)),
    keys: [
      [[0, [0, 1, 2, 3], 0.58], [1.5, [1, 2, 3], 0.4], [2.75, [2, 3], 0.36]],
      [[0, [0, 1, 2, 3], 0.58], [1.75, [1, 2], 0.38], [3, [3], 0.34], [3.5, [2], 0.3]],
    ],
    grid: 4,
    drums: { theka: ["x...r..x..x.r...", "x...r.....x.r..x"], fill: "x...r..x.xx.r.rr", over: ["h.h.h.hhh.h.h.hh"] },
    band: { keys: "piano", lead: { kind: "guitar", loud: 0.85 }, answer: { kind: "piano", up: 12, loud: 0.6 }, hold: "strings", drone: null, small: "santoor" },
    mix: { keys: 1.1, hold: 0.9, drums: 1.5, lead: 1.2 },
  },
  {
    // A sitar and a dulcimer over a guitar, a harmonium and the tabla, six beats to the bar, in G.
    name: "Mountain road",
    tempo: 168,
    beats: 6,
    swing: 0.5,
    chords: [
      { bass: [[0, 43, 0.8], [3, 50, 0.5]], keys: [55, 59, 62, 67], hold: [62, 67] },
      { bass: [[0, 48, 0.8], [3, 43, 0.5]], keys: [55, 60, 64, 67], hold: [64, 67] },
      { bass: [[0, 43, 0.8], [3, 47, 0.45], [5, 45, 0.4]], keys: [59, 62, 67, 71], hold: [62, 67] },
      { bass: [[0, 50, 0.8], [3, 45, 0.5]], keys: [57, 62, 66, 69], hold: [62, 66] },
    ],
    phrases: ["P2 D1 S'2 D1 | P3 G2 R1", "G1 P1 D1 S'3 | D1 P1 G1 P3", "S'2 R'1 G'2 R'1 | S'3 D2 P1", "D1 S'1 D1 P2 G1 | R2 G1 S3", "S2 R1 G2 P1 | D3 P3", "-3 G1 P1 D1 | S'6", "G'2 R'1 S'2 D1 | P2 D1 P3", "P1 G1 R1 S2 ,D1 | S6"].map(read(55)),
    keys: [
      [[0, [0], 0.62], [1, [1], 0.4], [2, [2], 0.46], [3, [3], 0.56], [4, [2], 0.4], [5, [1], 0.44]],
      [[0, [0], 0.62], [1, [2], 0.42], [2, [3], 0.48], [3, [1], 0.5], [4, [2], 0.42], [5, [3], 0.46]],
    ],
    grid: 2,
    drums: { theka: ["D.d.N.D.T.N.", "D.d.NtD.T.Nt"], fill: "DtdtN.DtTtNt", over: ["s.a.s.s.a.s.", "......m....."] },
    band: { keys: "guitar", lead: { kind: "sitar", loud: 0.9 }, answer: SANTOOR, hold: "harmonium", drone: 5, small: "santoor" },
    mix: { drone: 0.9, keys: 1.4, hold: 1.5, drums: 0.9, lead: 1.35 },
  },
  {
    // A piano in three, with a bass and brushes, in F.
    name: "Waltz for Muezza",
    tempo: 92,
    beats: 3,
    swing: 0.5,
    chords: [
      { bass: [[0, 41, 0.8]], keys: [57, 60, 64], hold: [57, 60, 64] },
      { bass: [[0, 38, 0.8]], keys: [57, 60, 65], hold: [57, 60, 65] },
      { bass: [[0, 43, 0.8]], keys: [58, 62, 65], hold: [58, 62, 65] },
      { bass: [[0, 36, 0.8], [2, 40, 0.4]], keys: [58, 60, 64], hold: [58, 64] },
      { bass: [[0, 45, 0.8]], keys: [55, 60, 64], hold: [55, 60, 64] },
      { bass: [[0, 38, 0.8]], keys: [57, 60, 65], hold: [57, 60, 65] },
      { bass: [[0, 34, 0.8]], keys: [57, 62, 65], hold: [58, 62, 65] },
      { bass: [[0, 36, 0.8], [2, 43, 0.45]], keys: [58, 60, 65], hold: [58, 60, 65] },
    ],
    phrases: ["P2 D1 | P1.5 G.5 R1", "S'2 N1 | D2 P1", "G1 P1 S'1 | N2 D1", "D1.5 P.5 G1 | P3", "m1 G1 R1 | S2 -1", "-1 P1 D1 | S'3", "R'1 S'1 N1 | D1 P1 G1", "G2 R1 | S3", "P1 G1 P1 | D2 S'1"].map(read(65)),
    keys: [
      [[1, [0, 1, 2], 0.44], [2, [0, 1, 2], 0.36]],
      [[1, [0, 2], 0.42], [1.5, [1], 0.3], [2, [0, 1, 2], 0.36]],
    ],
    grid: 4,
    drums: { theka: ["....b...b..."], fill: "....b...b.b.", over: [] },
    band: { keys: "grand", lead: { kind: "grand", loud: 0.9 }, answer: { kind: "grand", up: 12, loud: 0.7 }, hold: "strings", drone: null, small: "santoor" },
    mix: { keys: 1.5, hold: 0.9, bass: 1.1, drums: 1.3, lead: 2.6 },
  },
  {
    // A marimba and a guitar over a light beat, in A.
    name: "Departures",
    tempo: 104,
    beats: 4,
    swing: 0.5,
    chords: [
      { bass: [[0, 45, 0.8], [1.5, 45, 0.4], [2.5, 52, 0.5]], keys: [57, 61, 64, 69], hold: [57, 64] },
      { bass: [[0, 42, 0.8], [1.5, 42, 0.4], [2.5, 49, 0.5]], keys: [57, 61, 66, 69], hold: [57, 61] },
      { bass: [[0, 38, 0.8], [1.5, 38, 0.4], [2.5, 45, 0.5]], keys: [57, 62, 66, 69], hold: [57, 62] },
      { bass: [[0, 40, 0.8], [1.5, 40, 0.4], [2.5, 47, 0.5], [3.5, 44, 0.4]], keys: [56, 59, 64, 68], hold: [59, 64] },
    ],
    phrases: ["S.5 R.5 G1 P2 | D1 P1 G2", "P1 D1 S'2 | D.5 S'.5 D.5 P.5 G2", "G.5 P.5 D1 P1 G1 | R1 G1 S2", "S'2 D1 P1 | G1 R1 S2", "-1 S.5 R.5 G1 P1 | D2 S'2", "R'1 S'1 D1 P1 | D3 -1", "P1.5 G.5 R1 S1 | ,D1 S3", "S'1 R'1 G'2 | R'1 S'1 D2"].map(read(57)),
    keys: [
      [[0, [0], 0.6], [0.5, [2], 0.4], [1, [1], 0.46], [1.5, [3], 0.5], [2.5, [2], 0.44], [3, [1], 0.42], [3.5, [3], 0.46]],
      [[0, [0, 2], 0.55], [0.75, [1], 0.4], [1.5, [3], 0.5], [2, [2], 0.42], [2.75, [1], 0.4], [3.5, [3], 0.46]],
    ],
    grid: 4,
    drums: { theka: ["x.....x...x.....", "x.....x...x...x."], fill: "x..x..x...x.r.rr", over: ["....r.......r...", "s.a.s.a.s.a.s.a."] },
    band: { keys: "marimba", lead: { kind: "guitar", loud: 0.9 }, answer: { kind: "marimba", up: 12, loud: 0.7 }, hold: "strings", drone: null, small: "marimba" },
    mix: { hold: 0.8, drums: 1.4, lead: 1.5 },
  },
];

/** Which drum each letter of a pattern is, and how strong. Capitals and the first small letters are strokes on the tabla, the last ones the drums of a kit. */
const STROKES: Record<string, [string, number][]> = {
  D: [["ge", 0.8], ["na", 0.62]],
  d: [["ge", 0.6], ["tin", 0.6]],
  G: [["ge", 0.8]],
  N: [["na", 0.55]],
  T: [["tin", 0.6]],
  U: [["tu", 0.6]],
  K: [["ke", 0.5]],
  t: [["te", 0.26]],
  k: [["kick", 0.85]],
  b: [["brush", 0.5]],
  s: [["shaker", 0.16]],
  a: [["shaker", 0.34]],
  x: [["kick2", 1]],
  r: [["rim", 0.8]],
  h: [["hat", 0.32]],
  c: [["clap", 0.5]],
  m: [["tamb", 0.42]],
};

/** How loud each layer is when everything plays. */
const FULL: Mix = { drone: 0.22, keys: 0.27, chords: 0.5, hold: 0.2, bass: 0.7, drums: 0.5, lead: 0.34, bells: 0.6 };
/** How much of each goes into the room around it. */
const ROOM: Mix = { drone: 0.12, keys: 0.2, chords: 0.24, hold: 0.3, bass: 0.02, drums: 0.12, lead: 0.42, bells: 0.4 };
const SIDE: Partial<Mix> = { keys: -0.12, chords: -0.12, bells: 0.34, lead: 0.08, hold: 0 };

/** How many bars a piece plays before its drums and its tune come in. */
const INTRO = { drums: 1, tune: 2 };

/** Whether a note lies a half step above another one, in any octave. Held together, the two sound wrong. */
const rubs = (high: number, low: number) => (((high - low) % 12) + 12) % 12 === 1;

/** The notes of a phrase that last, bar by bar. */
const longNotes = (phrase: Phrase, bar: number) => {
  const bars: number[][] = [[], []];
  let b = 0;
  for (const { key, beats } of phrase) {
    if (key !== null && beats >= bar / 4) bars[b < bar ? 0 : 1].push(key);
    b += beats;
  }
  return bars;
};

/** Numbers that seem random, but are the same every time. */
const dice = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const hertz = (key: number) => 440 * 2 ** ((key - 69) / 12);

/** From how many seconds on a note of the flute trembles. */
const LONG = 0.9;

/** The sound of a room that is a little larger than the one on the page. */
export const roomSound = (context: BaseAudioContext, long = 2.4) => {
  const { sampleRate } = context;
  const count = Math.round(long * sampleRate);
  const buffer = context.createBuffer(2, count, sampleRate);
  const next = dice(41);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let soft = 0;
    for (let i = 0; i < count; i++) {
      const t = i / sampleRate;
      // High sounds die first.
      const keep = 0.25 + 0.68 * Math.min(1, t / 0.9);
      soft = soft * keep + (next() * 2 - 1) * (1 - keep);
      data[i] = soft * Math.exp((-6.9 * t) / long) * Math.min(1, t / 0.012);
    }
  }
  return buffer;
};

/** Plays the pieces, bar after bar. The harmony is written down, and which phrase comes next is decided while it plays. */
export class Music {
  /** Everything that it plays goes in here. */
  readonly out: GainNode;
  private readonly layers: Record<Layer, GainNode>;
  private readonly thin: BiquadFilterNode;
  private readonly next = dice(20261224);
  private piece = 0;
  private wanted = 0;
  private bar = 0;
  /** When the next bar begins, on the clock of the context. */
  private at = 0;
  private lastPhrase: Phrase | null = null;
  private phrase: { notes: Phrase; answer: boolean } | null = null;
  /** How loud the stop of the tour wants each layer. */
  private asked: Partial<Mix> = {};
  private readonly breath: AudioBuffer;
  /** Everything that sounds or is about to. */
  private readonly sources = new Set<AudioScheduledSourceNode>();

  constructor(
    private readonly context: BaseAudioContext,
    private readonly bank: Bank,
    into: AudioNode,
  ) {
    this.out = context.createGain();
    // In the small world on the table there are no low notes.
    this.thin = new BiquadFilterNode(context, { type: "highpass", frequency: 24, Q: 0.4 });
    this.out.connect(this.thin).connect(into);
    const around = context.createConvolver();
    around.buffer = roomSound(context);
    const back = new GainNode(context, { gain: 1.5 });
    around.connect(back).connect(this.out);
    const echo = new DelayNode(context, { delayTime: 0.58, maxDelayTime: 1 });
    const again = new GainNode(context, { gain: 0.26 });
    echo.connect(again).connect(echo);
    echo.connect(new GainNode(context, { gain: 0.16 })).connect(this.out);
    this.layers = Object.fromEntries(
      LAYERS.map((name) => {
        const gain = new GainNode(context, { gain: 0 });
        // The recordings of the electric piano are dull. Its hammers ring like small bells.
        const tone = new BiquadFilterNode(context, { type: "highshelf", frequency: 1300, gain: name === "keys" ? 11 : 0 });
        gain.connect(tone).connect(new StereoPannerNode(context, { pan: SIDE[name] ?? 0 })).connect(this.out);
        gain.connect(new GainNode(context, { gain: ROOM[name] })).connect(around);
        if (name === "lead" || name === "bells") gain.connect(echo);
        return [name, gain];
      }),
    ) as Record<Layer, GainNode>;
    const count = context.sampleRate;
    this.breath = context.createBuffer(1, count, context.sampleRate);
    const data = this.breath.getChannelData(0);
    for (let i = 0; i < count; i++) data[i] = this.next() * 2 - 1;
  }

  /** Begins the piece that is wanted at a moment on the clock of the context. */
  start(at: number) {
    this.stop(0);
    this.at = at;
    this.bar = 0;
    this.piece = this.wanted;
    this.phrase = this.lastPhrase = null;
    const { gain } = this.out;
    gain.cancelScheduledValues(0);
    gain.setValueAtTime(1, this.context.currentTime);
    this.level(0.05);
  }

  /** Ends everything that has been written down. */
  stop(seconds = 0.3) {
    for (const source of this.sources) source.stop(this.context.currentTime + seconds);
    this.sources.clear();
  }

  private keep<T extends AudioScheduledSourceNode>(source: T) {
    this.sources.add(source);
    source.onended = () => this.sources.delete(source);
    return source;
  }

  /** Which piece plays. Another one begins after a moment of silence, as when somebody changes the record. */
  set choice(piece: number) {
    this.wanted = ((piece % PIECES.length) + PIECES.length) % PIECES.length;
  }

  get choice() {
    return this.wanted;
  }

  /** Brings the layers to how loud they are to be. */
  mix(mix: Partial<Mix>, seconds = 1.6, small = false) {
    this.asked = mix;
    this.level(seconds);
    this.thin.frequency.setTargetAtTime(small ? 260 : 24, this.context.currentTime, 0.4);
  }

  private level(seconds: number, at = this.context.currentTime) {
    const own = PIECES[this.piece].mix;
    for (const name of LAYERS) {
      // The chords of a piece without an electric piano are as loud as the keys are asked to be.
      const from = name === "chords" ? "keys" : name;
      this.layers[name].gain.setTargetAtTime(FULL[name] * (this.asked[from] ?? 0) * (own[from] ?? 1), at, seconds / 3);
    }
  }

  /** Writes down everything that begins before this moment. */
  plan(until: number) {
    while (this.at < until) {
      if (this.wanted !== this.piece) {
        this.change();
        continue;
      }
      const piece = PIECES[this.piece];
      if (this.bar % 2 === 0) this.choosePhrase(piece);
      this.playBar(piece, this.at, this.bar);
      this.at += (60 / piece.tempo) * piece.beats;
      this.bar++;
    }
  }

  /** Lets what plays die away, and begins the piece that is wanted from its first bar. */
  private change() {
    const { context, out } = this;
    const now = context.currentTime;
    const [end, begin] = [now + 0.9, now + 1.7];
    out.gain.cancelScheduledValues(now);
    out.gain.setTargetAtTime(0, now, 0.22);
    out.gain.setValueAtTime(1, begin - 0.04);
    this.stop(end - now);
    this.piece = this.wanted;
    this.bar = 0;
    this.at = begin;
    this.phrase = this.lastPhrase = null;
    this.level(0.05, begin - 0.2);
  }

  private choosePhrase({ phrases, chords, beats }: Piece) {
    // A phrase, then its answer on another instrument, and every now and then a rest.
    const turn = ((this.bar - INTRO.tune) >> 1) % 4;
    if (this.bar < INTRO.tune || turn === 3) return void (this.phrase = null);
    // Only phrases that go with the bass of these two bars.
    const fits = phrases.filter((phrase) => phrase !== this.lastPhrase && longNotes(phrase, beats).every((keys, i) => keys.every((key) => !rubs(key, chords[(this.bar + i) % chords.length].bass[0][1]))));
    const from = fits.length ? fits : phrases;
    const notes = from[Math.floor(this.next() * from.length)];
    this.lastPhrase = notes;
    this.phrase = { notes, answer: turn === 1 };
  }

  private playBar(piece: Piece, at: number, bar: number) {
    const { band, grid, beats } = piece;
    const beat = 60 / piece.tempo;
    const chord = piece.chords[bar % piece.chords.length];
    const when = (b: number) => {
      // Every second sixteenth comes late.
      const sixteenth = b * 4;
      const whole = Math.floor(sixteenth / 2 + 1e-6) * 2;
      const rest = sixteenth - whole;
      return at + ((whole + (rest >= 1 ? piece.swing * 2 + (rest - 1) * 2 * (1 - piece.swing) : rest * piece.swing * 2)) / 4) * beat;
    };
    const loose = () => (this.next() - 0.5) * 0.012;

    if (band.drone !== null) this.drone(at, beat * beats, bar, band.drone);
    // What would rub against a long note of the tune is left out.
    const tune = this.phrase ? longNotes(this.phrase.notes, beats)[bar % 2] : [];
    const good = (key: number) => !tune.some((high) => rubs(high, key));
    for (const key of chord.hold.filter(good)) this.held(band.hold, key, at, beat * beats);
    const keys = piece.keys[(bar >> 2) % piece.keys.length];
    const layer = band.keys === "piano" ? "keys" : "chords";
    for (const [b, notes, strength] of keys)
      notes.forEach((n, i) => {
        if (good(chord.keys[n])) this.pluck(layer, band.keys, chord.keys[n], when(b) + i * 0.018 + loose(), strength * (0.9 + 0.2 * this.next()));
      });
    for (const [b, key, strength] of chord.bass) this.pluck("bass", "bass", key, when(b) + loose() * 0.5, strength);

    const { theka, fill, over } = piece.drums;
    const main = bar % 8 === 7 ? fill : (theka[bar % 4 === 3 ? 1 : 0] ?? theka[0]);
    if (bar >= INTRO.drums)
      for (const line of [main, ...over])
        [...line].forEach((letter, i) => {
          for (const [name, strength] of STROKES[letter] ?? []) this.hit(name, when(i / grid) + loose() * 0.6, strength * (0.86 + 0.28 * this.next()));
        });

    this.sing(piece, when, beat, bar % 2);
    // The small world on the table has its own music: quick notes over the chord of the bar.
    const high = [...chord.keys.map((key) => key + 12), chord.keys[1] + 24];
    const order = [0, 2, 3, 1, 2, 4, 3, 2, 0, 1, 3, 2, 4, 3, 1, 2];
    for (let i = 0; i < beats * grid; i++)
      if (i % 2 === 0 || this.next() < 0.4) this.pluck("bells", band.small, high[order[i % order.length] % high.length], when(i / grid) + loose(), (i % grid === 0 ? 0.62 : 0.4) * (0.85 + 0.3 * this.next()));
  }

  /** The recording whose pitch is nearest. */
  private nearest(kind: string, pitch: number) {
    const { notes } = this.bank;
    let best = `${kind}0`;
    for (let i = 0; `${kind}${i}` in notes; i++) {
      const far = (name: string) => Math.abs(Math.log2((notes[name].pitch ?? 1) / pitch));
      if (far(`${kind}${i}`) < far(best)) best = `${kind}${i}`;
    }
    return notes[best];
  }

  private pluck(layer: Layer, kind: string, key: number, at: number, strength: number) {
    const { context, bank } = this;
    const note = this.nearest(kind, hertz(key));
    const source = this.keep(new AudioBufferSourceNode(context, { buffer: bank.buffer, playbackRate: hertz(key) / (note.pitch ?? 1) }));
    const gain = new GainNode(context, { gain: strength });
    // What is played softly is also darker.
    const tone = new BiquadFilterNode(context, { type: "lowpass", frequency: 1500 + 7500 * strength ** 1.3, Q: 0.3 });
    source.connect(tone).connect(gain).connect(this.layers[layer]);
    source.start(Math.max(at, context.currentTime), note.at + bank.shift, note.long);
  }

  private hit(name: string, at: number, strength: number) {
    const { context, bank } = this;
    const note = bank.notes[name];
    if (!note) return;
    const source = this.keep(new AudioBufferSourceNode(context, { buffer: bank.buffer }));
    source.connect(new GainNode(context, { gain: strength })).connect(this.layers.drums);
    source.start(Math.max(at, context.currentTime), note.at + bank.shift, note.long);
  }

  private held(kind: "strings" | "harmonium", key: number, at: number, long: number) {
    const { context, bank } = this;
    const note = this.nearest(kind, hertz(key));
    const [a, b] = note.repeat ?? [0, note.long];
    const from = note.at + bank.shift;
    const source = this.keep(new AudioBufferSourceNode(context, { buffer: bank.buffer, loop: true, loopStart: from + a, loopEnd: from + b, playbackRate: hertz(key) / (note.pitch ?? 1) }));
    const gain = new GainNode(context, { gain: 0 });
    const start = Math.max(at - 0.25, context.currentTime);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.5, start + 0.9);
    gain.gain.setValueAtTime(0.5, start + long - 0.1);
    gain.gain.linearRampToValueAtTime(0, start + long + 0.9);
    source.connect(new BiquadFilterNode(context, { type: "lowpass", frequency: kind === "strings" ? 1500 : 2400, Q: 0.2 })).connect(gain).connect(this.layers.hold);
    source.start(start, from + 0.1);
    source.stop(start + long + 1);
  }

  /** The long strings under everything: the fifth, the first note twice, and the first note an octave below. `up` is how far the first note lies above D. */
  private drone(at: number, long: number, bar: number, up: number) {
    const { context, bank } = this;
    if (bar % 2) return;
    [["tanpura0", 1], ["tanpura1", 1], ["tanpura1", 1.0012], ["tanpura1", 0.5]].forEach(([name, rate], i) => {
      const note = bank.notes[name as string];
      const source = this.keep(new AudioBufferSourceNode(context, { buffer: bank.buffer, playbackRate: (rate as number) * 2 ** (up / 12) }));
      source.connect(new GainNode(context, { gain: i === 3 ? 0.8 : 0.55 })).connect(this.layers.drone);
      source.start(Math.max(at + i * long * 0.43, context.currentTime), note.at + bank.shift, note.long);
    });
  }

  /** The tune of these two bars: on the flute, which slides from note to note, or on an instrument whose notes die away. */
  private sing({ band, beats: bar }: Piece, when: (beat: number) => number, beat: number, half: number) {
    if (!this.phrase) return;
    const { notes, answer } = this.phrase;
    const { kind, up = 0, loud = 0.75, rolls } = answer ? band.answer : band.lead;
    let b = -bar * half;
    let line: { key: number; at: number; long: number }[] = [];
    const say = () => {
      if (line.length) this.blow(line);
      line = [];
    };
    for (const { key, beats } of notes) {
      if (b >= 0 && b < bar) {
        if (key === null) say();
        else if (kind === "flute") line.push({ key: key + up, at: when(b), long: beats * beat });
        else {
          this.pluck("lead", kind, key + up, when(b), loud);
          // A long note on the dulcimer is many quick strokes.
          if (rolls && beats * beat > 1.3) for (let i = 1; i < 9; i++) this.pluck("lead", kind, key + up, when(b) + i * 0.085, 0.14 + 0.03 * i);
        }
      }
      b += beats;
    }
    say();
  }

  private blow(line: { key: number; at: number; long: number }[]) {
    const { context, bank } = this;
    const keys = line.map(({ key }) => key).sort((x, y) => x - y);
    const note = this.nearest("flute", hertz(keys[keys.length >> 1]));
    const [a, b] = note.repeat ?? [0, note.long];
    const from = note.at + bank.shift;
    const rate = (key: number) => hertz(key) / (note.pitch ?? 1);
    const first = line[0];
    const last = line[line.length - 1];
    const start = Math.max(first.at, context.currentTime);
    const end = Math.max(last.at + last.long * 0.94, start + 0.2);
    const source = this.keep(new AudioBufferSourceNode(context, { buffer: bank.buffer, loop: true, loopStart: from + a, loopEnd: from + b }));
    const gain = new GainNode(context, { gain: 0 });
    const { playbackRate } = source;
    // It comes to its first note from a little below, and slides into the others.
    playbackRate.setValueAtTime(rate(first.key - 1.2), start);
    playbackRate.setTargetAtTime(rate(first.key), start, 0.035);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.8, start + 0.09);
    line.forEach(({ key, at, long }, i) => {
      if (i) {
        const slide = long > LONG ? 0.045 : 0.022;
        playbackRate.setTargetAtTime(rate(key), at - 0.02, slide);
        gain.gain.setTargetAtTime(0.55, at - 0.05, 0.02);
        gain.gain.setTargetAtTime(0.82, at + 0.02, 0.05);
      }
    });
    gain.gain.setTargetAtTime(0, end - 0.06, 0.07);
    // Long notes begin to tremble.
    const tremble = this.keep(new OscillatorNode(context, { frequency: 4.9 }));
    const depth = new GainNode(context, { gain: 0 });
    for (const { at, long } of line) {
      depth.gain.setTargetAtTime(0, Math.max(at, start), 0.03);
      if (long > LONG) depth.gain.setTargetAtTime(16, Math.max(at, start) + 0.42, 0.25);
    }
    tremble.connect(depth).connect(source.detune);
    const breath = this.keep(new AudioBufferSourceNode(context, { buffer: this.breath, loop: true }));
    const air = new BiquadFilterNode(context, { type: "bandpass", frequency: 2900, Q: 0.7 });
    breath.connect(air).connect(new GainNode(context, { gain: 0.045 })).connect(gain);
    source.connect(new BiquadFilterNode(context, { type: "lowpass", frequency: 4600, Q: 0.2 })).connect(gain).connect(this.layers.lead);
    source.start(start, from);
    source.stop(end + 0.5);
    tremble.start(start);
    tremble.stop(end + 0.5);
    breath.start(start);
    breath.stop(end + 0.5);
  }
}

