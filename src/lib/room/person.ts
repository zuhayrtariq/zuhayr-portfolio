import { Quaternion, Vector3 } from "three";
import type { BoneNote } from "./bones";
import { Figure, SIDES, type HandTurn, type Side } from "./figure";
import { catchUp, clamp, drift, ease, mix, smooth, Spring, wrap } from "./numbers";

/** Somewhere to sit: the middle of the seat, how high it is, and the way that the person faces on it. */
export interface Seat {
  x: number;
  z: number;
  high: number;
  facing: number;
  /** How far in front of the seat the feet stand. */
  feet?: number;
  /** How far the person leans back. */
  back?: number;
}

/** Where a hand goes: the wrist, and how it is held. */
export interface HandGoal extends HandTurn {
  at: Vector3;
  /** The way that the elbow points, if not down and out. */
  elbow?: Vector3;
}

export type Goal = () => HandGoal;

interface Plant {
  x: number;
  z: number;
  yaw: number;
}

interface Swing {
  foot: number;
  from: Plant;
  to: Plant;
  start: number;
  end: number;
}

interface Walk {
  points: { x: number; z: number; far: number }[];
  long: number;
  stride: number;
  swings: Swing[];
  steps: number;
  u: number;
  rate: number;
  pace: number;
  /** The side that the first step is taken with: 1 for the left. */
  first: number;
  facing?: number;
  startFacing: number;
  done: () => void;
}

/** Walking without a plan: every step goes where the person is told to go at that moment. */
interface Drive {
  /** Where to, or null to come to a stop. */
  goal: number | null;
  heading: number;
  pace: number;
  u: number;
  rate: number;
  first: number;
  swings: Map<number, Swing>;
  /** The last steps: where they begin and end, and from where to where the body still goes. */
  stop: { from: number; to: number; at: { x: number; z: number }; goal: { x: number; z: number } } | null;
}

interface Arm {
  /** 0 hangs and swings, 1 goes where the goal is. */
  weight: number;
  way: "free" | "reach" | "release";
  goal: Goal | null;
  t: number;
  time: number;
  lift: number;
  from: { at: Vector3; turn: Quaternion; elbow: Vector3 };
  fingers: Spring[];
  thumb: Spring;
  done: (() => void) | null;
}

const HIPS = 0.905;
/** The ankle when the foot is flat: its height, and how far behind the middle of the body it is. */
const ANKLE = { high: 0.085, back: -0.022 };
const BALL = { x: 0.006, y: 0.055, z: 0.117 };
const HEEL = 0.078;
const APART = 0.078;
const SPLAY = 0.1;

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);

const q0 = new Quaternion();
const q1 = new Quaternion();
const v0 = new Vector3();
const v1 = new Vector3();
const v2 = new Vector3();

const turnOf = (pitch: number, yaw: number, roll: number, out: Quaternion) =>
  out.setFromAxisAngle(Y, yaw).multiply(q1.setFromAxisAngle(X, pitch)).multiply(q1.setFromAxisAngle(Z, roll));

/** A person who can walk, sit, look and use their hands. The rest of the page tells them what to do, and they work out how. */
export class Person {
  readonly figure: Figure;
  x = 0;
  z = 0;
  facing = 0;
  /** The height of the ground they stand on. */
  ground = 0;
  time: number;

  private readonly feet: Plant[] = [
    { x: 0, z: 0, yaw: 0 },
    { x: 0, z: 0, yaw: 0 },
  ];
  private walking: Walk | null = null;
  private driving: Drive | null = null;
  private turning: { from: number; to: number; t: number; time: number; swings: Swing[]; seat?: Seat; done: () => void } | null = null;
  private sitting: { seat: Seat; t: number; way: 1 | -1; time: number; from: { x: number; z: number }; done: (() => void) | null } | null = null;
  private readonly arms: Record<Side, Arm>;
  private gaze: (() => Vector3 | null) | null = null;
  private readonly head = { yaw: new Spring(0, 0.55), pitch: new Spring(0, 0.5), tilt: new Spring(0, 0.8) };
  private readonly body = { lean: new Spring(0, 0.7), twist: new Spring(0, 0.7), side: new Spring(0, 0.9), weight: new Spring(0.6, 1.6), crouch: new Spring(0, 0.4), tuck: new Spring(0, 0.3) };
  private crouchTime = 0.4;
  private nextShift = 4;
  private blinkAt = 1.5;
  private readonly seed: number;
  private talkUntil = 0;
  /** What the face does: 0 is at rest. `left` and `down` are how far the eyes look away from where the head points, in radians. */
  readonly face = { shut: 0, smile: new Spring(0.25, 0.5), open: 0, brow: new Spring(0, 0.35), left: 0, down: 0 };
  /** Lifts the whole person off the ground, for a jump. */
  lift = 0;
  /** Called when a foot comes down. */
  onStep: ((side: Side, x: number, z: number, hard: number) => void) | null = null;

