import { Quaternion, Vector3 } from "three";
import { Bones, type BoneNote } from "./bones";
import { SIDES, type Side } from "./figure";
import { catchUp, clamp, drift, ease, mix, random, smooth, Spring, wrap } from "./numbers";
import type { Spot } from "./path";

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);

/** Out from the middle, height, how far ahead, how far the toes point up, how far the joint points outwards, and how far the toes point outwards. */
type Paw = [out: number, high: number, ahead: number, up: number, splay: number, toes: number];

/**
 * A way to stand, sit or lie. Lengths are in metres and angles in radians, seen from the place under the middle of her body, and
 * "ahead" is where she faces.
 */
interface Pose {
  /** Her hips: how high, how far ahead, how far to her left, how far her front is higher than her back, and how far she lies on her right side. */
  hips: [high: number, ahead: number, left: number, up: number, roll: number];
  /** How far each joint of her spine bends upwards and all of them to her left, and how much of the roll is gone at her chest. */
  spine: [loin: number, back: number, chest: number, left: number, level: number];
  /** How far her neck is raised, and where her head points while there is nothing to look at: left, up, and tilted. The last one says how freely it moves. */
  head: [neck: number, left: number, up: number, tilt: number, free: number];
  foreL: Paw;
  foreR: Paw;
  hindL: Paw;
  hindR: Paw;
  /** Her tail: to her left, up, and how far each joint bends to her left and up. */
  tail: [left: number, up: number, coil: number, curl: number];
  /** How far her ears lie back, and how far her eyes are shut. */
  face: [ears: number, lids: number];
}

const STAND: Pose = {
  hips: [0.205, -0.15, 0, 0, 0],
  spine: [0, 0, 0, 0, 0],
  head: [0.1, 0, 0, 0, 1],
  foreL: [0.043, 0.012, 0.11, 0, 0, 0],
  foreR: [0.043, 0.012, 0.11, 0, 0, 0],
  hindL: [0.05, 0.014, -0.128, 0, 0, 0],
  hindR: [0.05, 0.014, -0.128, 0, 0, 0],
  tail: [0, 0.1, 0, 0.09],
  face: [0, 0],
};

const POSES = {
  stand: STAND,
  sit: {
    ...STAND,
    hips: [0.068, -0.125, 0, 0.7, 0],
    spine: [0, -0.08, -0.12, 0, 0],
    head: [0.05, 0, 0, 0, 1],
    foreL: [0.036, 0.012, 0.1, 0, 0, 0],
    foreR: [0.036, 0.012, 0.1, 0, 0, 0],
    hindL: [0.066, 0.014, -0.03, 0.72, 0.45, 0.2],
    hindR: [0.066, 0.014, -0.03, 0.72, 0.45, 0.2],
    tail: [0.9, 0, 0.42, 0],
  },
  lie: {
    ...STAND,
    hips: [0.088, -0.15, 0, 0.02, 0],
    spine: [0.05, 0.1, 0.14, 0, 0],
    head: [0.1, 0, 0, 0, 1],
    foreL: [0.047, 0.017, 0.235, 0.5, 0.5, 0],
    foreR: [0.047, 0.017, 0.235, 0.5, 0.5, 0],
    hindL: [0.068, 0.014, -0.045, 0.72, 0.32, 0.12],
    hindR: [0.068, 0.014, -0.045, 0.72, 0.32, 0.12],
    tail: [0.5, 0, 0.25, 0],
  },
  /** The way she lies in the photo: her front paws stretched out ahead, and her hind legs out to one side. */
  hers: {
    ...STAND,
    hips: [0.076, -0.15, 0, 0.02, 0.95],
    spine: [0.05, 0.1, 0.16, -0.06, 1],
    head: [0.12, 0, 0, 0, 1],
    foreL: [0.05, 0.017, 0.262, 0.5, 0.4, 0.05],
    foreR: [0.036, 0.017, 0.25, 0.5, 0.4, -0.05],
    hindL: [0.19, 0.022, -0.14, 0.5, 0.2, 1.2],
    hindR: [-0.13, 0.014, -0.06, 0.6, 0, -1.1],
    tail: [0.7, 0, 0.12, 0],
  },
  loaf: {
    ...STAND,
    hips: [0.086, -0.15, 0, 0, 0],
    spine: [0.04, 0.05, 0.02, 0, 0],
    head: [0, 0, -0.05, 0, 0.8],
    foreL: [0.03, 0.02, 0.112, -2.3, 0.5, -0.3],
    foreR: [0.03, 0.02, 0.112, -2.3, 0.5, -0.3],
    hindL: [0.066, 0.014, -0.05, 0.72, 0.3, 0],
    hindR: [0.066, 0.014, -0.05, 0.72, 0.3, 0],
    tail: [1.2, 0, 0.36, 0],
    face: [0.1, 0.4],
  },
  sleep: {
    ...STAND,
    hips: [0.07, -0.1, 0.02, -0.1, 1.2],
    spine: [-0.72, -0.78, -0.72, 0, 0],
    head: [-0.85, 2.75, -0.25, 0.35, 0],
    foreL: [0.2, 0.02, 0.0, 0, 0, 1.7],
    foreR: [-0.17, 0.014, 0.01, 0, 0, -1.7],
    hindL: [0.17, 0.02, -0.06, 0.3, 0, 1.2],
    hindR: [-0.12, 0.014, -0.06, 0.3, 0, -1.2],
    tail: [1.7, 0, 0.24, 0],
    face: [0.15, 1],
  },
  /** Low, before she jumps. */
  crouch: {
    ...STAND,
    hips: [0.145, -0.135, 0, -0.1, 0],
    spine: [0, -0.03, 0.05, 0, 0],
    head: [-0.1, 0, 0, 0, 1],
    foreL: [0.045, 0.012, 0.125, 0.15, 0.3, 0],
    foreR: [0.045, 0.012, 0.125, 0.15, 0.3, 0],
    hindL: [0.055, 0.014, -0.1, 0.4, 0.3, 0],
    hindR: [0.055, 0.014, -0.1, 0.4, 0.3, 0],
    tail: [0, -0.15, 0, 0.05],
  },
  /** Reaches over something low with her head, and down on its other side. */
  sniff: {
    ...STAND,
    hips: [0.2, -0.15, 0, -0.38, 0],
    spine: [0.02, 0.1, 0.12, 0, 0],
    head: [-0.85, 0, -0.32, 0, 0.35],
    foreL: [0.048, 0.012, 0.125, 0.1, 0.3, 0],
    foreR: [0.048, 0.012, 0.125, 0.1, 0.3, 0],
    tail: [0, 0.75, 0, 0.12],
  },
  /** Eats from something on the floor: low in front, with her head down to it. */
  eat: {
    ...STAND,
    hips: [0.196, -0.15, 0, -0.4, 0],
    spine: [0.04, 0.12, 0.16, 0, 0],
    head: [-0.95, 0, -0.62, 0, 0],
    foreL: [0.056, 0.012, 0.115, 0.05, 0.5, 0],
    foreR: [0.056, 0.012, 0.115, 0.05, 0.5, 0],
    tail: [0.1, -0.35, 0.05, 0.2],
    face: [0.12, 0.35],
  },
  /** Looks over the edge of it, with both front paws up there. */
  peek: {
    ...STAND,
    hips: [0.086, -0.15, 0, 0.16, 0],
    spine: [0.04, 0.08, 0.06, 0, 0],
    head: [0.02, 0, 0, 0, 1],
    foreL: [0.058, 0.142, 0.162, -0.75, 0.6, 0],
    foreR: [0.058, 0.142, 0.162, -0.75, 0.6, 0],
    hindL: [0.066, 0.014, -0.045, 0.72, 0.3, 0],
    hindR: [0.066, 0.014, -0.045, 0.72, 0.3, 0],
    tail: [0, 0.9, 0, 0.12],
  },
  /** The first half of a stretch: her chest on the floor and her back up. */
  bow: {
    ...STAND,
    hips: [0.21, -0.12, 0, -0.55, 0],
    spine: [0.05, 0.22, 0.3, 0, 0],
    head: [0.3, 0, 0.35, 0, 0.3],
    foreL: [0.052, 0.015, 0.255, 0.45, 0.1, 0.1],
    foreR: [0.052, 0.015, 0.255, 0.45, 0.1, 0.1],
    hindL: [0.052, 0.014, -0.11, -0.1, 0, 0],
    hindR: [0.052, 0.014, -0.11, -0.1, 0, 0],
    tail: [0, 1.1, 0, -0.12],
    face: [0.5, 0.85],
  },
  /** The second half: forwards, with her hind legs behind her. */
  long: {
    ...STAND,
    hips: [0.165, -0.095, 0, 0.3, 0],
    spine: [-0.12, -0.14, 0.02, 0, 0],
    head: [0.25, 0, 0.2, 0, 0.4],
    foreL: [0.043, 0.012, 0.125, 0, 0, 0],
    foreR: [0.043, 0.012, 0.125, 0, 0, 0],
    hindL: [0.05, 0.016, -0.235, -0.6, 0, 0],
    hindR: [0.05, 0.016, -0.235, -0.6, 0, 0],
    tail: [0, 0.1, 0, 0.05],
    face: [0.2, 0.6],
  },
} satisfies Record<string, Pose>;

