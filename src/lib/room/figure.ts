import { Matrix4, Quaternion, Vector3 } from "three";

/** A bone as the pack lists it: its name, the bone it hangs from, and where it starts and ends before anything moves. */
export type BoneNote = [name: string, parent: string | null, start: number[], end: number[]];

export type Side = "L" | "R";
export const SIDES: readonly Side[] = ["L", "R"];
export const FINGERS = ["index", "middle", "ring", "little"] as const;

const UP = new Vector3(0, 1, 0);

/** A frame of three directions as a turn: the first along `a`, the second as near to `b` as it can be. */
const frame = (() => {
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

/** The part of a turn that is about an axis. */
const twistAbout = (turn: Quaternion, axis: Vector3, out: Quaternion) => {
  const along = turn.x * axis.x + turn.y * axis.y + turn.z * axis.z;
  out.set(axis.x * along, axis.y * along, axis.z * along, turn.w);
  if (out.lengthSq() < 1e-10) return out.identity();
  out.normalize();
  if (out.w < 0) out.set(-out.x, -out.y, -out.z, -out.w);
  return out;
};

/** How a hand is held: the way its fingers point, and the way its back faces. */
export interface HandTurn {
  along: Vector3;
  back: Vector3;
}

/**
 * The bones of a person. Every turn is in the space that the person stands in, and counts from how they stood when they were
 * modelled, with their arms held out to the sides. So a bone that has not moved has no turn, whichever way it points.
 */
export class Figure {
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

  readonly arm: { upper: number; fore: number };
  readonly leg: { thigh: number; shin: number };

  private readonly q = new Quaternion();
  private readonly r = new Quaternion();
  private readonly a = new Vector3();
  private readonly b = new Vector3();
  private readonly c = new Vector3();
  private readonly d = new Vector3();
  private readonly e = new Vector3();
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
    const long = (from: string, to: string) => this.start[this.at[from]].distanceTo(this.start[this.at[to]]);
    this.arm = { upper: long("armL", "foreL"), fore: long("foreL", "handL") };
    this.leg = { thigh: long("thighL", "shinL"), shin: long("shinL", "footL") };
  }

  /** Puts a bone where its parent carries it. */
  private hang(bone: number) {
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
   * `rest` is the way that the joint pointed when the person was modelled.
   */
  private bendTo(upper: number, lower: number, tip: Vector3, goal: Vector3, towards: Vector3, rest: Vector3) {
    const from = this.place[upper];
    const first = this.start[upper].distanceTo(this.start[lower]);
    const second = this.start[lower].distanceTo(tip);
    const way = this.a.copy(goal).sub(from);
    const asked = way.length();
    // The limb never becomes quite straight, which would make the joint snap.
    const most = (first + second) * 0.999;
    const soft = most * 0.94;
    const far = asked > soft ? soft + (most - soft) * (1 - Math.exp(-(asked - soft) / (most - soft))) : Math.max(asked, Math.abs(first - second) * 1.05 + 0.02);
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

  /** Reaches for a place with the wrist. `towards` is the way that the elbow points. */
  reach(side: Side, goal: Vector3, towards: Vector3) {
    const [arm, fore, hand] = [this.at[`arm${side}`], this.at[`fore${side}`], this.at[`hand${side}`]];
    this.hang(arm);
    return this.bendTo(arm, fore, this.start[hand], goal, towards, REST.elbow);
  }

  /** Stands with the ankle at a place. `towards` is the way that the knee points. */
  stand(side: Side, ankle: Vector3, towards: Vector3) {
    const [thigh, shin, foot] = [this.at[`thigh${side}`], this.at[`shin${side}`], this.at[`foot${side}`]];
    this.hang(thigh);
    return this.bendTo(thigh, shin, this.start[foot], ankle, towards, REST.knee);
  }

  /** Lets an arm hang and swing: `forward` and `out` lift it, `bend` bends the elbow, `inward` turns the forearm across the body. */
  swing(side: Side, forward: number, out: number, bend: number, inward: number) {
    const sign = side === "L" ? 1 : -1;
    const collar = this.turn[this.at[`collar${side}`]];
    const way = this.a.set(sign * Math.sin(out), -Math.cos(out) * Math.cos(forward), Math.cos(out) * Math.sin(forward));
    const front = this.b.set(0, Math.sin(forward), Math.cos(forward));
    const arm = this.at[`arm${side}`];
    const fore = this.at[`fore${side}`];
    this.hang(arm);
    const was = this.c.copy(this.start[fore]).sub(this.start[arm]).normalize();
    frame(was, FORWARD, this.q).invert();
    frame(way, front, this.r);
    this.turn[arm].copy(collar).multiply(this.r).multiply(this.q);
    this.hang(fore);
    // The forearm bends forward from the upper arm, and may cross in front of the body.
    const across = this.d.set(-sign, 0, 0);
    const low = this.e.copy(way).multiplyScalar(Math.cos(bend)).addScaledVector(front, Math.sin(bend) * Math.cos(inward)).addScaledVector(across, Math.sin(bend) * Math.sin(inward)).normalize();
    was.copy(this.start[this.at[`hand${side}`]]).sub(this.start[fore]).normalize();
    frame(was, FORWARD, this.q).invert();
    // What faced forward on the forearm now faces up from it.
    const up = front.multiplyScalar(Math.cos(bend)).addScaledVector(way, -Math.sin(bend));
    frame(low, up, this.r);
    this.turn[fore].copy(collar).multiply(this.r).multiply(this.q);
  }

  /** Turns a hand so that its fingers point along `along` and its back faces `back`. */
  static hold(side: Side, { along, back }: HandTurn, out: Quaternion) {
    const was = new Quaternion();
    frame(REST.along[side], REST.back[side], was).invert();
    return frame(along, back, out).multiply(was);
  }

  /** Shares the turning of the forearm and of the shoulder along the arm, so that the sleeve does not wring. */
  untwist(side: Side) {
    const [collar, arm, armTwist, fore, foreTwist, hand] = [`collar${side}`, `arm${side}`, `armTwist${side}`, `fore${side}`, `foreTwist${side}`, `hand${side}`].map((name) => this.at[name]);
    const axis = this.a.copy(this.start[hand]).sub(this.start[fore]).normalize();
    const between = this.q.copy(this.turn[fore]).invert().multiply(this.turn[hand]);
    twistAbout(between, axis, this.r);
    this.hang(foreTwist);
    this.turn[foreTwist].copy(this.turn[fore]).multiply(share(this.r, 0.62));
    // The upper half of the upper arm takes only part of its turning from the shoulder.
    axis.copy(this.start[fore]).sub(this.start[arm]).normalize();
    between.copy(this.turn[collar]).invert().multiply(this.turn[arm]);
    twistAbout(between, axis, this.r);
    this.hang(armTwist);
    this.turn[armTwist].copy(this.turn[arm]);
    this.turn[arm].multiply(share(this.r.invert(), 0.55));
  }

  /** Curls the fingers: 0 is flat, 1 is a fist. */
  curl(side: Side, amounts: readonly number[], thumb: number, spread = 0) {
    const sign = side === "L" ? 1 : -1;
    // Fingers bend about the axis that runs from the little finger to the thumb.
    const axis = this.b.set(0, 0, 1);
    FINGERS.forEach((name, i) => {
      const amount = amounts[i];
      this.q.setFromAxisAngle(axis, -sign * amount * 1.35);
      this.r.setFromAxisAngle(this.c.copy(REST.back[side]), sign * spread * (1.5 - i) * 0.12);
      this.bend(`${name}1${side}`, this.r.multiply(this.q));
      this.bend(`${name}2${side}`, this.q.setFromAxisAngle(axis, -sign * amount * 1.6));
    });
    // The thumb closes across the palm.
    const inward = this.c.copy(REST.along[side]);
    this.q.setFromAxisAngle(inward, sign * thumb * 0.75);
    this.r.setFromAxisAngle(axis, -sign * thumb * 0.35);
    this.bend(`thumb1${side}`, this.q.multiply(this.r));
    this.r.setFromAxisAngle(this.d.copy(REST.back[side]), sign * thumb * 0.6);
    this.bend(`thumb2${side}`, this.r);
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

const none = new Quaternion();
/** A part of a turn. */
const share = (turn: Quaternion, part: number) => none.identity().slerp(turn, part);

const FORWARD = new Vector3(0, 0, 1);
const slope = (47 / 180) * Math.PI;
/** How the limbs were held when the people were modelled. See scripts/room/people.py. */
const REST = {
  elbow: new Vector3(0, 0, -1),
  knee: new Vector3(0, 0, 1),
  along: { L: new Vector3(Math.cos(slope), -Math.sin(slope), 0), R: new Vector3(-Math.cos(slope), -Math.sin(slope), 0) },
  back: { L: new Vector3(Math.sin(slope), Math.cos(slope), 0), R: new Vector3(-Math.sin(slope), Math.cos(slope), 0) },
} as const;