  constructor(
    bones: BoneNote[],
    seed = 1,
    /** How far the arms hang away from the body, and how far they turn inwards. Wide clothes need more room. */
    private readonly arm = { out: 0.115, turn: 0.25 },
  ) {
    this.figure = new Figure(bones);
    this.seed = seed;
    this.time = seed * 10;
    const limb = (): Arm => ({
      weight: 0,
      way: "free",
      goal: null,
      t: 1,
      time: 1,
      lift: 0,
      from: { at: new Vector3(), turn: new Quaternion(), elbow: new Vector3() },
      fingers: [0.24, 0.28, 0.32, 0.36].map((n) => new Spring(n, 0.3)),
      thumb: new Spring(0.2, 0.3),
      done: null,
    });
    this.arms = { L: limb(), R: limb() };
    this.stand({ x: 0, z: 0, facing: 0 });
    this.step(0);
  }

  // ------------------------------------------------------------ what they can be told

  /** Puts them somewhere at once, standing. */
  stand({ x, z, facing }: { x: number; z: number; facing: number }) {
    this.walking?.done();
    this.turning?.done();
    this.sitting?.done?.();
    this.walking = this.turning = this.sitting = this.driving = null;
    Object.assign(this, { x, z, facing });
    this.feet.forEach((foot, i) => Object.assign(foot, this.neutral(i, x, z, facing)));
  }

  /** Stops a turn or a walk where it is, as when the chair they sit on is taken out of their hands. */
  stay() {
    const { walking, turning } = this;
    this.halt();
    walking?.done();
    turning?.done();
  }

  /** Stops them in the middle of a step: each foot stays where it is just now. */
  private halt() {
    const { walking, turning, driving } = this;
    const swings = walking?.swings ?? turning?.swings ?? (driving ? [...driving.swings.values()] : null);
    if (!swings) return;
    const u = walking ? walking.u : turning ? turning.t * swings.length : (driving?.u ?? 0);
    for (const swing of swings) {
      if (u < swing.start) continue;
      const w = clamp((u - swing.start) / (swing.end - swing.start));
      const { from, to } = swing;
      Object.assign(this.feet[swing.foot], { x: mix(from.x, to.x, w), z: mix(from.z, to.z, w), yaw: from.yaw + wrap(to.yaw - from.yaw) * w });
    }
    this.walking = this.turning = this.driving = null;
  }

  /** Puts them on a seat at once. */
  sitNow(seat: Seat) {
    this.stand({ ...this.before(seat), facing: seat.facing });
    this.sitting = { seat, t: 1, way: 1, time: 1, from: { x: this.x, z: this.z }, done: null };
  }

  get seated() {
    return this.sitting ? this.sitting.t : 0;
  }

  /** What they sit on, or are about to sit on or leave. */
  get seat() {
    return this.sitting?.seat ?? null;
  }

  get busy() {
    return Boolean(this.walking ?? this.turning ?? this.driving);
  }

  /** Where they are walking to, or nothing while they stand. */
  get goal(): { x: number; z: number } | null {
    return this.walking ? this.walking.points[this.walking.points.length - 1] : null;
  }

  /** How many steps of a walk are still to come, with the last one, which only brings the feet together. */
  get stepsLeft() {
    return this.walking ? this.walking.steps + 1 - this.walking.u : 0;
  }

  /** How fast they go, from 0 to 1 of a normal walk. */
  get speed() {
    return this.walking ? clamp(this.walking.rate / 1.9) : this.driving && !this.driving.stop ? 1 : 0;
  }

  /** Walks along places on the floor, and ends facing `facing`. */
  walk(places: { x: number; z: number }[], facing?: number, pace = 1): Promise<void> {
    if (this.sitting) return this.rise().then(() => this.walk(places, facing, pace));
    this.halt();
    const path = [{ x: this.x, z: this.z }, ...places];
    const points = rounded(path);
    const long = points[points.length - 1].far;
    if (long < 0.06) return facing === undefined ? Promise.resolve() : this.turnTo(facing);
    const heading = Math.atan2(points[Math.min(3, points.length - 1)].x - points[0].x, points[Math.min(3, points.length - 1)].z - points[0].z);
    if (Math.abs(wrap(heading - this.facing)) > 1.15) return this.turnTo(heading).then(() => this.walk(places, facing, pace));
    return new Promise((done) => {
      const steps = Math.max(1, Math.round(long / 0.56));
      const stride = long / steps;
      // The foot on the side of the turn goes first.
      const first = wrap(heading - this.facing) >= 0 ? 1 : -1;
      const swings: Swing[] = [];
      const at = this.feet.map((foot) => ({ ...foot }));
      const end = facing ?? this.headingAt(points, long);
      for (let i = 0; i <= steps; i++) {
        const foot = (first > 0 ? i : i + 1) % 2;
        const far = Math.min(long, (i + 1.5) * stride);
        const p = this.along(points, far);
        const last = far >= long - 1e-6;
        const yaw = last ? end : this.headingAt(points, far);
        const to = last ? this.neutral(foot, p.x, p.z, yaw) : this.neutral(foot, p.x, p.z, yaw, 0.062, 0.05);
        swings.push({ foot, from: at[foot], to, start: i + 0.1, end: i + 0.9 });
        at[foot] = to;
      }
      this.walking = { points, long, stride, swings, steps, u: 0, rate: 0, pace, first, facing: end, startFacing: this.facing, done };
    });
  }