export type PoseName = keyof typeof POSES;

const flat = (pose: Pose) => Float64Array.from([...pose.hips, ...pose.spine, ...pose.head, ...pose.foreL, ...pose.foreR, ...pose.hindL, ...pose.hindR, ...pose.tail, ...pose.face]);
const FLAT = Object.fromEntries(Object.entries(POSES).map(([name, pose]) => [name, flat(pose)])) as Record<PoseName, Float64Array>;
/** Where each part starts in the row of numbers. */
const HIPS = 0;
const SPINE = 5;
const HEAD = 10;
const PAWS = 15;
const TAIL = 39;
const FACE = 43;
const COUNT = 45;
/** Her paws in the order of the row: left front, right front, left hind, right hind. */
const LEGS = ["foreL", "foreR", "hindL", "hindR"] as const;

/** Where a paw stands on the ground, and where it points. */
interface Plant {
  x: number;
  z: number;
  yaw: number;
}

/** A place along the way that she walks. `far` counts metres, and turning on the spot counts as well. */
interface Step extends Plant {
  far: number;
}

interface Gait {
  trail: Step[];
  long: number;
  /** Where in her round of steps the walk began, so that a new walk goes on from the one before. */
  first: number;
  stride: number;
  /** The share of each step that a paw is on the ground, and when each paw is lifted. */
  duty: number;
  lifted: readonly number[];
  speed: number;
  /** How many strides she has gone. */
  u: number;
  rate: number;
  trot: boolean;
  swing: ({ from: Plant; to: Plant; start: number } | null)[];
  done: () => void;
}

interface Leap {
  from: { x: number; y: number; z: number };
  to: { x: number; y: number; z: number };
  facing: number;
  t: number;
  /** How long she gathers herself, pushes off, flies, and lands. */
  gather: number;
  push: number;
  air: number;
  up: number;
  /** Who else waits for her to land. */
  after: (() => void)[];
  done: () => void;
}

interface Reach {
  goal: () => Vector3;
  weight: Spring;
}

/** The bones of a cat, with legs that go where they have to, and a chest that breathes. */
class CatBones extends Bones {
  /** How much wider her chest is than at rest. */
  breath = 0;
  private readonly goal = new Vector3();
  private readonly way = new Vector3();
  private readonly rest = new Vector3();
  private readonly foreEnd: Vector3;
  private readonly ballFrom: Vector3;

  constructor(bones: BoneNote[]) {
    super(bones);
    this.foreEnd = this.end[this.at.pawL].clone().sub(this.start[this.at.pawL]);
    this.ballFrom = this.start[this.at.toeL].clone().sub(this.start[this.at.footL]);
  }

  /** A front leg: the tip of its paw is at `tip`, and the paw is turned by `turn`. */
  fore(side: Side, tip: Vector3, turn: Quaternion, elbow: Vector3) {
    const { at, turn: turns, start } = this;
    const [upper, lower, paw] = [at[`arm${side}`], at[`fore${side}`], at[`paw${side}`]];
    this.follow(`arm${side}`);
    const wrist = this.goal.copy(this.foreEnd);
    if (side === "R") wrist.x = -wrist.x;
    wrist.applyQuaternion(turn).negate().add(tip);
    this.bendTo(upper, lower, start[paw], wrist, this.way.copy(elbow), this.rest.set(0, 0, -1));
    this.hang2(paw, lower);
    turns[paw].copy(turn);
  }

  /** A hind leg: the ball of its foot is at `ball`. */
  hind(side: Side, ball: Vector3, turn: Quaternion, toe: Quaternion, knee: Vector3) {
    const { at, turn: turns, start } = this;
    const [upper, lower, foot, toes] = [at[`thigh${side}`], at[`shin${side}`], at[`foot${side}`], at[`toe${side}`]];
    this.follow(`thigh${side}`);
    const hock = this.goal.copy(this.ballFrom);
    if (side === "R") hock.x = -hock.x;
    hock.applyQuaternion(turn).negate().add(ball);
    this.bendTo(upper, lower, start[foot], hock, this.way.copy(knee), this.rest.set(side === "L" ? 0.12 : -0.12, 0, 1));
    this.hang2(foot, lower);
    turns[foot].copy(turn);
    this.hang2(toes, foot);
    turns[toes].copy(toe);
  }

