import { Vector3, type PerspectiveCamera } from "three";
import type { Film } from "./film";
import { catchUp, clamp, drift, mix, smooth, Spring, wrap } from "./numbers";

type Place = Vector3 | (() => Vector3);

/** Where the camera stands, what it looks at, and how. */
export interface Shot {
  eye: Place;
  at: Place;
  /** How wide it sees, in degrees from top to bottom on a screen that is one and a half times as wide as it is high. */
  fov: number;
  /** How much of what is nearer or further away blurs. */
  blur?: number;
  /** What is sharp, if it is not what the camera looks at. */
  sharp?: Place;
  /** How far the camera steps back on a narrow screen, from 0 to 1. The rest is done with a wider view. */
  back?: number;
  /** How much of the sides may be lost on a narrow screen, from 0 to 1. */
  crop?: number;
  /** How much the hand that holds the camera moves. */
  hand?: number;
  /** How much of the sunbeams is seen. Less is better when the camera is in the middle of them. */
  haze?: number;
}

/** Where the free camera is: around what it looks at, above it, and how far away. */
export interface Orbit {
  yaw: number;
  pitch: number;
  far: number;
}

/** Something that the camera must not fly through: a round column between two heights. */
export interface Solid {
  x: number;
  z: number;
  r: number;
  low: number;
  high: number;
  /** Whether it would fill the picture if it were right in front of the camera, and must not be there either. */
  fills?: boolean;
}

interface Pose {
  eye: Vector3;
  at: Vector3;
  fov: number;
  blur: number;
  sharp: number;
  back: number;
  crop: number;
  hand: number;
  haze: number;
}

const of = (place: Place) => (place instanceof Vector3 ? place : place());

const poseOf = (shot: Shot, out: Pose): Pose => {
  out.eye.copy(of(shot.eye));
  out.at.copy(of(shot.at));
  out.fov = shot.fov;
  out.blur = shot.blur ?? 0;
  out.sharp = out.eye.distanceTo(of(shot.sharp ?? shot.at));
  out.back = shot.back ?? 0.6;
  out.crop = shot.crop ?? 0.22;
  out.hand = shot.hand ?? 1;
  out.haze = shot.haze ?? 1;
  return out;
};

const pose = (): Pose => ({ eye: new Vector3(), at: new Vector3(), fov: 30, blur: 0, sharp: 3, back: 0.6, crop: 0, hand: 1, haze: 1 });

const smoother = (t: number) => t * t * t * (t * (6 * t - 15) + 10);

/** Between two poses: around what is looked at, and not straight through it. `dip` is how much closer the camera comes half way. */
const blend = (a: Pose, b: Pose, t: number, out: Pose, dip = 0) => {
  out.at.copy(a.at).lerp(b.at, t);
  const [from, to] = [v0.copy(a.eye).sub(a.at), v1.copy(b.eye).sub(b.at)];
  const [ra, rb] = [Math.max(from.length(), 1e-3), Math.max(to.length(), 1e-3)];
  const [ya, yb] = [Math.atan2(from.x, from.z), Math.atan2(to.x, to.z)];
  const [pa, pb] = [Math.asin(clamp(from.y / ra, -1, 1)), Math.asin(clamp(to.y / rb, -1, 1))];
  const near = 1 - dip * 4 * t * (1 - t);
  const r = Math.exp(mix(Math.log(ra), Math.log(rb), t)) * near;
  const yaw = ya + wrap(yb - ya) * t;
  const pitch = mix(pa, pb, t);
  out.eye.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(r).add(out.at);
  out.fov = mix(a.fov, b.fov, t) / Math.sqrt(near);
  out.blur = mix(a.blur, b.blur, t);
  out.sharp = Math.exp(mix(Math.log(a.sharp), Math.log(b.sharp), t)) * near;
  out.back = mix(a.back, b.back, t);
  out.crop = mix(a.crop, b.crop, t);
  out.hand = mix(a.hand, b.hand, t);
  out.haze = mix(a.haze, b.haze, t);
};