  /** Goes on in one direction until it is told another one, or null to stop. Whoever sits has to stand up first. */
  drive(goal: number | null, pace = 1.15) {
    if (this.sitting) return;
    if (goal === null) {
      if (this.driving) this.driving.goal = null;
      return;
    }
    if (!this.driving || this.driving.stop) {
      const { heading, rate } = this.driving ?? { heading: this.facing, rate: 0 };
      this.halt();
      this.driving = { goal, heading, pace, u: 0, rate, first: wrap(goal - heading) >= 0 ? 1 : -1, swings: new Map(), stop: null };
    }
    this.driving.goal = goal;
    this.driving.pace = pace;
  }

  /** One moment of a walk without a plan. */
  private driveOn(d: Drive, dt: number) {
    const stride = 0.58;
    if (d.goal !== null) d.heading = wrap(d.heading + wrap(d.goal - d.heading) * catchUp(dt, 0.13));
    d.rate += ((d.goal === null ? 1.7 : 2 * d.pace) - d.rate) * catchUp(dt, 0.2);
    const before = d.u;
    d.u += Math.max(d.rate, 0.9) * dt;
    const [sin, cos] = [Math.sin(d.heading), Math.cos(d.heading)];
    if (d.goal === null && !d.stop) {
      // Two more steps, and the body slows down evenly over them.
      const to = Math.floor(before) + 2;
      const far = (stride * smooth(0, 1, before) * (to - 0.3 - before)) / 2;
      d.stop = { from: before, to, at: { x: this.x, z: this.z }, goal: { x: this.x + sin * far, z: this.z + cos * far } };
    }
    const { stop } = d;
    if (stop) {
      const t = 1 - clamp((d.u - stop.from) / Math.max(0.2, stop.to - 0.3 - stop.from));
      this.x = mix(stop.goal.x, stop.at.x, t * t);
      this.z = mix(stop.goal.z, stop.at.z, t * t);
    } else {
      const far = stride * (d.u - before) * smooth(0, 1, d.u);
      this.x += sin * far;
      this.z += cos * far;
    }
    this.facing = d.heading;
    // The step of now follows the body, and the next one is already known, so that its heel can rise.
    const now = Math.floor(d.u);
    for (const i of [now, now + 1]) {
      if (stop && i >= stop.to) break;
      const foot = (d.first > 0 ? i : i + 1) % 2;
      let swing = d.swings.get(i);
      if (!swing) d.swings.set(i, (swing = { foot, from: { ...this.feet[foot] }, to: { ...this.feet[foot] }, start: i + 0.1, end: i + 0.9 }));
      if (d.u < swing.start) swing.from = { ...this.feet[foot] };
      if (d.u < swing.end) {
        const ahead = (i + 1.5 - d.u) * stride;
        swing.to = stop ? this.neutral(foot, stop.goal.x, stop.goal.z, d.heading) : this.neutral(foot, this.x + sin * ahead, this.z + cos * ahead, d.heading, 0.062, 0.05);
      }
    }
    for (const [i, swing] of d.swings) {
      if (before < swing.end && d.u >= swing.end) {
        Object.assign(this.feet[swing.foot], swing.to);
        this.onStep?.(swing.foot ? "R" : "L", swing.to.x, swing.to.z, stop ? 0.6 : 1);
      }
      if (i < now - 1) d.swings.delete(i);
    }
    return { u: d.u, vigour: smooth(0, 0.8, d.u) * (stop ? 1 - smooth(stop.to - 1.3, stop.to - 0.05, d.u) : 1), over: Boolean(stop && d.u >= stop.to) };
  }

  /** Turns on the spot, with a few small steps. */
  turnTo(facing: number): Promise<void> {
    this.halt();
    const by = wrap(facing - this.facing);
    if (Math.abs(by) < 0.05) return Promise.resolve();
    return new Promise((done) => {
      const pairs = Math.max(1, Math.ceil(Math.abs(by) / 1.5));
      const swings: Swing[] = [];
      const at = this.feet.map((foot) => ({ ...foot }));
      const lead = by > 0 ? 0 : 1;
      for (let i = 0; i < pairs * 2; i++) {
        const foot = i % 2 ? 1 - lead : lead;
        const share = Math.min(1, (Math.floor(i / 2) + 1) / pairs);
        const to = this.neutral(foot, this.x, this.z, this.facing + by * share);
        swings.push({ foot, from: at[foot], to, start: i + 0.08, end: i + 0.92 });
        at[foot] = to;
      }
      this.turning = { from: this.facing, to: this.facing + by, t: 0, time: pairs * 2 * 0.34, swings, done };
    });
  }

