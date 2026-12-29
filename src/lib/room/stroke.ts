import { Vector3 } from "three";
import type { Cat } from "./cat";
import { clamp, mix } from "./numbers";
import type { HandGoal, Person } from "./person";

// Apart from the rest of what Muezza does in the tour, because the room on the home page strokes her too.

const at = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** How far a hand tips over on her neck, which is steep when she looks up. */
const TIPPED = 0.7;
const UP = new Vector3(0, 1, 0);

/** A hand that strokes her, from between her ears down her back and round again. It comes from her side, or from behind her. */
export const stroking = (cat: Cat, from: Person, { slow = 1.5, first = 0, last = 1, behind = false } = {}) => {
  const start = from.time;
  const [point, way, up, held, axis] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  return (): HandGoal => {
    const u = ((from.time - start) / slow) % 1;
    // Most of the time the hand lies on her fur. It goes back a little above it.
    const back = clamp((u - 0.72) / 0.28);
    const s = mix(first, last, back ? 1 - back * back * (3 - 2 * back) : u / 0.72);
    cat.backAt(s, point, way, up);
    const steep = Math.max(0, up.angleTo(UP) - TIPPED);
    held.copy(up).applyAxisAngle(axis.crossVectors(up, UP).normalize(), steep);
    const lift = 0.004 + 0.05 * Math.sin(Math.PI * back) + 0.04 * Math.sin(steep);
    // The fingers point away from whoever strokes her, and follow the line of her back as far as they can.
    const reach = at(point.x - from.x, 0, point.z - from.z).normalize();
    const along = way.clone().multiplyScalar(behind ? -3 : 0.6 * clamp(3 * way.dot(reach), -1, 1)).add(reach);
    along.addScaledVector(held, -along.dot(held)).normalize();
    return { at: point.clone().addScaledVector(along, -0.088).addScaledVector(up, 0.03 + lift), along: along.clone().addScaledVector(held, -0.12).normalize(), back: held.clone().addScaledVector(along, 0.1).normalize() };
  };
};
