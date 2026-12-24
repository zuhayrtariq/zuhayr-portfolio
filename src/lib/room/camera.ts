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
  /** How much the hand that holds the camera moves. */
  hand?: number;
  /** How much of the sunbeams is seen. Less is better when the camera is in the middle of them. */
  haze?: number;
}

interface Pose {
  eye: Vector3;
  at: Vector3;
  fov: number;
  blur: number;
  sharp: number;
  back: number;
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
  out.hand = shot.hand ?? 1;
  out.haze = shot.haze ?? 1;
  return out;
};

const pose = (): Pose => ({ eye: new Vector3(), at: new Vector3(), fov: 30, blur: 0, sharp: 3, back: 0.6, hand: 1, haze: 1 });

const smoother = (t: number) => t * t * t * (t * (6 * t - 15) + 10);

/** Between two poses: around what is looked at, and not straight through it. */
const blend = (a: Pose, b: Pose, t: number, out: Pose) => {
  out.at.copy(a.at).lerp(b.at, t);
  const [from, to] = [v0.copy(a.eye).sub(a.at), v1.copy(b.eye).sub(b.at)];
  const [ra, rb] = [Math.max(from.length(), 1e-3), Math.max(to.length(), 1e-3)];
  const [ya, yb] = [Math.atan2(from.x, from.z), Math.atan2(to.x, to.z)];
  const [pa, pb] = [Math.asin(clamp(from.y / ra, -1, 1)), Math.asin(clamp(to.y / rb, -1, 1))];
  const r = Math.exp(mix(Math.log(ra), Math.log(rb), t));
  const yaw = ya + wrap(yb - ya) * t;
  const pitch = mix(pa, pb, t);
  out.eye.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(r).add(out.at);
  out.fov = mix(a.fov, b.fov, t);
  out.blur = mix(a.blur, b.blur, t);
  out.sharp = Math.exp(mix(Math.log(a.sharp), Math.log(b.sharp), t));
  out.back = mix(a.back, b.back, t);
  out.hand = mix(a.hand, b.hand, t);
  out.haze = mix(a.haze, b.haze, t);
};

/** How far one may go with the free camera. */
const NEAR = 1.6;
const FAR = 13;

/** Moves the camera from shot to shot, and lets the visitor look around. */
export class Rig {
  /** Whether the visitor steers the camera. */
  free = false;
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
  private readonly pivotNow = new Vector3(0, 0.9, 0);
  private lastTouch = -10;
  private clock = 0;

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

  /** Travels to a shot. */
  go(shot: Shot, seconds = 2): Promise<void> {
    this.done?.();
    Object.assign(this.from, { ...this.now, eye: this.now.eye.clone(), at: this.now.at.clone() });
    this.shot = shot;
    this.t = 0;
    this.time = seconds;
    return new Promise((done) => (this.done = done));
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
      goal.yaw += yaw;
      goal.pitch = clamp(goal.pitch + pitch, 0.06, 1.3);
      return;
    }
    const { look } = this;
    look.yaw.goal = clamp(look.yaw.goal + yaw * 0.6, -0.7, 0.7);
    look.pitch.goal = clamp(look.pitch.goal + pitch * 0.6, -0.3, 0.4);
  }

  zoom(by: number) {
    if (this.free) this.orbit.goal.far = clamp(this.orbit.goal.far * by, NEAR, FAR);
  }

  face(yaw: number, pitch: number, far: number) {
    this.orbit.goal = { yaw: this.orbit.yaw + wrap(yaw - this.orbit.yaw), pitch, far };
  }

  /** The way that the free camera looks, seen from above. */
  get heading() {
    return this.orbit.yaw;
  }

  step(dt: number, time: number) {
    this.clock += dt;
    const { now, camera, look, orbit } = this;
    if (this.free) {
      const k = catchUp(dt, 0.12);
      orbit.yaw += (orbit.goal.yaw - orbit.yaw) * k;
      orbit.pitch += (orbit.goal.pitch - orbit.pitch) * k;
      orbit.far += (orbit.goal.far - orbit.far) * catchUp(dt, 0.2);
      this.pivotNow.lerp(this.pivot, catchUp(dt, 0.45));
      now.at.copy(this.pivotNow);
      now.eye.set(Math.sin(orbit.yaw) * Math.cos(orbit.pitch), Math.sin(orbit.pitch), Math.cos(orbit.yaw) * Math.cos(orbit.pitch)).multiplyScalar(orbit.far).add(now.at);
      now.fov += (30 - now.fov) * catchUp(dt, 0.3);
      now.blur += -now.blur * catchUp(dt, 0.3);
      now.back += (0.5 - now.back) * catchUp(dt, 0.3);
      now.hand = 0;
      now.haze += (1 - now.haze) * catchUp(dt, 0.3);
    } else {
      poseOf(this.shot, this.to);
      if (this.t < 1) {
        this.t = Math.min(1, this.t + dt / this.time);
        blend(this.from, this.to, smoother(this.t), now);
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
    this.apply(time, dt);
    void camera;
  }

  private apply(time: number, dt: number) {
    const { now, camera, look, film, frame } = this;
    // A narrow screen shows as much from side to side as a wide one: partly from further back, partly with a wider view.
    const narrow = Math.max(1, 1.5 / camera.aspect);
    const away = narrow ** (0.92 * now.back);
    const wider = narrow ** (0.92 * (1 - now.back));
    const way = v0.copy(now.eye).sub(now.at);
    const far = way.length() * away;
    const yaw = Math.atan2(way.x, way.z) + (this.free ? 0 : look.yaw.value) + drift(time * 0.21, 3) * 0.012 * now.hand;
    const pitch = clamp(Math.asin(clamp((way.y * away) / far, -1, 1)) + (this.free ? 0 : look.pitch.value) + drift(time * 0.17, 8) * 0.008 * now.hand, -0.35, 1.45);
    camera.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(far).add(now.at);
    if (now.at.y > 0) camera.position.y = Math.max(camera.position.y, 0.05);
    camera.lookAt(now.at);
    camera.near = clamp(far * 0.04, 0.004, 0.1);
    camera.far = 40;
    camera.fov = (2 * Math.atan(Math.tan((now.fov * Math.PI) / 360) * wider) * 180) / Math.PI;
    camera.updateProjectionMatrix();
    frame.x.step(dt);
    frame.y.step(dt);
    camera.projectionMatrix.elements[8] = -frame.x.value;
    camera.projectionMatrix.elements[9] = -frame.y.value;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    film.haze = now.haze;
    film.focus.at = now.sharp * away;
    film.focus.blur = now.blur * smooth(0, 0.02, now.blur) * away;
  }
}

const v0 = new Vector3();
const v1 = new Vector3();