  /** Turns on a seat that turns, such as an office chair. The feet walk along. */
  swivel(facing: number, time?: number): Promise<void> {
    const seat = this.sitting?.seat;
    if (!seat) return this.turnTo(facing);
    this.halt();
    const by = wrap(facing - seat.facing);
    if (Math.abs(by) < 0.02) return Promise.resolve();
    return new Promise((done) => {
      const pairs = Math.max(1, Math.ceil(Math.abs(by) / 1.1));
      const swings: Swing[] = [];
      const at = this.feet.map((foot) => ({ ...foot }));
      const lead = by > 0 ? 0 : 1;
      for (let i = 0; i < pairs * 2; i++) {
        const foot = i % 2 ? 1 - lead : lead;
        const yaw = seat.facing + by * ease(Math.min(1, (Math.floor(i / 2) + 1) / pairs));
        const place = this.before({ ...seat, facing: yaw });
        const to = this.neutral(foot, place.x, place.z, yaw);
        swings.push({ foot, from: at[foot], to, start: i + 0.05, end: i + 0.95 });
        at[foot] = to;
      }
      this.turning = { from: seat.facing, to: seat.facing + by, t: 0, time: time ?? 0.5 + pairs * 0.62, swings, seat, done };
    });
  }

  /** Rolls along on a chair with wheels, to where the seat is now. On a chair that turns under them, the feet may stay behind: `yaw` is the way they point. */
  roll(yaw?: number) {
    const seat = this.sitting?.seat;
    if (!seat || this.turning) return;
    const place = this.before(yaw === undefined ? seat : { ...seat, facing: yaw });
    Object.assign(this, place);
    if (yaw !== undefined) this.facing = seat.facing;
    this.feet.forEach((foot, i) => Object.assign(foot, this.neutral(i, place.x, place.z, yaw ?? seat.facing)));
  }

  /** Lifts the feet off the floor while sitting, as on a chair that spins: 0 is on the floor, and 1 is up. */
  tuck(amount: number) {
    this.body.tuck.goal = amount;
  }

  /** Where they stand before they sit down on a seat. */
  before(seat: Seat) {
    const out = seat.feet ?? 0.42;
    return { x: seat.x + Math.sin(seat.facing) * out, z: seat.z + Math.cos(seat.facing) * out };
  }

  /** Sits down. They have to stand in front of the seat already, and may still be turning round to it. */
  sit(seat: Seat, time = 1.25): Promise<void> {
    if (this.sitting?.seat === seat) {
      if (this.sitting.way === 1 && this.sitting.t >= 1) return Promise.resolve();
      const { sitting } = this;
      return new Promise((done) => Object.assign(sitting, { way: 1, time, done }));
    }
    // Somebody who is still turning their back to the seat goes on with that on the way down.
    if (!this.turning || this.turning.seat) this.halt();
    return new Promise((done) => {
      this.sitting = { seat, t: 0, way: 1, time, from: { x: this.x, z: this.z }, done };
    });
  }

  rise(time = 1.15): Promise<void> {
    if (!this.sitting) return Promise.resolve();
    const { sitting } = this;
    return new Promise((done) => Object.assign(sitting, { way: -1, time, done }));
  }

  look(at: Vector3 | (() => Vector3 | null) | null) {
    this.gaze = at instanceof Vector3 ? () => at : at;
  }

  /** How far the knees are bent just now. */
  get low() {
    return this.body.crouch.value;
  }

  lean(forward: number, twist = 0, side = 0) {
    this.body.lean.goal = forward;
    this.body.twist.goal = twist;
    this.body.side.goal = side;
  }

  /** Bends the knees: 1 is ready to jump, and 2 is down on the heels. */
  crouch(amount: number, time = 0.4) {
    this.body.crouch.goal = amount;
    this.crouchTime = time;
  }

  tilt(amount: number) {
    this.head.tilt.goal = amount;
  }

  /** Takes a hand to a place, which may move. */
  hand(side: Side, goal: Goal, time = 0.7, lift = 0.04): Promise<void> {
    const arm = this.arms[side];
    arm.done?.();
    const { figure } = this;
    arm.from.at.copy(figure.place[figure.at[`hand${side}`]]);
    arm.from.turn.copy(figure.turn[figure.at[`hand${side}`]]);
    const elbow = figure.place[figure.at[`fore${side}`]];
    arm.from.elbow.copy(elbow).sub(v0.copy(figure.place[figure.at[`arm${side}`]]).add(arm.from.at).multiplyScalar(0.5)).normalize();
    return new Promise((done) => Object.assign(arm, { way: "reach", goal, t: 0, time, lift, weight: 1, done }));
  }

  /** Lets an arm hang again. */
  release(side: Side, time = 0.6) {
    const arm = this.arms[side];
    if (arm.way === "free") return;
    arm.done?.();
    Object.assign(arm, { way: "release", t: 0, time, done: null });
  }

  /** Closes the fingers: one amount for all, or one for each from the index finger to the little one. */
  grip(side: Side, amount: number | readonly number[], thumb?: number) {
    const arm = this.arms[side];
    arm.fingers.forEach((finger, i) => (finger.goal = typeof amount === "number" ? amount : amount[i]));
    arm.thumb.goal = thumb ?? (typeof amount === "number" ? amount : amount[0]);
  }

  relax(side: Side) {
    this.grip(side, [0.24, 0.28, 0.32, 0.36], 0.2);
  }

  /** Moves the mouth as if speaking for this long. */
  say(seconds: number) {
    this.talkUntil = this.time + seconds;
  }

  hush() {
    this.talkUntil = 0;
  }

  // ------------------------------------------------------------ how they do it

