import { Quaternion, Vector3 } from "three";
import { Bones, frame, type BoneNote } from "./bones";

export type Side = "L" | "R";
export const SIDES: readonly Side[] = ["L", "R"];
export const FINGERS = ["index", "middle", "ring", "little"] as const;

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

/** The bones of a person, modelled with their arms held out to the sides. */
export class Figure extends Bones {
  readonly arm: { upper: number; fore: number };
  readonly leg: { thigh: number; shin: number };

  constructor(bones: BoneNote[]) {
    super(bones);
    const long = (from: string, to: string) => this.long(from, to);
    this.arm = { upper: long("armL", "foreL"), fore: long("foreL", "handL") };
    this.leg = { thigh: long("thighL", "shinL"), shin: long("shinL", "footL") };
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

  /** The place in front of the palm, for something that lies in the hand: how far from the wrist, and how far from the palm. */
  palm(side: Side, far: number, off: number, out = new Vector3()) {
    const { x, y, z } = this.start[this.at[`hand${side}`]];
    const [along, back] = [REST.along[side], REST.back[side]];
    return this.spot(`hand${side}`, x + along.x * far - back.x * off, y + along.y * far - back.y * off, z, out);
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
