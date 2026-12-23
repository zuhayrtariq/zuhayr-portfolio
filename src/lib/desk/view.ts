import { MathUtils, Matrix4, PerspectiveCamera, Quaternion, Vector3, type Mesh } from "three";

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

/** The place of the middle of the room in the still picture. */
export const STILL = { x: 0.5, y: 0.5 };

/** The opening view. The still picture shown before the scene has loaded is drawn from here too, so the two line up. */
export const opening = (stage: Stage): Pose => ({
  target: new Vector3(1.6, -1.4, 2),
  yaw: -24,
  pitch: 21,
  distance: 52,
  ...(stage.unit ? STILL : isNarrow(stage) ? { x: 0.5, y: 0.76 } : { x: 0.715, y: 0.575 }),
});

/** Pixels to a lens-height at distance 1. The desk grows with the window, up to where it would run into the words. */
export const unitOf = (stage: Stage) =>
  stage.unit ??
  (isNarrow(stage) ? Math.min(stage.width, stage.height * 0.56) : Math.min(stage.height * 0.85, stage.width * 0.53));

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

/**
 * Hangs a piece of the page on a wall behind the room. The wall is square to the opening view, so from there the
 * page looks as it was laid out. From anywhere else, this is the CSS transform that keeps it on the wall.
 */
export const createWall = (stage: Stage, behind = 9) => {
  const camera = new PerspectiveCamera();
  const pose = opening(stage);
  look(camera, pose, stage);
  camera.updateMatrixWorld(true);
  const far = pose.distance + behind;
  const depth = new Vector3(0, 0, -far).applyMatrix4(camera.projectionMatrix).z;
  /** The place on the wall behind a pixel of the page. */
  const at = (x: number, y: number) => new Vector3((x / stage.width) * 2 - 1, 1 - (y / stage.height) * 2, depth).unproject(camera);
  const corner = at(0, 0);
  const across = at(1000, 0).sub(corner).divideScalar(1000);
  const down = at(0, 1000).sub(corner).divideScalar(1000);
  const wall = new Matrix4().makeBasis(across, down, across.clone().cross(down).normalize()).setPosition(corner);
  const { width, height } = stage;
  const pixels = new Matrix4().set(width / 2, 0, 0, width / 2, 0, -height / 2, 0, height / 2, 0, 0, 0, 0, 0, 0, 0, 1);
  const seen = new Matrix4();
  return (from: PerspectiveCamera) => {
    from.updateMatrixWorld(true);
    seen.copy(pixels).multiply(from.projectionMatrix).multiply(from.matrixWorldInverse).multiply(wall);
    const scale = seen.elements[15];
    const flat = seen.elements.map((value, index) => (index === 10 ? 1 : +(value / scale).toFixed(9)));
    return scale > 0 ? `matrix3d(${flat.join(",")})` : "";
  };
};