export const inside = ({ x, z, r, low, high }: Solid, p: Vector3) => p.y > low && p.y < high && Math.hypot(p.x - x, p.z - z) < r;

/** What counts as right in front of the camera, in metres. */
const CLOSE = [0, 0.1, 0.2, 0.3];

/** How much closer the camera may come half way, to pass in front of a person. From far away it does not. */
const DIPS = [0, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7];
const FAR_AWAY = 2.6;

/** How far one may go with the free camera. */
const NEAR = 1.8;
const FAR = 13;

/** The free part of the room: how far the camera may step back in it on a narrow screen. Behind that are the desk and the walls. */
const FLOOR = { low: new Vector3(-2.45, 0.1, -1.3), high: new Vector3(2.45, 2.75, 2.3) };

/** Moves the camera from shot to shot, and lets the visitor look around. */
export class Rig {
  /** Whether the visitor steers the camera. */
  free = false;
  /** Whether to show the next shot at once instead of flying there, for people who asked for less motion. */
  still = false;
  /** What the free camera turns around. */
  readonly pivot = new Vector3(0, 0.9, 0);
  /** Where the middle of the picture goes, so that a panel does not cover it: from -1 to 1. */
  readonly frame = { x: new Spring(0, 0.9), y: new Spring(0, 0.9) };
  private readonly now = pose();
  private readonly from = pose();
  private readonly to = pose();
  private shot: Shot;
  private t = 1;
  private time = 1;
  private done: (() => void) | null = null;
  /** What the visitor adds with the pointer. */
  private readonly look = { yaw: new Spring(0, 0.35), pitch: new Spring(0, 0.35) };
  private readonly orbit = { yaw: 0.72, pitch: 0.42, far: 9.6, goal: { yaw: 0.72, pitch: 0.42, far: 9.6 } };
  /** How long the free camera takes to get to where it is sent. A hand on it makes it quick. */
  private calm = 0.12;
  private readonly pivotNow = new Vector3(0, 0.9, 0);
  private lastTouch = -10;
  private clock = 0;
  /** What stands in the room at the moment. */
  solids: () => Solid[] = () => [];
  /** The people. The camera looks over their shoulders, and goes from one shoulder to the other in front of the face. */
  people: () => Solid[] = () => [];
  private dip = 0;
  private readonly test = pose();
  /** How much of the sides the free camera may lose on a narrow screen, so that a single thing is large enough there. */
  near = 0;
  /** Whether the walls hold the camera, from 0 to 1: they step aside for the free camera. */
  private walls = 1;

  constructor(
    private readonly camera: PerspectiveCamera,
    private readonly film: Film,
    first: Shot,
  ) {
    this.shot = first;
    poseOf(first, this.now);
  }

  /** Jumps to a shot. */
  cut(shot: Shot) {
    this.done?.();
    this.done = null;
    this.shot = shot;
    this.t = 1;
    poseOf(shot, this.now);
  }

  /**
   * Travels to a shot, in front of a person who is in the way. If something else is, the new picture comes up through the
   * old one instead.
   */
  go(shot: Shot, seconds = 2): Promise<void> {
    this.done?.();
    const { from, to, now } = this;
    Object.assign(from, { ...now, eye: from.eye.copy(now.eye), at: from.at.copy(now.at) });
    this.shot = shot;
    this.t = 0;
    this.time = seconds;
    poseOf(shot, to);
    const solids = this.solids();
    const all = [...solids, ...this.people()];
    const dips = from.eye.distanceTo(from.at) + to.eye.distanceTo(to.at) < FAR_AWAY ? DIPS : [0];
    const dip = this.still || this.blocked(solids) ? undefined : dips.find((dip) => !this.blocked(all, dip));
    this.dip = dip ?? 0;
    if (dip === undefined) {
      this.film.hold();
      Object.assign(from, { ...to, eye: from.eye.copy(to.eye).sub(to.at).multiplyScalar(this.still ? 1 : 1.07).add(to.at), at: from.at.copy(to.at) });
      Object.assign(now, { ...from, eye: now.eye.copy(from.eye), at: now.at.copy(from.at) });
    }
    return new Promise((done) => (this.done = done));
  }