  override write() {
    super.write();
    const { rows, start } = this;
    for (const [name, share] of [["loin", 0.7], ["back", 1], ["chest", 0.6]] as const) {
      const i = this.at[name] * 12;
      const s = this.breath * share;
      // Wider and a little higher around its own middle, but not longer.
      const { x, y } = start[this.at[name]];
      for (let row = 0; row < 3; row++) {
        const [a, b] = [rows[i + row * 4], rows[i + row * 4 + 1]];
        rows[i + row * 4 + 3] -= a * s * x + b * s * 0.6 * (y - 0.03);
        rows[i + row * 4] = a * (1 + s);
        rows[i + row * 4 + 1] = b * (1 + s * 0.6);
      }
    }
  }
}

const q0 = new Quaternion();
const q1 = new Quaternion();
const q2 = new Quaternion();
const v0 = new Vector3();
const v1 = new Vector3();
const v2 = new Vector3();
const way = new Vector3();

/** A turn: first around the upright axis, then nose up, then onto her right side. */
const turned = (left: number, up: number, roll: number, out: Quaternion) => {
  out.setFromAxisAngle(Y, left);
  if (up) out.multiply(q2.setFromAxisAngle(X, -up));
  if (roll) out.multiply(q2.setFromAxisAngle(Z, roll));
  return out;
};

/** How long turning on the spot by one radian counts, in metres. */
const TURN = 0.11;

/** The line that she walks along: around the corners in a curve, and turned step by step to where it goes. */
const trailOf = (from: Plant, places: Spot[], facing?: number): Step[] => {
  let line: Spot[] = [from, ...places];
  line = line.filter((spot, i) => !i || Math.hypot(spot.x - line[i - 1].x, spot.z - line[i - 1].z) > 0.02);
  for (let round = 0; round < 3; round++) {
    if (line.length < 3) break;
    const next = [line[0]];
    for (let i = 0; i < line.length - 1; i++) {
      const [a, b] = [line[i], line[i + 1]];
      const cut = Math.min(0.25, 0.16 / Math.max(Math.hypot(b.x - a.x, b.z - a.z), 1e-6));
      if (i) next.push({ x: mix(a.x, b.x, cut), z: mix(a.z, b.z, cut) });
      if (i < line.length - 2) next.push({ x: mix(a.x, b.x, 1 - cut), z: mix(a.z, b.z, 1 - cut) });
    }
    next.push(line[line.length - 1]);
    line = next;
  }
  const spots: Spot[] = [line[0]];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.02));
    for (let k = 1; k <= steps; k++) spots.push({ x: mix(a.x, b.x, k / steps), z: mix(a.z, b.z, k / steps) });
  }
  const out: Step[] = [{ x: from.x, z: from.z, yaw: from.yaw, far: 0 }];
  const spin = (to: number, near: number) => {
    for (;;) {
      const last = out[out.length - 1];
      const by = wrap(to - last.yaw);
      if (Math.abs(by) <= near + 1e-6) return;
      const step = clamp(Math.abs(by) - near, 0, 0.12) * Math.sign(by);
      out.push({ ...last, yaw: last.yaw + step, far: last.far + Math.abs(step) * TURN });
    }
  };
  if (spots.length > 1) {
    const ahead = spots[Math.min(4, spots.length - 1)];
    spin(Math.atan2(ahead.x - from.x, ahead.z - from.z), 0.5);
    for (let i = 1; i < spots.length; i++) {
      const last = out[out.length - 1];
      const [a, b] = [spots[Math.max(0, i - 2)], spots[Math.min(spots.length - 1, i + 2)]];
      const step = Math.hypot(spots[i].x - last.x, spots[i].z - last.z);
      const by = wrap(Math.atan2(b.x - a.x, b.z - a.z) - last.yaw);
      const yaw = last.yaw + clamp(by, -step * 7.5, step * 7.5);
      out.push({ ...spots[i], yaw, far: last.far + Math.hypot(step, Math.abs(yaw - last.yaw) * TURN * 0.6) });
    }
  }
  if (facing !== undefined) spin(facing, 0);
  return out;
};

/** The place at a distance along the way. */
const along = (trail: Step[], far: number, out: Plant) => {
  let low = 0;
  let high = trail.length - 1;
  if (far <= 0 || high < 1) return Object.assign(out, { x: trail[0].x, z: trail[0].z, yaw: trail[0].yaw });
  if (far >= trail[high].far) return Object.assign(out, { x: trail[high].x, z: trail[high].z, yaw: trail[high].yaw });
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (trail[middle].far <= far) low = middle;
    else high = middle;
  }
  const [a, b] = [trail[low], trail[high]];
  const t = (far - a.far) / Math.max(b.far - a.far, 1e-9);
  out.x = mix(a.x, b.x, t);
  out.z = mix(a.z, b.z, t);
  out.yaw = mix(a.yaw, b.yaw, t);
  return out;
};

const nowhere = (): Plant => ({ x: 0, z: 0, yaw: 0 });

/** The line over her head and along her back, on the fur: which bone carries each point, how high it is, and how far ahead. */
const LINE: [bone: string, y: number, z: number][] = [
  ["head", 0.358, 0.196],
  ["head", 0.352, 0.15],
  ["neck", 0.312, 0.108],
  ["chest", 0.278, 0.055],
  ["back", 0.27, -0.01],
  ["loin", 0.27, -0.07],
];
const [l0, l1, l2, l3] = Array.from({ length: 4 }, () => new Vector3());

/**
 * Muezza. She walks, trots, jumps, sits, lies, sleeps, stretches, washes and looks around. The rest of the page tells her what to
 * do, and she works out how.
 */
export class Cat {
  readonly bones: CatBones;
  x = 0;
  z = 0;
  /** The way she faces: 0 is towards +z. */
  facing = 0;
  /** The height of what she stands or lies on. */
  ground = 0;
  time = 0;
  /** Where the ends of her fur are pulled to. */
  readonly drag = new Vector3();
  /** How far each eye is shut, how much they smile, how wide the pupils are, and where they look. */
  readonly eyes = { left: 0, right: 0, smile: 0, pupil: 0.8, x: 0, y: 0 };
  /** How dark it is around her, from 0 in the sun to 1 at night. */
  dark = 0.6;
  /** How content she is: her tail goes up when she walks, and she blinks slowly. */
  glad = 0.7;
  /** Whether she purrs. */
  purring = false;
  /** How much of a hurry she is in: 1 is as always, and more when there is food or a ball. */
  eager = 1;
  /** How free her way is: she lets people go first and waits at 0, and hurries when somebody is behind her. */
  free = 1;
  /** How far she bows her head, to wash herself or to sniff at something. */
  nod = 0;
  /** How far her mouth is open, from 0 to 1. The jaw follows. */
  readonly mouth = new Spring(0, 0.18);
  readonly tongue = new Spring(0, 0.12);
  /** How much she enjoys being stroked, from 0 to 1. She shuts her eyes and pushes her head up. */
  readonly pleased = new Spring(0, 0.8);
  /** Tilts her head. */
  readonly tilted = new Spring(0, 0.45);

