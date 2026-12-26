import { clamp } from "./numbers";
import type { RoomPack } from "./types";

export interface Spot {
  x: number;
  z: number;
}

/** How much room somebody needs around them. */
const BODY = 0.2;

/** Knows where the furniture stands, and finds a way around it. */
export class Floor {
  private readonly wide: number;
  private readonly deep: number;
  private readonly cell: number;
  private readonly low: [number, number];
  /** How far each square is from the nearest thing, in metres. */
  private room: Float32Array;
  /** 1 where something stands. */
  private readonly taken: Uint8Array;

  constructor(pack: RoomPack) {
    const { cell, low, count } = pack.about.walk;
    [this.wide, this.deep] = count;
    this.cell = cell;
    this.low = low;
    this.taken = Uint8Array.from(pack.whole("walk"));
    this.room = this.measure(this.taken);
  }

  /** Puts something small on the floor that was not there when the room was made. */
  block(spot: Spot, r: number) {
    for (let i = 0; i < this.taken.length; i++) {
      const at = this.middle(i % this.wide, Math.floor(i / this.wide));
      if (Math.hypot(at.x - spot.x, at.z - spot.z) < r) this.taken[i] = 1;
    }
    this.room = this.measure(this.taken);
  }

  /** Two sweeps over the floor find the distance to the nearest taken square, closely enough. */
  private measure(taken: ArrayLike<number>) {
    const { wide, deep, cell } = this;
    const out = new Float32Array(wide * deep);
    for (let i = 0; i < out.length; i++) {
      const [x, z] = [i % wide, Math.floor(i / wide)];
      out[i] = taken[i] ? 0 : (Math.min(x, z, wide - 1 - x, deep - 1 - z) + 0.5) * cell;
    }
    const near = (i: number, x: number, z: number, dx: number, dz: number) => {
      const [a, b] = [x + dx, z + dz];
      if (a < 0 || b < 0 || a >= wide || b >= deep) return;
      out[i] = Math.min(out[i], out[b * wide + a] + Math.hypot(dx, dz) * cell);
    };
    for (let z = 0; z < deep; z++) for (let x = 0; x < wide; x++) for (const [dx, dz] of [[-1, 0], [0, -1], [-1, -1], [1, -1]]) near(z * wide + x, x, z, dx, dz);
    for (let z = deep - 1; z >= 0; z--) for (let x = wide - 1; x >= 0; x--) for (const [dx, dz] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) near(z * wide + x, x, z, dx, dz);
    return out;
  }

  private square({ x, z }: Spot) {
    return [clamp(Math.floor((x - this.low[0]) / this.cell), 0, this.wide - 1), clamp(Math.floor((z - this.low[1]) / this.cell), 0, this.deep - 1)];
  }

  private middle(x: number, z: number): Spot {
    return { x: this.low[0] + (x + 0.5) * this.cell, z: this.low[1] + (z + 0.5) * this.cell };
  }

  /** How far a place is from the nearest thing. */
  clear(spot: Spot) {
    const [x, z] = this.square(spot);
    return this.room[z * this.wide + x];
  }

  /** The nearest place where somebody can stand. */
  nearest(spot: Spot): Spot {
    if (this.clear(spot) >= BODY) return spot;
    let best = spot;
    let least = Infinity;
    for (let z = 0; z < this.deep; z++)
      for (let x = 0; x < this.wide; x++) {
        if (this.room[z * this.wide + x] < BODY + 0.02) continue;
        const at = this.middle(x, z);
        const far = Math.hypot(at.x - spot.x, at.z - spot.z);
        if (far < least) [best, least] = [at, far];
      }
    return best;
  }

  /** Whether one can go straight from one place to another. */
  private straight(a: Spot, b: Spot, room: number, others: (Spot & { r: number })[]) {
    const long = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.ceil(long / (this.cell * 0.7));
    for (let i = 1; i < steps; i++) {
      const at = { x: a.x + ((b.x - a.x) * i) / steps, z: a.z + ((b.z - a.z) * i) / steps };
      if (this.clear(at) < room) return false;
      if (others.some((other) => Math.hypot(at.x - other.x, at.z - other.z) < other.r)) return false;
    }
    return true;
  }

  /** The places to walk through, without the first one. */
  way(from: Spot, to: Spot, others: (Spot & { r: number })[] = []): Spot[] {
    if (this.straight(from, to, BODY, others)) return [to];
    const { wide, deep, room } = this;
    const [sx, sz] = this.square(from);
    const [ex, ez] = this.square(to);
    // Doubles, because a rounded cost would look dearer than itself and be worked out again for ever.
    const cost = new Float64Array(wide * deep).fill(Infinity);
    const done = new Uint8Array(wide * deep);
    const back = new Int32Array(wide * deep).fill(-1);
    const heap: [number, number][] = [];
    const push = (value: number, i: number) => {
      heap.push([value, i]);
      for (let n = heap.length - 1; n > 0; ) {
        const up = (n - 1) >> 1;
        if (heap[up][0] <= heap[n][0]) break;
        [heap[up], heap[n]] = [heap[n], heap[up]];
        n = up;
      }
    };
    const pop = () => {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length && last) {
        heap[0] = last;
        for (let n = 0; ; ) {
          let least = n;
          for (const child of [2 * n + 1, 2 * n + 2]) if (child < heap.length && heap[child][0] < heap[least][0]) least = child;
          if (least === n) break;
          [heap[least], heap[n]] = [heap[n], heap[least]];
          n = least;
        }
      }
      return top;
    };
    const start = sz * wide + sx;
    const end = ez * wide + ex;
    cost[start] = 0;
    push(0, start);
    while (heap.length) {
      const [, i] = pop();
      if (i === end) break;
      if (done[i]) continue;
      done[i] = 1;
      const [x, z] = [i % wide, Math.floor(i / wide)];
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dz) continue;
          const [a, b] = [x + dx, z + dz];
          if (a < 0 || b < 0 || a >= wide || b >= deep) continue;
          const j = b * wide + a;
          // Close to things it is slower, and through them only when there is no other way out.
          const tight = Math.max(0, 0.36 - room[j]) * 5 + (room[j] < BODY * 0.8 ? 30 : 0);
          const at = this.middle(a, b);
          const crowd = others.some((other) => Math.hypot(at.x - other.x, at.z - other.z) < other.r) ? 30 : 0;
          const next = cost[i] + Math.hypot(dx, dz) * (1 + tight + crowd);
          if (next >= cost[j]) continue;
          cost[j] = next;
          back[j] = i;
          push(next + Math.hypot(a - ex, b - ez), j);
        }
    }
    const places: Spot[] = [to];
    for (let i = back[end]; i >= 0 && i !== start; i = back[i]) places.push(this.middle(i % wide, Math.floor(i / wide)));
    places.push(from);
    places.reverse();
    // Only the corners that are needed stay.
    const out: Spot[] = [];
    let at = 0;
    while (at < places.length - 1) {
      let next = places.length - 1;
      while (next > at + 1 && !this.straight(places[at], places[next], BODY * 0.92, others)) next--;
      out.push(places[next]);
      at = next;
    }
    return out;
  }
}