  /**
   * A narrow screen shows nearly as much from side to side as a wide one. The camera does this partly from further
   * back, and partly it sees wider: by how much each.
   */
  private narrow({ eye, at, back, crop }: Pose) {
    const more = Math.max(1, (1.5 * (1 - crop)) / this.camera.aspect) ** 0.92;
    const wish = more ** back;
    let room = wish;
    let outside = 0;
    for (const axis of AXES) {
      const way = eye[axis] - at[axis];
      if (Math.abs(way) < 0.01) continue;
      const edge = way > 0 ? FLOOR.high[axis] : FLOOR.low[axis];
      room = Math.min(room, Math.max(1, (edge - at[axis]) / way));
      outside = Math.max(outside, (eye[axis] - edge) * Math.sign(way));
    }
    const away = mix(wish, room, this.walls * (1 - smooth(0.6, 2, outside)));
    return { away, wider: more / away };
  }

  /** Whether the way to the next shot goes through something. What is in the way at either end does not count. */
  private blocked(solids: Solid[], dip = 0) {
    const { from, to, test } = this;
    const place = (t: number) => {
      blend(from, to, t, test, dip);
      return v2.copy(test.eye).sub(test.at).multiplyScalar(this.narrow(test).away).add(test.at);
    };
    const meets = (solid: Solid, eye: Vector3) => (solid.fills ? CLOSE.some((far) => inside(solid, v3.copy(test.at).sub(eye).setLength(far).add(eye))) : inside(solid, eye));
    const ways = solids.filter((solid) => !meets(solid, place(0)) && !meets(solid, place(1)));
    for (let i = 1; i < 32 && ways.length; i++) {
      const p = place(smoother(i / 32));
      if (ways.some((solid) => meets(solid, p))) return true;
    }
    return false;
  }

  /** The visitor takes the camera: it stays where it is, and turns around `pivot` from then on. */
  take(pivot: Vector3) {
    this.free = true;
    this.pivot.copy(pivot);
    this.pivotNow.copy(this.now.at);
    const way = v0.copy(this.now.eye).sub(this.now.at);
    const far = way.length();
    Object.assign(this.orbit, { yaw: Math.atan2(way.x, way.z), pitch: Math.asin(clamp(way.y / far, -1, 1)), far });
    this.orbit.goal = { yaw: this.orbit.yaw, pitch: clamp(this.orbit.pitch, 0.1, 1.2), far: clamp(far, 3.4, FAR) };
  }

  give() {
    this.free = false;
  }

  /** Turns the view, in radians. */
  turn(yaw: number, pitch: number) {
    this.lastTouch = this.clock;
    if (this.free) {
      const { goal } = this.orbit;
      this.calm = 0.12;
      goal.yaw += yaw;
      goal.pitch = clamp(goal.pitch + pitch, 0.06, 1.3);
      return;
    }
    const { look } = this;
    look.yaw.goal = clamp(look.yaw.goal + yaw * 0.6, -0.7, 0.7);
    look.pitch.goal = clamp(look.pitch.goal + pitch * 0.6, -0.3, 0.4);
  }

  zoom(by: number) {
    if (!this.free) return;
    this.calm = 0.14;
    // Something small may have brought the camera closer than one can go by oneself. It stays there until one steps back.
    this.orbit.goal.far = clamp(this.orbit.goal.far * by, Math.min(NEAR, this.orbit.goal.far), FAR);
  }

  /** Turns the free camera to a place around its middle. */
  face({ yaw, pitch, far }: Orbit) {
    this.orbit.goal = { yaw: this.orbit.yaw + wrap(yaw - this.orbit.yaw), pitch, far };
    this.calm = 0.75;
  }

  /** The side from which the free camera looks, seen from above. */
  get heading() {
    return this.orbit.yaw;
  }

  get distance() {
    return this.orbit.goal.far;
  }