  /** The place of a foot beside a point, for somebody who faces `yaw`. */
  private neutral(foot: number, x: number, z: number, yaw: number, apart = APART, splay = SPLAY): Plant {
    const sign = foot ? -1 : 1;
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    const back = ANKLE.back;
    return { x: x + cos * apart * sign + sin * back, z: z - sin * apart * sign + cos * back, yaw: yaw + splay * sign };
  }

  private along(points: Walk["points"], far: number) {
    const f = clamp(far, 0, points[points.length - 1].far);
    let i = 1;
    while (i < points.length - 1 && points[i].far < f) i++;
    const [a, b] = [points[i - 1], points[i]];
    const t = (f - a.far) / Math.max(1e-6, b.far - a.far);
    return { x: mix(a.x, b.x, t), z: mix(a.z, b.z, t) };
  }

  private headingAt(points: Walk["points"], far: number) {
    const a = this.along(points, far - 0.16);
    const b = this.along(points, far + 0.16);
    return Math.atan2(b.x - a.x, b.z - a.z);
  }

  /** Moves everything on by `dt` seconds and works out the pose. */
  step(dt: number) {
    this.time += dt;
    const { figure, time } = this;
    let u = 0;
    let vigour = 0;
    let first = 1;
    let swings: Swing[] = [];

    const { walking, turning, driving } = this;
    if (driving) {
      const going = this.driveOn(driving, dt);
      ({ u, vigour } = going);
      first = driving.first;
      swings = [...driving.swings.values()];
      if (going.over) this.driving = null;
    } else if (walking) {
      const full = 1.92 * walking.pace;
      const left = walking.steps + 1 - walking.u;
      const goal = Math.min(full, 0.75 + left * 0.85);
      walking.rate += (goal - walking.rate) * catchUp(dt, walking.u < 0.2 ? 0.22 : 0.4);
      const before = walking.u;
      walking.u += Math.max(walking.rate, 0.9) * dt;
      u = Math.min(walking.u, walking.steps + 1);
      swings = walking.swings;
      first = walking.first;
      // The body leaves and arrives gently, while the feet keep their beat.
      const far = clamp(softEnd(u * walking.stride - walking.stride * 0.12 * Math.exp(-u * 2.2) * u, walking.long, walking.stride * 0.55), 0, walking.long);
      const p = this.along(walking.points, far);
      this.x = p.x;
      this.z = p.z;
      const path = this.headingAt(walking.points, far);
      const begin = smooth(0, 0.9, u);
      const arrive = walking.facing === undefined ? 0 : smooth(walking.steps - 1.1, walking.steps + 0.6, u);
      let yaw = walking.startFacing + wrap(path - walking.startFacing) * begin;
      if (walking.facing !== undefined) yaw += wrap(walking.facing - yaw) * arrive;
      this.facing = yaw;
      vigour = Math.min(smooth(0, 0.8, u), 1 - smooth(walking.steps - 0.35, walking.steps + 0.85, u)) * clamp(walking.stride / 0.56, 0.35, 1);
      for (const swing of swings) if (before < swing.end && walking.u >= swing.end) this.onStep?.(swing.foot ? "R" : "L", swing.to.x, swing.to.z, vigour);
      if (walking.u >= walking.steps + 1) {
        this.settleFeet(swings);
        this.walking = null;
        this.facing = wrap(walking.facing ?? this.facing);
        walking.done();
      }
    } else if (turning) {
      const count = turning.swings.length;
      const before = turning.t * count;
      turning.t = Math.min(1, turning.t + dt / turning.time);
      u = turning.t * count;
      swings = turning.swings;
      this.facing = mix(turning.from, turning.to, ease(clamp(turning.t * 1.04)));
      if (turning.seat) {
        turning.seat.facing = this.facing;
        Object.assign(this, this.before(turning.seat));
      }
      for (const swing of swings) if (before < swing.end && u >= swing.end) this.onStep?.(swing.foot ? "R" : "L", swing.to.x, swing.to.z, 0.35);
      if (turning.t >= 1) {
        this.settleFeet(swings);
        this.turning = null;
        this.facing = wrap(turning.to);
        turning.done();
      }
    }

    // Weight moves from one leg to the other now and then.
    if (time > this.nextShift) {
      this.nextShift = time + 5 + 4 * Math.abs(drift(time, this.seed + 3));
      this.body.weight.goal = -Math.sign(this.body.weight.goal || 1) * (0.45 + 0.5 * Math.abs(drift(time * 1.7, this.seed)));
    }
    const { body } = this;
    for (const spring of Object.values(body)) spring.step(dt, spring === body.crouch ? this.crouchTime : undefined);
    const still = 1 - vigour;

    // Hips.
    const front = -first * Math.cos(Math.PI * u) * vigour;
    const stance = -first * Math.sin(Math.PI * u) * vigour;
    const breath = Math.sin(time * 1.55 + this.seed);
    let sit = 0;
    let seat: Seat | null = null;
    if (this.sitting) {
      const s = this.sitting;
      s.t = clamp(s.t + (dt / s.time) * s.way);
      sit = s.t;
      seat = s.seat;
      if ((s.way === 1 && s.t >= 1) || (s.way === -1 && s.t <= 0)) {
        const { done } = s;
        s.done = null;
        if (s.way === -1) this.sitting = null;
        done?.();
      }
    }
    const down = ease(sit);
    const idle = still * (1 - down);
    const weight = body.weight.value * idle;
    const crouch = body.crouch.value;
    const hip = v0.set(0, 0, 0);
    hip.y = HIPS - 0.004 - vigour * (0.017 + 0.033 * (0.5 + 0.5 * Math.cos(2 * Math.PI * u))) - 0.01 * idle - crouch * 0.24;
    const swayX = 0.017 * stance + 0.026 * weight + 0.004 * drift(time, this.seed + 5) * idle;
    let hipYaw = this.facing - 0.13 * front - 0.05 * weight;
    let hipPitch = 0.035 * vigour + crouch * 0.35;
    const hipRoll = 0.045 * stance + 0.055 * weight;
    let [px, pz] = [this.x, this.z];
    if (seat) {
      // The hips go back before they go down, and the chest leans forward to keep the balance.
      const back = ease(clamp(sit * 1.18));
      px = mix(this.x, seat.x, back);
      pz = mix(this.z, seat.z, back);
      hip.y = mix(hip.y, seat.high + 0.1, ease(clamp(sit * 1.06 - 0.03)));
      hipPitch += 0.42 * Math.sin(Math.PI * clamp(sit * 1.05)) - (0.12 + (seat.back ?? 0) * 0.5) * down;
      hipYaw = this.facing + wrap(seat.facing - this.facing) * down;
    }
    const [sin, cos] = [Math.sin(this.facing), Math.cos(this.facing)];
    hip.x = px + cos * swayX - sin * crouch * 0.06;
    hip.z = pz - sin * swayX - cos * crouch * 0.06;
    hip.y += this.ground + this.lift;
    figure.root(hip, turnOf(hipPitch, hipYaw, hipRoll, q0));

    // The back carries on from the hips, and the shoulders turn against them.
    const lean = body.lean.value;
    const fold = 0.5 * Math.sin(Math.PI * clamp(sit * 1.05));
    const twist = body.twist.value + 0.27 * front + 0.05 * weight;
    const side = body.side.value - hipRoll * 0.95;
    const rest = -hipPitch * 0.75 + 0.03 - (seat?.back ?? 0) * 0.2 * down + 0.04 * down;
    figure.bend("spine", turnOf(rest * 0.5 + lean * 0.42 + fold * 0.45, twist * 0.42, side * 0.5, q0));
    figure.bend("chest", turnOf(rest * 0.5 + lean * 0.5 + fold * 0.25 - 0.012 * breath, twist * 0.58, side * 0.5, q0));

    this.turnHead(dt, vigour);

    // Shoulders rise a little with the breath.
    for (const s of SIDES) {
      const sign = s === "L" ? 1 : -1;
      const swing = -front * sign;
      figure.bend(`collar${s}`, turnOf(0, sign * (0.03 - swing * 0.1), sign * (-0.15 + 0.02 * breath), q0));
    }
    SIDES.forEach((s, i) => this.placeLeg(s, i, u, swings, seat, down));
    SIDES.forEach((s) => this.placeArm(s, dt, front, vigour, down, breath));
    this.moveFace(dt);
    figure.write();
  }

