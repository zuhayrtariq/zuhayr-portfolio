export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** From 0 to 1 between two values, with a soft start and end. */
export const smooth = (low: number, high: number, value: number) => {
  const t = clamp((value - low) / (high - low));
  return t * t * (3 - 2 * t);
};
/** The same with a softer start and end. */
export const ease = (t: number) => {
  const c = clamp(t);
  return c * c * c * (c * (c * 6 - 15) + 10);
};
/** How far to go towards a goal in a step of `dt` seconds, for something that covers most of the way in `time` seconds. */
export const catchUp = (dt: number, time: number) => 1 - Math.exp((-3 * dt) / time);
/** An angle brought between -π and π. */
export const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** A value that follows a goal like a weight on a damped spring. */
export class Spring {
  value: number;
  goal: number;
  private speed = 0;

  constructor(
    start: number,
    private readonly time = 0.35,
  ) {
    this.value = this.goal = start;
  }

  set(value: number) {
    this.value = this.goal = value;
    this.speed = 0;
  }

  step(dt: number, time = this.time) {
    const w = 4.6 / time;
    const x = this.value - this.goal;
    const e = Math.exp(-w * dt);
    const c = this.speed + w * x;
    this.value = this.goal + (x + c * dt) * e;
    this.speed = (this.speed - w * c * dt) * e;
    return this.value;
  }
}

/** Slow, smooth noise between -1 and 1, the same each time for the same seed. */
export const drift = (time: number, seed: number) =>
  (Math.sin(time * 0.71 + seed * 12.9) + Math.sin(time * 1.13 + seed * 4.1) * 0.6 + Math.sin(time * 1.93 + seed * 7.7) * 0.3) / 1.9;

/** Numbers between 0 and 1 without a pattern, the same each time for the same seed. */
export const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
