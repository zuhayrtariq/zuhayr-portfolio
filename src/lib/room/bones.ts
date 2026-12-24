import { Matrix4, Quaternion, Vector3 } from "three";

/** A bone as the pack lists it: its name, the bone it hangs from, and where it starts and ends before anything moves. */
export type BoneNote = [name: string, parent: string | null, start: number[], end: number[]];

const UP = new Vector3(0, 1, 0);

/** A frame of three directions as a turn: the first along `a`, the second as near to `b` as it can be. */
export const frame = (() => {
  const x = new Vector3();
  const y = new Vector3();
  const z = new Vector3();
  const matrix = new Matrix4();
  return (a: Vector3, b: Vector3, out: Quaternion) => {
    x.copy(a).normalize();
    z.crossVectors(x, b);
    if (z.lengthSq() < 1e-10) z.crossVectors(x, Math.abs(x.y) < 0.9 ? UP : new Vector3(1, 0, 0));
    z.normalize();
    y.crossVectors(z, x);
    return out.setFromRotationMatrix(matrix.makeBasis(x, y, z));
  };
})();

/**
 * The bones of somebody who moves. Every turn is in the space that they stand in, and counts from how they stood when they were
 * modelled. So a bone that has not moved has no turn, whichever way it points.
 */
export class Bones {
  readonly names: string[];
  readonly at: Record<string, number>;
  readonly parents: number[];
  /** Where each bone starts and ends before it moves. */
  readonly start: Vector3[];
  readonly end: Vector3[];
  /** Where each bone starts now, and how it is turned. */
  readonly place: Vector3[];
  readonly turn: Quaternion[];
  /** For the shader: three rows for each bone. */
  readonly rows: Float32Array;

  protected readonly q = new Quaternion();
  protected readonly r = new Quaternion();
  protected readonly a = new Vector3();
  protected readonly b = new Vector3();
  protected readonly c = new Vector3();
  protected readonly d = new Vector3();
  protected readonly e = new Vector3();
  private readonly h = new Vector3();

  constructor(bones: BoneNote[]) {
    this.names = bones.map(([name]) => name);
    this.at = Object.fromEntries(this.names.map((name, i) => [name, i]));
    this.parents = bones.map(([, parent]) => (parent ? this.at[parent] : -1));
    this.start = bones.map(([, , start]) => new Vector3(...start));
    this.end = bones.map(([, , , end]) => new Vector3(...end));
    this.place = this.start.map((start) => start.clone());
    this.turn = bones.map(() => new Quaternion());
    this.rows = new Float32Array(bones.length * 12);
  }

  /** How far it is from the start of one bone to the start of another, before anything moves. */
  protected long(from: string, to: string) {
    return this.start[this.at[from]].distanceTo(this.start[this.at[to]]);
  }

  /** Puts a bone where its parent carries it. */
  protected hang(bone: number) {
    const parent = this.parents[bone];
    this.h.copy(this.start[bone]).sub(this.start[parent]).applyQuaternion(this.turn[parent]);
    this.place[bone].copy(this.place[parent]).add(this.h);
  }

  /** Puts a bone at the end of another one that it may not hang from. */
  hang2(bone: number, from: number) {
    this.h.copy(this.start[bone]).sub(this.start[from]).applyQuaternion(this.turn[from]);
    this.place[bone].copy(this.place[from]).add(this.h);
  }

  /** Turns a bone against its parent. */
  bend(name: string, by: Quaternion) {
    const bone = this.at[name];
    this.hang(bone);
    this.turn[bone].copy(this.turn[this.parents[bone]]).multiply(by);
  }

  /** Lets a bone follow its parent without a turn of its own. */
  follow(name: string) {
    const bone = this.at[name];
    this.hang(bone);
    this.turn[bone].copy(this.turn[this.parents[bone]]);
  }

  root(place: Vector3, turn: Quaternion) {
    const hips = this.at.hips;
    this.turn[hips].copy(turn);
    this.place[hips].copy(place);
  }

  /** The place that a point of the body, as modelled, has now. */
  spot(bone: string, x: number, y: number, z: number, out = new Vector3()) {
    const i = this.at[bone];
    return out.set(x, y, z).sub(this.start[i]).applyQuaternion(this.turn[i]).add(this.place[i]);
  }

  /**
   * Bends a limb of two bones so that it ends at `goal`, with its joint towards `towards`. Returns how far the goal stays out of reach.
   * `rest` is the way that the joint pointed when they were modelled.
   */
  protected bendTo(upper: number, lower: number, tip: Vector3, goal: Vector3, towards: Vector3, rest: Vector3) {
    const from = this.place[upper];
    const first = this.start[upper].distanceTo(this.start[lower]);
    const second = this.start[lower].distanceTo(tip);
    const way = this.a.copy(goal).sub(from);
    const asked = way.length();
    // The limb never becomes quite straight, which would make the joint snap.
    const most = (first + second) * 0.999;
    const soft = most * 0.94;
    const far = asked > soft ? soft + (most - soft) * (1 - Math.exp(-(asked - soft) / (most - soft))) : Math.max(asked, Math.abs(first - second) * 1.05 + (first + second) * 0.04);
    way.normalize();
    const side = this.b.copy(towards).addScaledVector(way, -towards.dot(way)).normalize();
    const angle = Math.acos(Math.min(1, Math.max(-1, (first * first + far * far - second * second) / (2 * first * far))));
    const joint = this.c.copy(way).multiplyScalar(Math.cos(angle)).addScaledVector(side, Math.sin(angle));
    // The upper bone: from how it pointed when modelled to how it points now, with the joint's side kept.
    const was = this.d.copy(this.start[lower]).sub(this.start[upper]).normalize();
    frame(was, rest, this.q).invert();
    frame(joint, side, this.r);
    this.turn[upper].copy(this.r).multiply(this.q);
    this.place[lower].copy(from).addScaledVector(joint, first);
    const end = this.e.copy(from).addScaledVector(way, far);
    const now = this.c.copy(end).sub(this.place[lower]).normalize();
    was.copy(tip).sub(this.start[lower]).normalize();
    frame(was, rest, this.q).invert();
    frame(now, side, this.r);
    this.turn[lower].copy(this.r).multiply(this.q);
    return asked - far;
  }

  /** Writes the bones for the shader. */
  write() {
    const { rows } = this;
    for (let i = 0; i < this.names.length; i++) {
      const { x, y, z, w } = this.turn[i];
      const start = this.start[i];
      const place = this.place[i];
      const m00 = 1 - 2 * (y * y + z * z);
      const m01 = 2 * (x * y - w * z);
      const m02 = 2 * (x * z + w * y);
      const m10 = 2 * (x * y + w * z);
      const m11 = 1 - 2 * (x * x + z * z);
      const m12 = 2 * (y * z - w * x);
      const m20 = 2 * (x * z - w * y);
      const m21 = 2 * (y * z + w * x);
      const m22 = 1 - 2 * (x * x + y * y);
      const j = i * 12;
      rows[j] = m00;
      rows[j + 1] = m01;
      rows[j + 2] = m02;
      rows[j + 3] = place.x - (m00 * start.x + m01 * start.y + m02 * start.z);
      rows[j + 4] = m10;
      rows[j + 5] = m11;
      rows[j + 6] = m12;
      rows[j + 7] = place.y - (m10 * start.x + m11 * start.y + m12 * start.z);
      rows[j + 8] = m20;
      rows[j + 9] = m21;
      rows[j + 10] = m22;
      rows[j + 11] = place.z - (m20 * start.x + m21 * start.y + m22 * start.z);
    }
  }
}