  private settleFeet(swings: Swing[]) {
    for (const swing of swings) Object.assign(this.feet[swing.foot], swing.to);
  }

  private placeLeg(side: Side, i: number, u: number, swings: Swing[], seat: Seat | null, down: number) {
    const { figure } = this;
    let { x, z, yaw } = this.feet[i];
    let pitch = 0;
    let lift = 0;
    let before = -10;
    let after = 100;
    for (const swing of swings) {
      if (swing.foot !== i) continue;
      const { from, to } = swing;
      const long = clamp(Math.hypot(to.x - from.x, to.z - from.z) / 1.1, 0.12, 1);
      if (u >= swing.end) {
        ({ x, z, yaw } = to);
        before = swing.end;
        pitch = -0.27 * long * (1 - smooth(before, before + 0.16, u));
      } else if (u >= swing.start) {
        const w = (u - swing.start) / (swing.end - swing.start);
        const go = mix(ease(w), w, 0.25);
        x = mix(from.x, to.x, go);
        z = mix(from.z, to.z, go);
        yaw = from.yaw + wrap(to.yaw - from.yaw) * go;
        pitch = long * (0.62 * (1 - smooth(0, 0.16, w)) + 0.95 * smooth(0, 0.16, w) * (1 - smooth(0.18, 0.62, w)) - 0.27 * smooth(0.6, 0.95, w));
        lift = (0.028 + 0.04 * long) * Math.sin(Math.PI * clamp(w * 1.02)) ** 1.2;
        after = -1;
      } else if (after === 100) {
        after = swing.start;
        // The heel leaves the ground before the foot does.
        pitch = Math.max(pitch, 0.62 * long * smooth(after - 0.42, after, u));
      }
    }
    if (this.lift > 0.01) pitch = Math.max(pitch, 0.6 * smooth(0, 0.12, this.lift));
    const turn = figure.turn[figure.at[`foot${side}`]];
    turn.setFromAxisAngle(Y, yaw).multiply(q1.setFromAxisAngle(X, pitch));
    // It rolls over the ball of the foot, or over the heel.
    const sign = i ? -1 : 1;
    const pivot = pitch > 0 ? v0.set(BALL.x * sign, 0, BALL.z) : v0.set(0, 0, -HEEL);
    const ankle = v1.set(0, ANKLE.high, 0).sub(pivot);
    if (pitch > 0) ankle.y = ANKLE.high - 0.012;
    ankle.applyAxisAngle(X, pitch).add(pivot);
    if (pitch > 0) ankle.y += 0.012;
    ankle.applyAxisAngle(Y, yaw);
    ankle.x += x;
    ankle.z += z;
    ankle.y += lift + this.ground + this.lift * 0.92 + this.body.tuck.value * down * 0.15;
    // Knees point the way of the foot, and a little outwards when sitting.
    const knee = yaw - (seat ? 0 : SPLAY * 0.4 * sign) + (seat ? 0.08 * sign * down : 0);
    figure.stand(side, ankle, v2.set(Math.sin(knee), 0.25 * down, Math.cos(knee)));
    const foot = figure.at[`foot${side}`];
    const shin = figure.at[`shin${side}`];
    figure.place[foot].copy(figure.start[foot]).sub(figure.start[shin]).applyQuaternion(figure.turn[shin]).add(figure.place[shin]);
    figure.bend(`toe${side}`, q0.setFromAxisAngle(X, pitch > 0 && this.lift < 0.01 ? -Math.min(pitch, 0.9) : 0));
  }

