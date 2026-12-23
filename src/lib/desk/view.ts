import { MathUtils, Matrix4, Quaternion, Vector3, type Mesh, type PerspectiveCamera } from "three";

/** Everything is framed as if through a lens this wide, over a stage `unit` pixels tall. */
const LENS = 26;
const HALF = Math.tan((LENS / 2) * MathUtils.DEG2RAD);

/** One place to look from: what is in the middle, from which side, how high, how far, and where on the page it goes. */
export interface Pose {
  target: Vector3;
  yaw: number;
  pitch: number;
  distance: number;
  /** The place on the page of what is in the middle, from 0 to 1. */
  x: number;
  y: number;
}

export interface Stage {
  width: number;
  height: number;
  /** Fixes the size of the desk, for drawing the still picture. */
  unit?: number;
}

export const isNarrow = ({ width, height }: Stage) => width < 900 || width / height < 1.1;

/** The opening view. The still picture shown before the scene has loaded is drawn from here too, so the two line up. */
export const opening = (stage: Stage): Pose => ({
  target: new Vector3(0, 1.2, 0),
  yaw: -24,
  pitch: 19,
  distance: 45,
  ...(stage.unit ? { x: 0.5, y: 0.42 } : isNarrow(stage) ? { x: 0.56, y: 0.76 } : { x: 0.765, y: 0.585 }),
});

/** Pixels to a lens-height at distance 1. The desk grows with the window, up to where it would run into the words. */
export const unitOf = (stage: Stage) =>
  stage.unit ??
  (isNarrow(stage) ? Math.min(stage.width * 1.42, stage.height * 0.72) : Math.min(stage.height * 1.06, stage.width * 0.64));

const place = new Vector3();
const turn = new Quaternion();
const size = new Vector3();

/** Straight in front of one screen, a little to its side. */
export const facing = (screen: Mesh, stage: Stage): Pose => {
  screen.updateWorldMatrix(true, false);
  (screen.matrixWorld as Matrix4).decompose(place, turn, size);
  const front = new Vector3(0, 0, 1).applyQuaternion(turn);
  const narrow = isNarrow(stage);
  const { width, aspect } = screen.userData as { width: number; aspect: number };
  const pixels = narrow
    ? Math.min(stage.width * 0.92, stage.height * 0.4 * aspect)
    : Math.min(stage.width * 0.54, stage.height * 0.66 * aspect);
  return {
    target: place.clone(),
    yaw: Math.atan2(front.x, front.z) * MathUtils.RAD2DEG + (narrow ? -5 : -11),
    pitch: Math.max(6, Math.asin(front.y) * MathUtils.RAD2DEG - 4),
    distance: (width * unitOf(stage)) / (2 * HALF * pixels),
    x: narrow ? 0.5 : 0.665,
    y: narrow ? 0.32 : 0.49,
  };
};

export const between = (a: Pose, b: Pose, t: number): Pose => {
  const mix = (key: "yaw" | "pitch" | "x" | "y") => a[key] + (b[key] - a[key]) * t;
  // Moving from one screen to the next draws back a little on the way, so the desk around them shows.
  const lift = Math.sin(Math.PI * t);
  return {
    target: a.target.clone().lerp(b.target, t),
    yaw: mix("yaw"),
    pitch: mix("pitch") + lift * 7,
    distance: a.distance * (b.distance / a.distance) ** t * (1 + lift * 0.4),
    x: mix("x"),
    y: mix("y"),
  };
};

/** Points the camera, and slides the picture so that the target falls where the pose wants it on the page. */
export const look = (camera: PerspectiveCamera, pose: Pose, stage: Stage, lean = { x: 0, y: 0 }) => {
  const yaw = (pose.yaw + lean.x) * MathUtils.DEG2RAD;
  const pitch = (pose.pitch + lean.y) * MathUtils.DEG2RAD;
  camera.position
    .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
    .multiplyScalar(pose.distance)
    .add(pose.target);
  camera.lookAt(pose.target);
  camera.fov = 2 * Math.atan((HALF * stage.height) / unitOf(stage)) * MathUtils.RAD2DEG;
  camera.near = Math.max(0.5, pose.distance * 0.1);
  camera.far = pose.distance + 60;
  camera.setViewOffset(stage.width, stage.height, (0.5 - pose.x) * stage.width, (0.5 - pose.y) * stage.height, stage.width, stage.height);
  camera.updateProjectionMatrix();
};