  /** The pose of now, the one she comes from, and the one she goes to. */
  private readonly now = FLAT.stand.slice();
  private readonly from = FLAT.stand.slice();
  private aim: PoseName = "stand";
  private moving: { t: number; time: number; down: boolean; done: () => void } | null = null;
  private readonly paws: Plant[] = LEGS.map(nowhere);
  private gait: Gait | null = null;
  private leap: Leap | null = null;
  private gaze: (() => Vector3 | null) | null = null;
  private readonly wander = new Vector3();
  private wanderAt = 0;
  private readonly head = { left: new Spring(0, 0.32), up: new Spring(0, 0.3) };
  private readonly reaches: Record<Side, Reach> = { L: { goal: () => v0, weight: new Spring(0, 0.16) }, R: { goal: () => v0, weight: new Spring(0, 0.16) } };
  private readonly ears = { L: new Spring(0, 0.12), R: new Spring(0, 0.12) };
  private flickAt = 2;
  private blinkAt = 1.5;
  private blink = 0;
  private slow = 0;
  private readonly lid = new Spring(0, 0.25);
  private readonly pupil = new Spring(0.7, 0.8);
  private readonly pull = new Vector3();
  private readonly last = new Vector3();
  private readonly tailUp = new Spring(0, 0.7);
  private readonly next = random(23);
  /** Counts what she has been told, so that an order that waits is forgotten when a newer one comes. */
  private order = 0;
  private readonly shut: number;
  private readonly slope: number;
  /** Called when she lands after a jump. */
  onLand: ((hard: number) => void) | null = null;

  constructor(bones: BoneNote[], gape = 0) {
    this.bones = new CatBones(bones);
    this.shut = gape + 0.055;
    const { start, at } = this.bones;
    const tail = v0.copy(start[at.tail2]).sub(start[at.tail1]);
    this.slope = Math.atan2(tail.y, -tail.z);
    this.put({ x: 0, z: 0, facing: 0 });
  }

  // ------------------------------------------------------------ what she can be told

  /** Puts her somewhere at once. */
  put({ x, z, ground = 0, facing }: Spot & { ground?: number; facing: number }, pose: PoseName = "stand") {
    this.order++;
    const { gait, leap, moving } = this;
    this.gait = this.leap = this.moving = null;
    Object.assign(this, { x, z, ground, facing, aim: pose });
    this.now.set(FLAT[pose]);
    this.plantAll();
    this.pull.set(0, 0, 0);
    this.drag.set(0, 0, 0);
    this.lid.set(FLAT[pose][FACE + 1]);
    this.head.left.set(FLAT[pose][HEAD + 1]);
    this.head.up.set(FLAT[pose][HEAD + 2]);
    this.tailUp.set(pose === "stand" ? this.glad * 0.9 : 0);
    this.step(0);
    for (const one of [gait, leap, moving]) one?.done();
  }

  /** Goes along with what she lies on, when that moves. */
  carry({ x, z, ground, facing }: Spot & { ground: number; facing: number }) {
    if (this.gait || this.leap) return;
    Object.assign(this, { x, z, ground, facing });
    if (!this.moving) this.plantAll();
  }

  get pose(): PoseName {
    return this.aim;
  }

  get busy() {
    return Boolean(this.gait ?? this.leap ?? this.moving);
  }

  get walking() {
    return Boolean(this.gait);
  }

  get flying() {
    return Boolean(this.leap);
  }

  /** Finishes a jump and comes to a stop, and stands up if she has to. Returns false when she has been told something else meanwhile. */
  private async ready(own: number, pose?: PoseName) {
    if (this.leap) await new Promise<void>((done) => this.leap?.after.push(done));
    if (own !== this.order) return false;
    if (this.gait && pose !== undefined) {
      const { x, z, facing } = this;
      await this.walk([{ x: x + Math.sin(facing) * 0.1, z: z + Math.cos(facing) * 0.1 }], undefined, "walk");
    }
    if (own !== this.order) return false;
    if (pose === "stand" && (this.aim !== "stand" || this.moving)) await this.change("stand");
    return own === this.order;
  }

  /** Sits, lies down, gets up, and so on. */
  async be(pose: PoseName, time?: number) {
    const own = ++this.order;
    if (await this.ready(own, "lie")) await this.change(pose, time);
  }

  private change(pose: PoseName, time?: number): Promise<void> {
    this.moving?.done();
    this.moving = null;
    if (pose === this.aim && this.now.every((value, i) => Math.abs(value - FLAT[pose][i]) < 1e-4)) return Promise.resolve();
    const tall = (row: Float64Array) => row[HIPS] + row[HIPS + 3] * 0.2;
    const [high, was] = [tall(FLAT[pose]), tall(this.now)];
    this.from.set(this.now);
    this.aim = pose;
    return new Promise((done) => {
      this.moving = { t: 0, time: time ?? 0.55 + Math.abs(high - was) * 4, down: high < was, done };
    });
  }

  /** Walks along places on the floor, and ends facing `facing`. */
  async go(places: Spot[], facing?: number, pace: "walk" | "trot" = "walk") {
    const own = ++this.order;
    // From one walk into the next she does not stop.
    if (await this.ready(own, this.gait ? undefined : "stand")) await this.walk(places, facing, pace);
  }

  private walk(places: Spot[], facing: number | undefined, pace: "walk" | "trot"): Promise<void> {
    const was = this.gait;
    const trail = trailOf({ x: this.x, z: this.z, yaw: this.facing }, places, facing);
    const long = trail[trail.length - 1].far;
    if (long < 0.012 && !was) return Promise.resolve();
    const trot = pace === "trot" && long > 0.6;
    const first = was ? was.u % 1 : 0;
    this.gait = null;
    was?.done();
    return new Promise((done) => {
      const speed = trot ? 1.05 : 0.44;
      const stride = trot ? 0.4 : 0.27;
      this.gait = {
        trail,
        long,
        first,
        stride,
        duty: trot ? 0.46 : 0.64,
        // A walk has four beats, and in a trot the paws of one corner and the other go together.
        lifted: trot ? [0.5, 0, 0, 0.5] : [0.25, 0.75, 0, 0.5],
        speed,
        u: first,
        rate: was ? (was.rate * was.stride) / stride : 0,
        trot,
        swing: was ? was.swing.map((swing) => swing && { ...swing, start: swing.start - Math.floor(was.u) }) : [null, null, null, null],
        done,
      };
      if (was) this.gait.swing.forEach((swing, i) => swing && this.landing(this.gait as Gait, i, (swing.start - first + 0.7) * stride, swing.to));
    });
  }

  /** Turns where she stands. */
  turnTo(facing: number) {
    return Math.abs(wrap(facing - this.facing)) < 0.06 && !this.gait ? Promise.resolve() : this.go([], facing);
  }