  private placeArm(side: Side, dt: number, front: number, vigour: number, down: number, breath: number) {
    const { figure } = this;
    const arm = this.arms[side];
    const sign = side === "L" ? 1 : -1;
    const [upper, fore, hand] = [figure.at[`arm${side}`], figure.at[`fore${side}`], figure.at[`hand${side}`]];
    for (const finger of arm.fingers) finger.step(dt);
    arm.thumb.step(dt);
    if (arm.way !== "free") {
      arm.t = Math.min(1, arm.t + dt / arm.time);
      if (arm.way === "release" && arm.t >= 1) arm.way = "free";
    }
    const free = arm.way === "reach" ? 0 : arm.way === "release" ? ease(arm.t) : 1;
    if (free > 0) {
      const swing = -front * sign * 0.46;
      const quiet = drift(this.time * 0.8, this.seed + sign) * 0.02 * (1 - vigour);
      figure.swing(side, 0.03 + swing + quiet - this.body.lean.value * 0.6, this.arm.out + 0.012 * breath * (1 - vigour) + 0.03 * vigour, 0.2 + 0.2 * vigour + Math.max(0, swing) * 0.75, this.arm.turn);
      figure.hang2(hand, fore);
      // A hand at rest falls in line with the forearm, turned a little inwards.
      figure.turn[hand].copy(figure.turn[fore]).multiply(q0.setFromAxisAngle(v0.copy(figure.start[hand]).sub(figure.start[fore]).normalize(), sign * 0.28));
    }
    if (free < 1 && arm.goal) {
      const was = free > 0 ? [figure.turn[upper].clone(), figure.turn[fore].clone(), figure.turn[hand].clone()] : null;
      const goal = arm.goal();
      const t = arm.way === "reach" ? ease(arm.t) : 1;
      const at = v0.copy(arm.from.at).lerp(goal.at, t);
      at.y += arm.lift * Math.sin(Math.PI * t);
      const low = goal.elbow ? v1.copy(goal.elbow) : v1.set(sign * 0.42, -0.82, -0.42).applyAxisAngle(Y, this.facing);
      const elbow = v2.copy(arm.from.elbow).lerp(low, t);
      figure.reach(side, at, elbow);
      figure.hang2(hand, fore);
      Figure.hold(side, goal, q0);
      figure.turn[hand].copy(arm.from.turn).slerp(q0, t);
      if (was) {
        [upper, fore, hand].forEach((bone, i) => figure.turn[bone].slerp(was[i], free));
        figure.hang2(fore, upper);
        figure.hang2(hand, fore);
      }
      if (arm.way === "reach" && arm.t >= 1 && arm.done) {
        const { done } = arm;
        arm.done = null;
        done();
      }
    }
    if (down > 0 && arm.way === "free") {
      // Sitting with nothing to do, the hands lie on the thighs.
      const thigh = figure.at[`thigh${side}`];
      const shin = figure.at[`shin${side}`];
      const along = v1.copy(figure.place[shin]).sub(figure.place[thigh]).normalize();
      const at = v0.copy(figure.place[thigh]).lerp(figure.place[shin], 0.5);
      at.y += 0.098;
      const was = [figure.turn[upper].clone(), figure.turn[fore].clone(), figure.turn[hand].clone()];
      const elbow = v2.set(sign * 0.75, -0.4, -0.5).applyAxisAngle(Y, this.facing);
      const back = new Vector3(0, 1, 0);
      const fingers = along.clone().addScaledVector(X.clone().applyAxisAngle(Y, this.facing), -sign * 0.25);
      figure.reach(side, at, elbow);
      figure.hang2(hand, fore);
      Figure.hold(side, { along: fingers, back }, q0);
      figure.turn[hand].copy(q0);
      [upper, fore, hand].forEach((bone, i) => figure.turn[bone].slerp(was[i], 1 - down));
      figure.hang2(fore, upper);
      figure.hang2(hand, fore);
    }
    figure.untwist(side);
    figure.curl(
      side,
      arm.fingers.map((finger) => finger.value),
      arm.thumb.value,
    );
  }