  step(dt: number, time: number) {
    this.clock += dt;
    const { now, look, orbit } = this;
    if (this.free) {
      const k = catchUp(dt, this.calm);
      orbit.yaw += (orbit.goal.yaw - orbit.yaw) * k;
      orbit.pitch += (orbit.goal.pitch - orbit.pitch) * k;
      orbit.far += (orbit.goal.far - orbit.far) * k;
      this.pivotNow.lerp(this.pivot, catchUp(dt, 0.45));
      now.at.copy(this.pivotNow);
      now.eye.set(Math.sin(orbit.yaw) * Math.cos(orbit.pitch), Math.sin(orbit.pitch), Math.cos(orbit.yaw) * Math.cos(orbit.pitch)).multiplyScalar(orbit.far).add(now.at);
      now.fov += (30 - now.fov) * catchUp(dt, 0.3);
      now.blur += -now.blur * catchUp(dt, 0.3);
      now.back += (0.5 - now.back) * catchUp(dt, 0.3);
      now.crop += (this.near - now.crop) * catchUp(dt, 0.3);
      now.hand = 0;
      // Close to something, the beams of the sun would lie over it like fog.
      now.haze += (mix(0.35, 1, smooth(3, 7, orbit.far)) - now.haze) * catchUp(dt, 0.3);
    } else {
      poseOf(this.shot, this.to);
      if (this.t < 1) {
        this.t = Math.min(1, this.t + dt / this.time);
        blend(this.from, this.to, smoother(this.t), now, this.dip);
        if (this.t >= 1) {
          const { done } = this;
          this.done = null;
          done?.();
        }
      } else blend(this.to, this.to, 1, now);
      // Left alone, the view goes back to where the shot wants it.
      if (this.clock - this.lastTouch > 1.6) look.yaw.goal = look.pitch.goal = 0;
    }
    look.yaw.step(dt);
    look.pitch.step(dt);
    if (this.film.held > 0) this.film.held = Math.max(0, this.film.held - dt / 0.75);
    this.apply(time, dt);
  }

  /** Sets the camera up for one picture of a shot, without the visitor's hand on it and with nothing beside it. The next step puts it back. */
  once(shot: Shot) {
    this.aim(poseOf(shot, this.test), this.clock, true);
  }

  private apply(time: number, dt: number) {
    this.walls += ((this.free ? 0 : 1) - this.walls) * catchUp(dt, 0.3);
    this.frame.x.step(dt);
    this.frame.y.step(dt);
    this.aim(this.now, time);
  }

  private aim(now: Pose, time: number, alone = false) {
    const { camera, look, film, frame } = this;
    const steered = !this.free && !alone;
    const { away, wider } = this.narrow(now);
    const way = v0.copy(now.eye).sub(now.at);
    const far = way.length() * away;
    const hand = this.still ? 0 : now.hand;
    const yaw = Math.atan2(way.x, way.z) + (steered ? look.yaw.value : 0) + drift(time * 0.21, 3) * 0.012 * hand;
    const pitch = clamp(Math.asin(clamp((way.y * away) / far, -1, 1)) + (steered ? look.pitch.value : 0) + drift(time * 0.17, 8) * 0.008 * hand, -0.35, 1.45);
    camera.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(far).add(now.at);
    if (now.at.y > 0) camera.position.y = Math.max(camera.position.y, 0.05);
    camera.lookAt(now.at);
    camera.near = clamp(far * 0.04, 0.004, 0.1);
    camera.far = Math.max(40, far + 14);
    camera.fov = (2 * Math.atan(Math.tan((now.fov * Math.PI) / 360) * wider) * 180) / Math.PI;
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = alone ? 0 : -frame.x.value;
    camera.projectionMatrix.elements[9] = alone ? 0 : -frame.y.value;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    film.haze = now.haze;
    film.focus.at = now.sharp * away;
    film.focus.blur = now.blur * smooth(0, 0.02, now.blur) * away;
  }
}

const AXES = ["x", "y", "z"] as const;
const v0 = new Vector3();
const v1 = new Vector3();
const v2 = new Vector3();
const v3 = new Vector3();