  /** Jumps to a place that may be higher or lower, ahead of her. `off` is called when nothing can stop her any more. */
  async jump(to: Spot & { ground?: number }, off?: () => void) {
    const own = ++this.order;
    if (!(await this.ready(own, "stand"))) return;
    const goal = { x: to.x, y: to.ground ?? 0, z: to.z };
    const from = { x: this.x, y: this.ground, z: this.z };
    const rise = goal.y - from.y;
    const top = Math.max(from.y, goal.y) + (rise > 0 ? 0.09 : 0.035);
    const up = Math.sqrt(2 * 9.8 * (top - from.y));
    const air = up / 9.8 + Math.sqrt((2 * (top - goal.y)) / 9.8);
    this.pupil.goal = 1;
    off?.();
    await new Promise<void>((done) => {
      this.leap = { from, to: goal, facing: Math.atan2(goal.x - from.x, goal.z - from.z), t: 0, gather: rise > 0 ? 0.62 : 0.4, push: 0.13, air, up, after: [], done };
    });
  }

  /** Looks at something, or around when there is nothing. */
  look(at: Vector3 | (() => Vector3 | null) | null) {
    this.gaze = at instanceof Vector3 ? () => at : at;
  }

  /** Where the middle between her eyes is. */
  eyesAt(out = new Vector3()) {
    const { start, at } = this.bones;
    const { y, z } = start[at.head];
    return this.bones.spot("head", 0, y + 0.036, z + 0.086, out);
  }

  /** Under her chin. */
  chinAt(out = new Vector3()) {
    const { start, at } = this.bones;
    const { y, z } = start[at.head];
    return this.bones.spot("head", 0, y - 0.034, z + 0.094, out);
  }