  private turnHead(dt: number, vigour: number) {
    const { figure, head, time } = this;
    const chest = figure.turn[figure.at.chest];
    const goal = this.gaze?.();
    let yaw = drift(time * 0.55, this.seed + 9) * 0.1 * (1 - vigour);
    let pitch = drift(time * 0.5, this.seed + 2) * 0.035;
    let left = 0;
    let down = 0;
    if (goal) {
      const eyes = figure.spot("head", 0, 1.53, 0.08, v0);
      const way = v1.copy(goal).sub(eyes).applyQuaternion(q0.copy(chest).invert());
      left = Math.atan2(way.x, way.z);
      down = -Math.atan2(way.y, Math.hypot(way.x, way.z));
      yaw += left;
      pitch += down;
      // Things right behind them are looked at over the nearer shoulder.
      if (Math.abs(yaw) > 2.4) yaw = Math.sign(yaw) * 1.2;
    } else {
      // The head stays level while the body moves under it.
      const front = v1.copy(Z).applyQuaternion(chest);
      pitch += Math.asin(clamp(front.y, -1, 1)) + 0.04;
      yaw += wrap(this.facing - Math.atan2(front.x, front.z));
    }
    head.yaw.goal = clamp(yaw, -1.25, 1.25);
    head.pitch.goal = clamp(pitch, -0.6, 0.65);
    head.yaw.step(dt);
    head.pitch.step(dt);
    head.tilt.step(dt);
    // The eyes are there before the head, stay on it while the head sways, and go the rest of the way where the neck cannot.
    const soon = catchUp(dt, 0.07);
    this.face.left += ((goal ? clamp(left - head.yaw.value, -0.38, 0.38) : 0) - this.face.left) * soon;
    this.face.down += ((goal ? clamp(down - head.pitch.value, -0.25, 0.42) : 0) - this.face.down) * soon;
    const talk = this.talkUntil > time ? 0.035 * drift(time * 4.2, 2.4) : 0;
    const roll = head.tilt.value - head.yaw.value * 0.06;
    figure.bend("neck", turnOf(head.pitch.value * 0.4 + talk, head.yaw.value * 0.42, roll * 0.5, q0));
    figure.bend("head", turnOf(head.pitch.value * 0.6 + talk, head.yaw.value * 0.58, roll * 0.5, q0));
  }

  private moveFace(dt: number) {
    const { face, time } = this;
    if (time > this.blinkAt + 0.2) this.blinkAt = time + 1.6 + 3.2 * Math.abs(drift(time * 3.1, this.seed + 6));
    const since = time - this.blinkAt;
    const blink = since > 0 && since < 0.17 ? Math.sin((since / 0.17) * Math.PI) ** 0.6 : 0;
    // The upper lids come down with the eyes.
    face.shut = Math.max(blink, clamp(face.down / 0.42) * 0.24);
    face.smile.step(dt);
    face.brow.step(dt);
    const talking = this.talkUntil > time;
    const shape = talking ? clamp(0.42 + 0.5 * Math.sin(time * 17.3) * Math.sin(time * 6.1 + 1) + 0.25 * Math.sin(time * 29)) : 0;
    face.open += (shape - face.open) * catchUp(dt, 0.09);
  }
}

/** A value that runs into its end instead of stopping at it. */
const softEnd = (value: number, end: number, room: number) => {
  const left = end - value;
  if (left > room) return value;
  return end - room * Math.exp(-(room - left) / room) * 1 * clamp(1 - smooth(-room * 1.2, -room * 2.2, left)) - 0;
};

/** A path with its corners rounded off, as many short pieces that know how far along they are. */
const rounded = (path: { x: number; z: number }[]) => {
  const places: { x: number; z: number }[] = [path[0]];
  for (let i = 1; i < path.length - 1; i++) {
    const [a, b, c] = [path[i - 1], path[i], path[i + 1]];
    const before = Math.hypot(b.x - a.x, b.z - a.z);
    const after = Math.hypot(c.x - b.x, c.z - b.z);
    const cut = Math.min(0.55, before * 0.48, after * 0.48);
    const from = { x: b.x + ((a.x - b.x) / before) * cut, z: b.z + ((a.z - b.z) / before) * cut };
    const to = { x: b.x + ((c.x - b.x) / after) * cut, z: b.z + ((c.z - b.z) / after) * cut };
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      const [p, q, r] = [(1 - t) * (1 - t), 2 * t * (1 - t), t * t];
      places.push({ x: from.x * p + b.x * q + to.x * r, z: from.z * p + b.z * q + to.z * r });
    }
  }
  places.push(path[path.length - 1]);
  let far = 0;
  return places.map((place, i) => {
    if (i) far += Math.hypot(place.x - places[i - 1].x, place.z - places[i - 1].z);
    return { ...place, far };
  });
};