  /** A place on the line that a hand follows when it strokes her: 0 is between her ears and 1 the middle of her back. Also which way it goes on there, and which way is up. */
  backAt(s: number, point: Vector3, on: Vector3, up: Vector3) {
    const { bones } = this;
    const at = clamp(s) * (LINE.length - 1);
    const i = Math.min(Math.floor(at), LINE.length - 2);
    const spot = (k: number, out: Vector3) => {
      const [bone, y, z] = LINE[clamp(k, 0, LINE.length - 1)];
      return bones.spot(bone, 0, y, z, out);
    };
    const [a, b, c, d] = [spot(i - 1, l0), spot(i, l1), spot(i + 1, l2), spot(i + 2, l3)];
    const t = at - i;
    for (const axis of ["x", "y", "z"] as const) {
      const [p, q, r, u] = [a[axis], b[axis], c[axis], d[axis]];
      point[axis] = 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - u) * t * t + (3 * q - p - 3 * r + u) * t * t * t);
      on[axis] = 0.5 * (r - p + 2 * (2 * p - 5 * q + 4 * r - u) * t + 3 * (3 * q - p - 3 * r + u) * t * t);
    }
    on.normalize();
    up.set(1, 0, 0).applyQuaternion(bones.turn[bones.at[LINE[t < 0.5 ? i : i + 1][0]]]).cross(on).negate().normalize();
  }

  /** Puts a front paw somewhere: the place is asked for all the time, so it can move. */
  reach(side: Side, goal: () => Vector3) {
    this.reaches[side].goal = goal;
    this.reaches[side].weight.goal = 1;
  }

  lower(side: Side) {
    this.reaches[side].weight.goal = 0;
  }

  /** Closes her eyes slowly and opens them again, as cats do to somebody they trust. */
  slowBlink() {
    if (!this.slow) this.slow = 1e-6;
  }

  // ------------------------------------------------------------ one moment

  /** Where a paw stands when she is at rest in a pose. */
  private plantAt(i: number, p: Float64Array, out: Plant) {
    const k = PAWS + i * 6;
    const side = i % 2 ? -1 : 1;
    const [sin, cos] = [Math.sin(this.facing), Math.cos(this.facing)];
    const [left, ahead] = [p[k] * side, p[k + 2]];
    out.x = this.x + cos * left + sin * ahead;
    out.z = this.z - sin * left + cos * ahead;
    out.yaw = this.facing + p[k + 5] * side;
    return out;
  }

  private plantAll() {
    this.paws.forEach((paw, i) => this.plantAt(i, this.now, paw));
  }

  step(dt: number) {
    this.time += dt;
    const { bones, now, time } = this;
    /** What a walk or a jump adds: height and pitch of the body, and for each paw its height and how far its toes point up. */
    const add = { high: 0, up: 0, roll: 0, sway: 0, back: this.facing, front: this.facing, lift: [0, 0, 0, 0], toes: [0, 0, 0, 0], ahead: [0, 0, 0, 0], head: 0 };
    if (this.gait) this.walkOn(this.gait, dt, add);
    else if (this.leap) this.leapOn(this.leap, dt, add);
    else if (this.moving) this.moveOn(this.moving, dt, add);
    else if (this.aim !== "stand") this.plantAll();
    this.feel(dt);

    // ---------------------------------------- the trunk
    const [sin, cos] = [Math.sin(add.back), Math.cos(add.back)];
    const [high, ahead, left, up, roll] = [now[HIPS], now[HIPS + 1], now[HIPS + 2] + add.sway, now[HIPS + 3], now[HIPS + 4]];
    const quiver = this.purring ? 0.0006 * Math.sin(time * 151) : 0;
    v0.set(this.x + cos * left + sin * ahead, this.ground + high + add.high + quiver, this.z - sin * left + cos * ahead);
    turned(add.back, up + add.up, roll + add.roll, q0);
    bones.root(v0, q0);
    const bend = now[SPINE + 3] + wrap(add.front - add.back) / 3;
    const level = -(roll * now[SPINE + 4]) / 3;
    for (const [i, name] of (["loin", "back", "chest"] as const).entries()) bones.bend(name, turned(bend, now[SPINE + i] + (add.head * i) / 6, level, q1));

    this.holdHead(dt, add.front);
    this.standOn(add);
    this.wag(dt, add.back);

    // ---------------------------------------- the breath and the fur
    const asleep = this.aim === "sleep";
    bones.breath = 0.022 * Math.sin(time * (asleep ? 1.9 : 2.8)) + (this.purring ? 0.004 * Math.sin(time * 9) : 0);
    if (dt > 0) {
      // Her fur lags behind, swings past, and comes to rest.
      v1.copy(bones.place[bones.at.back]).sub(this.last).divideScalar(Math.max(dt, 1e-3)).clampLength(0, 4);
      this.last.copy(bones.place[bones.at.back]);
      for (let left_ = dt; left_ > 1e-5; left_ -= 1 / 120) {
        const h = Math.min(left_, 1 / 120);
        for (const axis of ["x", "y", "z"] as const) {
          this.pull[axis] += ((-0.32 * v1[axis] - this.drag[axis]) * 190 - this.pull[axis] * 13) * h;
          this.drag[axis] += this.pull[axis] * h;
        }
      }
    } else this.last.copy(bones.place[bones.at.back]);
    bones.write();
  }

  /** On the way from one pose to another. What moves first and what last depends on whether she gets up or lies down. */
  private moveOn(moving: NonNullable<Cat["moving"]>, dt: number, add: { lift: number[] }) {
    moving.t = Math.min(1, moving.t + dt / moving.time);
    const { now, from } = this;
    const to = FLAT[this.aim];
    for (let i = 0; i < COUNT; i++) {
      const front = (i >= PAWS && i < PAWS + 12) || (i >= SPINE + 1 && i < PAWS);
      const late = front === moving.down ? 0.2 : 0;
      now[i] = mix(from[i], to[i], ease(clamp((moving.t - late) / 0.8)));
    }
    this.paws.forEach((paw, i) => {
      const k = PAWS + i * 6;
      const far = Math.hypot(to[k] - from[k], to[k + 2] - from[k + 2]);
      const late = i < 2 === moving.down ? 0.2 : 0;
      this.plantAt(i, now, paw);
      // The two paws of a pair do not leave the ground at once.
      add.lift[i] = 0.02 * clamp(far / 0.05) * Math.sin(Math.PI * clamp((moving.t - late - (i % 2) * 0.12) / 0.6)) ** 2;
    });
    if (moving.t < 1) return;
    this.moving = null;
    moving.done();
  }

  private readonly here = nowhere();
  private readonly there = nowhere();

  /** Where a paw comes down while she walks, for the place `far` along the way. */
  private landing(g: Gait, i: number, far: number, out: Plant) {
    const last = far >= g.long;
    along(g.trail, far, out);
    const { x, z } = out;
    // Her front follows the way a little ahead of her middle, and her hind legs a little behind it.
    const { yaw } = along(g.trail, last ? g.long : far + (i < 2 ? 0.08 : -0.08), this.there);
    const left = (last ? 1 : 0.66) * STAND[LEGS[i]][0] * (i % 2 ? -1 : 1);
    const ahead = STAND[LEGS[i]][2];
    out.x = x + Math.cos(yaw) * left + Math.sin(yaw) * ahead;
    out.z = z - Math.sin(yaw) * left + Math.cos(yaw) * ahead;
    out.yaw = yaw;
    return out;
  }

  private walkOn(g: Gait, dt: number, add: Parameters<Cat["standOn"]>[0] & { high: number; sway: number; back: number; front: number; roll: number; head: number }) {
    const { stride, long, duty } = g;
    const gone = g.u - g.first;
    const left = long - gone * stride;
    // She starts softly, and slows down before the end.
    const { free } = this;
    const goal = (g.speed / stride) * mix(0.42, 1, clamp(left / (g.trot ? 0.34 : 0.16))) * free;
    g.rate += (goal - g.rate) * catchUp(dt, free < 1 ? 0.12 : g.trot ? 0.5 : 0.4);
    const rate = Math.max(g.rate, 0.55 * Math.min(1, free));
    g.u += rate * dt;
    const far = Math.min(long, (g.u - g.first) * stride);
    const { x, z, yaw } = along(g.trail, far, this.here);
    Object.assign(this, { x, z, facing: yaw });
    add.back = along(g.trail, far - 0.08, this.there).yaw;
    add.front = along(g.trail, far + 0.08, this.there).yaw;
    if (far <= 0.08) add.back = mix(g.trail[0].yaw, add.back, clamp(far / 0.08));

    const swung = 1 - duty;
    let still = true;
    for (let i = 0; i < 4; i++) {
      const paw = this.paws[i];
      const round = Math.floor(g.u - g.lifted[i]);
      const start = round + g.lifted[i];
      const part = (g.u - start) / swung;
      let swing = g.swing[i];
      if (round >= 0 && part < 1 && swing?.start !== start) {
        const to = this.landing(g, i, (start - g.first + swung + duty / 2) * stride, nowhere());
        const by = Math.hypot(to.x - paw.x, to.z - paw.z) + Math.abs(wrap(to.yaw - paw.yaw)) * 0.05;
        swing = g.swing[i] = by > 0.004 ? { from: { ...paw }, to, start } : null;
      }
      if (swing) {
        still = false;
        const s = clamp((g.u - swing.start) / swung);
        const e = mix(s, ease(s), 0.7);
        paw.x = mix(swing.from.x, swing.to.x, e);
        paw.z = mix(swing.from.z, swing.to.z, e);
        paw.yaw = swing.from.yaw + wrap(swing.to.yaw - swing.from.yaw) * e;
        const by = clamp(Math.hypot(swing.to.x - swing.from.x, swing.to.z - swing.from.z) / 0.12, 0.35, 1);
        add.lift[i] = (i < 2 ? 0.03 : 0.022) * by * Math.sin(Math.PI * s ** 0.85) * (g.trot ? 1.35 : 1);
        // The paw hangs while it is carried, and its toes come up before it lands.
        add.toes[i] = by * (i < 2 ? mix(-0.62, 0.22, smooth(0.35, 0.95, s)) * Math.sin(Math.PI * clamp(s * 0.9 + 0.1)) * 1.7 : -0.5 * Math.sin(Math.PI * (1 - (1 - s) ** 1.6)) - 0.3 * (1 - s) ** 2);
        if (s >= 1) g.swing[i] = null;
      } else {
        // On the ground its heel comes up when the body has gone past it.
        const behind = (Math.sin(yaw) * (this.x - paw.x) + Math.cos(yaw) * (this.z - paw.z) + STAND[LEGS[i]][2]) / (duty * stride * 0.5);
        add.toes[i] = i < 2 ? -0.42 * smooth(0.25, 1.05, behind) : 0.18 * smooth(-0.2, -1, behind) - 0.32 * smooth(0.1, 1, behind);
        // Whoever stands badly at the end takes one more step.
        if (far >= long) {
          const to = this.landing(g, i, long, this.there);
          if (Math.hypot(to.x - paw.x, to.z - paw.z) > 0.004) still = false;
        }
      }
    }
    const strong = clamp(g.rate / (g.speed / stride)) * clamp(left / 0.1 + 0.15);
    const beat = g.u * Math.PI * 2;
    if (g.trot) {
      add.high = strong * (-0.014 + 0.011 * Math.sin(beat * 2 + 0.6));
      add.up = strong * 0.02 * Math.sin(beat * 2);
    } else {
      add.high = strong * (-0.012 + 0.0028 * Math.sin(beat * 2 + 0.4));
      add.up = strong * 0.022 * Math.sin(beat * 2 + 1.9);
      add.sway = strong * 0.0045 * Math.sin(beat - 0.6);
      add.roll = strong * 0.05 * Math.sin(beat + 0.5);
      add.back += strong * 0.06 * Math.sin(beat + 1.1);
      add.front -= strong * 0.045 * Math.sin(beat + 1.1);
    }
    add.head = strong * 0.03 * Math.sin(beat * 2 + 2.6);
    if (far < long || !still) return;
    this.gait = null;
    this.now.set(FLAT.stand);
    this.plantAll();
    g.done();
  }

  private leapOn(l: Leap, dt: number, add: { high: number; up: number; back: number; front: number; lift: number[]; toes: number[]; ahead: number[] }) {
    l.t += dt;
    const { now } = this;
    const { gather, push, air } = l;
    const [take, land] = [gather + push, gather + push + air];
    const over = land + 0.42;
    this.facing = l.facing;
    // Down low, and with a little wiggle of the hips before a high jump.
    const low = smooth(0, gather * 0.55, l.t) * (1 - smooth(gather, take, l.t)) + 0.72 * smooth(land - 0.02, land + 0.07, l.t) * (1 - smooth(land + 0.08, over, l.t));
    for (let i = 0; i < COUNT; i++) now[i] = mix(FLAT.stand[i], FLAT.crouch[i], low);
    const wiggle = l.to.y > l.from.y ? smooth(gather * 0.35, gather * 0.5, l.t) * (1 - smooth(gather * 0.85, gather, l.t)) : 0;
    now[HIPS + 2] += 0.007 * wiggle * Math.sin(l.t * 38);
    const fly = clamp((l.t - take) / air);
    const seconds = clamp(l.t - take, 0, air);
    const off = smooth(gather * 0.9, take, l.t);
    // The push already carries her body forwards and up, and the flight goes on from there.
    const lead = 0.07;
    const long = Math.hypot(l.to.x - l.from.x, l.to.z - l.from.z);
    const [sin, cos] = [Math.sin(l.facing), Math.cos(l.facing)];
    const gone = lead * off * (1 - fly) + (l.t > take ? fly * long : 0);
    this.x = l.from.x + sin * gone;
    this.z = l.from.z + cos * gone;
    const y = l.from.y + l.up * seconds - 4.9 * seconds * seconds;
    const flying = l.t > gather && l.t < land;
    if (l.t >= land) this.ground = l.to.y;
    else if (flying) this.ground = l.t < take ? l.from.y : Math.min(Math.max(y, l.from.y, 0), Math.max(l.from.y, l.to.y));
    else this.ground = l.from.y;
    add.high = (l.t < take ? 0.035 * off : l.t < land ? y - this.ground + 0.035 * (1 - fly) : 0) + 0;
    const steep = Math.atan2(l.up - 9.8 * seconds, long / air);
    add.up = l.t < land ? steep * 0.62 * off * (1 - smooth(0.55, 1, fly) * 0.75) : 0;
    // Front paws first, on the way up as on the way down. The hind legs stretch, trail behind, and come under her at the end.
    const spot = (i: number, end: boolean, out: Plant) => {
      const at = end ? l.to : l.from;
      const k = LEGS[i];
      const left = STAND[k][0] * (i % 2 ? -1 : 1);
      const ahead = STAND[k][2];
      out.x = at.x + cos * left + sin * ahead;
      out.z = at.z - sin * left + cos * ahead;
      out.yaw = l.facing;
      return out;
    };
    for (let i = 0; i < 4; i++) {
      const front = i < 2;
      const paw = this.paws[i];
      const lifted = front ? gather + push * 0.35 : take;
      const down = front ? land - 0.015 : land + 0.05;
      if (l.t <= lifted) {
        spot(i, false, paw);
        add.toes[i] = front ? 0 : -0.75 * smooth(gather, take, l.t);
        continue;
      }
      if (l.t >= down) {
        spot(i, true, paw);
        add.lift[i] = 0;
        continue;
      }
      const s = (l.t - lifted) / (down - lifted);
      const a = spot(i, false, this.here);
      const b = spot(i, true, this.there);
      // While she flies, her paws keep their place under her, and only then go for the ground.
      const free = Math.sin(Math.PI * clamp(s)) ** 0.7;
      const e = ease(s);
      const under = { x: this.x + cos * (0.04 * (i % 2 ? -1 : 1)) + sin * (front ? 0.13 : mix(-0.23, -0.1, s)), z: this.z - sin * (0.04 * (i % 2 ? -1 : 1)) + cos * (front ? 0.13 : mix(-0.23, -0.1, s)) };
      paw.x = mix(mix(a.x, b.x, e), under.x, free);
      paw.z = mix(mix(a.z, b.z, e), under.z, free);
      paw.yaw = l.facing;
      const height = mix(mix(l.from.y, l.to.y, e), this.ground + add.high + (front ? mix(0.05, 0.02, s) : mix(-0.02, 0.05, s)), free);
      add.lift[i] = height - this.ground;
      add.toes[i] = front ? mix(-0.8, 0.35, smooth(0.3, 0.9, s)) * free : -1.0 * free * (1 - s);
    }
    add.back = add.front = l.facing;
    if (l.t >= land && l.t - dt < land) this.onLand?.(clamp((l.from.y - l.to.y) / 0.5 + 0.5, 0.3, 1));
    if (l.t < over) return;
    this.leap = null;
    Object.assign(this, { x: l.to.x, z: l.to.z, ground: l.to.y });
    this.now.set(FLAT.stand);
    this.plantAll();
    this.pupil.goal = 0.7;
    l.done();
    for (const done of l.after) done();
  }

  /** Puts the four paws where they stand, and bends the legs to them. */
  private standOn(add: { lift: number[]; toes: number[]; up: number }) {
    const { bones, now, paws } = this;
    for (let i = 0; i < 4; i++) {
      const front = i < 2;
      const side = SIDES[i % 2];
      const out = i % 2 ? -1 : 1;
      const paw = paws[i];
      const k = PAWS + i * 6;
      const [high, up, splay] = [now[k + 1], now[k + 3], now[k + 4]];
      v1.set(paw.x, this.ground + high + add.lift[i], paw.z);
      turned(paw.yaw, up + add.toes[i], 0, q0);
      // The ways that the elbow and the knee point, as the body lies.
      const trunk = bones.turn[bones.at[front ? "chest" : "hips"]];
      if (front) {
        // The shoulder blade goes with the paw.
        const shoulder = v2.set(paw.x, this.ground + high, paw.z).sub(bones.place[bones.at.chest]).applyQuaternion(q1.copy(trunk).invert());
        bones.bend(`blade${side}`, q1.setFromAxisAngle(X, -clamp((shoulder.z - 0.066) * 3.2, -0.34, 0.34)));
        const { goal, weight } = this.reaches[side];
        if (weight.value > 0.001) {
          v1.lerp(goal(), weight.value);
          q0.slerp(turned(this.facing + this.head.left.value * 0.5, 0.35, 0, q1), weight.value);
        }
        way.set(out * (0.1 + splay), -0.12 * splay, -1).applyQuaternion(trunk);
        bones.fore(side, v1, q0, way);
      } else {
        way.set(out * (0.1 + splay), 0.75 * splay, 1).applyQuaternion(trunk);
        bones.hind(side, v1, q0, turned(paw.yaw, Math.max(0, up + add.toes[i] - 0.72) + Math.min(0, up + add.toes[i]) * 0.35, 0, q1), way);
      }
    }
  }

  /** Her head turns to what she looks at, and her eyes are there first. */
  private holdHead(dt: number, front: number) {
    const { bones, now, head, eyes } = this;
    const free = now[HEAD + 4];
    let target = this.gaze?.() ?? null;
    if (!target && free > 0.3) {
      if (this.time > this.wanderAt) {
        // Without anything to look at she looks around.
        this.wanderAt = this.time + 1.4 + this.next() * 3.4;
        const to = front + (this.next() - 0.5) * 1.7;
        this.wander.set(this.x + Math.sin(to) * 1.6, this.ground + 0.1 + this.next() * 0.5, this.z + Math.cos(to) * 1.6);
      }
      target = this.wander;
    }
    let [left, up] = [now[HEAD + 1], now[HEAD + 2] - this.nod];
    let [far, high] = [0, 0];
    if (target && free > 0.01 && !this.nod) {
      const from = v0.copy(bones.place[bones.at.neck]).setY(bones.place[bones.at.chest].y + 0.07);
      const to = v1.copy(target).sub(from);
      far = wrap(Math.atan2(to.x, to.z) - front);
      high = Math.atan2(to.y, Math.hypot(to.x, to.z));
      left = mix(left, clamp(far, -1.45, 1.45), free);
      up = mix(up, clamp(high, -0.95, 0.95), free);
    }
    // Small movements come from the eyes alone.
    if (Math.abs(left - head.left.goal) > 0.07 || !dt) head.left.goal = left;
    if (Math.abs(up - head.up.goal) > 0.05 || !dt) head.up.goal = up;
    const yaw = front + head.left.step(dt) + 0.012 * drift(this.time, 3);
    const joy = this.pleased.step(dt);
    const pitch = head.up.step(dt) + 0.012 * drift(this.time, 5) + joy * (0.14 + 0.07 * Math.sin(this.time * 1.7));
    eyes.x = target ? clamp((far - head.left.value) / 0.5, -0.9, 0.9) : 0;
    eyes.y = target ? clamp((high - head.up.value) / 0.6, -0.7, 0.7) : 0;
    const tilt = now[HEAD + 3] + this.tilted.step(dt) + joy * 0.14 * Math.sin(this.time * 1.1);

    const { turn, at } = bones;
    turned(yaw, pitch, tilt, q0);
    bones.follow("neck");
    turn[at.neck].slerp(q0, 0.42 * Math.max(free, 0.35)).multiply(q1.setFromAxisAngle(X, -now[HEAD]));
    bones.follow("head");
    turn[at.head].copy(q0);
    bones.bend("jaw", q1.setFromAxisAngle(X, -this.shut + this.mouth.step(dt) * (this.shut + 0.42)));
    const lick = this.tongue.step(dt);
    bones.bend("tongue", q1.setFromAxisAngle(X, -0.42 * lick));
    if (lick > 0.001) bones.place[at.tongue].addScaledVector(v0.set(0, 0.0035, 0.017).applyQuaternion(turn[at.jaw]), lick);
    const back = now[FACE] + this.mouth.value * 0.25 + joy * 0.3;
    for (const side of SIDES) {
      const out = side === "L" ? 1 : -1;
      const flick = this.ears[side].step(dt);
      q1.setFromAxisAngle(Y, out * (back * 0.9 + flick * 0.55)).multiply(q2.setFromAxisAngle(X, -(back * 0.5 + flick * 0.12))).multiply(q2.setFromAxisAngle(Z, -out * (back * 0.35 + flick * 0.1)));
      bones.bend(`ear${side}`, q1);
    }
  }

  /** What goes on by itself: blinking, and ears that hear something. */
  private feel(dt: number) {
    const { eyes, now, time, next } = this;
    for (const side of SIDES) this.reaches[side].weight.step(dt);
    if (time > this.flickAt) {
      const side = SIDES[next() < 0.5 ? 0 : 1];
      this.ears[side].value = 0;
      this.ears[side].goal = this.ears[side].goal > 0.1 ? 0 : 0.35 + next() * 0.65;
      this.flickAt = time + (this.ears[side].goal ? 0.12 + next() * 0.9 : 1.6 + next() * 4.5);
    }
    if (time > this.blinkAt) {
      this.blink = 1;
      this.blinkAt = time + 2.4 + next() * 5;
    }
    this.blink = Math.max(0, this.blink - dt / 0.2);
    if (this.slow) {
      this.slow += dt / 2.6;
      if (this.slow >= 1) this.slow = 0;
    }
    const lids = Math.max(this.lid.step(dt), 0.4 * this.pleased.value);
    this.lid.goal = now[FACE + 1];
    const slowly = smooth(0, 0.35, this.slow) * (1 - smooth(0.6, 1, this.slow));
    const shut = Math.max(lids, Math.sin(Math.PI * this.blink), slowly, this.mouth.value > 0.75 ? smooth(0.75, 0.95, this.mouth.value) : 0);
    eyes.left = eyes.right = mix(0.06, 1, shut);
    if (!this.leap) this.pupil.goal = mix(0.38, 0.82, this.dark);
    eyes.smile = clamp(this.pleased.value);
    eyes.pupil = this.pupil.step(dt);
  }

  /** Her tail, joint by joint. It lies on what she lies on, and does not go through it. */
  private wag(dt: number, back: number) {
    const { bones, now, time } = this;
    const { at, place, turn } = bones;
    const [left, up, coil, curl] = [now[TAIL], now[TAIL + 1], now[TAIL + 2], now[TAIL + 3]];
    // A cat that is glad to see somebody carries her tail like a flag.
    const flag = this.tailUp.step(dt);
    this.tailUp.goal = this.gait ? this.glad : this.aim === "stand" ? this.glad * 0.9 : 0;
    const loose = this.aim === "sleep" ? 0.15 : 1;
    const low = this.ground + 0.016;
    let [yaw, pitch] = [left, mix(up, 1.28, flag)];
    bones.follow("tail1");
    for (let i = 1; i <= 8; i++) {
      const name = `tail${i}`;
      const bone = at[name];
      if (i > 1) {
        bones.hang2(bone, at[`tail${i - 1}`]);
        yaw += coil * (1 - flag);
        pitch += mix(curl, i > 5 ? -0.34 : 0.03, flag);
      }
      const sway = loose * (0.05 + 0.03 * i) * (drift(time * 1.4 - i * 0.22, 9) * 0.8 + 0.35 * Math.sin(time * 2.1 - i * 0.55));
      const long = bones.start[bone].distanceTo(bones.end[bone]);
      const least = Math.asin(clamp((low - place[bone].y) / long, -1, 1));
      turned(back - yaw - sway, 0, 0, q0).multiply(q1.setFromAxisAngle(X, Math.max(pitch, least) - this.slope));
      turn[bone].copy(q0);
    }
  }
}
