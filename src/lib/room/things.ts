import { Box3, Ray, Vector3 } from "three";
import type { ThingId } from "@/constants/tour";
import { FEEDING, type Cast } from "./acts";
import type { Take } from "./clock";
import type { Wall } from "./interior";
import { clamp, mix, wrap } from "./numbers";
import type { Spot } from "./path";
import type { HandGoal } from "./person";
import { besideHer } from "./prowl";
import { BOWL, RACKET } from "./hers";
import type { World } from "./world";

const at = (x: number, y: number, z: number) => new Vector3(x, y, z);
const box = (low: Vector3, high: Vector3) => new Box3(low, high);

/** Something about a thing that stays as it is, or that has to be asked for because the thing moves. */
type Now<T extends object> = T | ((w: World) => T);
export const now = <T extends object>(value: Now<T>, w: World): T => (typeof value === "function" ? value(w) : value);

type View = [yaw: number, pitch: number, far: number];

/** Something in the room that has a name and can be pressed. */
export interface Thing {
  /** Where its name hangs. */
  mark: Now<Vector3>;
  /** What can be pressed. */
  box: Now<Box3>;
  /** Something else that stands for it, when that is somewhere else. */
  also?: Now<Box3>;
  /** The wall that it hangs on. It cannot be seen while that wall is hidden. */
  wall?: Wall;
  /** Where the visitor stands to look at it, and what they look at. */
  spot: Now<Spot>;
  look: Now<Vector3>;
  /** Where the camera goes: around it, above it, and how far away. */
  view: Now<View>;
  /** Whether the camera turns around the thing itself and not around a place between it and the visitor, for something small that is looked at from close by. */
  close?: boolean;
}

const HALF = Math.PI / 2;
const DESK = at(-0.62, 1.05, -2.1);

/** From where one sees Muezza and whoever strokes her, for each of her places off the floor. */
const HER: Record<string, View> = { window: [2.15, 0.28, 2.6], music: [-2.3, 0.3, 2.6], desk: [1.2, 0.3, 2.8], bench: [2.5, 0.22, 3], table: [0.6, 0.36, 3.2], lap: [0.75, 0.24, 3] };

/** The best place to watch somebody stroke her on the floor: next to the two of them or a little behind her, where neither the visitor nor the furniture hides her. */
const beside = (w: World): View => {
  const { cat, rig, stage } = w;
  const person = besideHer(w);
  const way = Math.atan2(person.x - cat.x, person.z - cat.z);
  const middle = at(mix(person.x, cat.x, 0.55), 0.55, mix(person.z, cat.z, 0.55));
  // On a narrow screen the camera stands further away.
  const far = stage.camera.aspect < 1 ? 4.2 : 3;
  let best: View = [way + 1.7, 0.24, 3];
  let least = Infinity;
  for (const side of [1.2, 1.45, 1.7, 1.95, 2.2, 2.45])
    for (const yaw of [way + side, way - side])
      for (const pitch of [0.24, 0.42, 0.6]) {
        const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
        const eye = at(sin * Math.cos(pitch), Math.sin(pitch), cos * Math.cos(pitch)).multiplyScalar(far).add(middle);
        const hers = [at(cat.x, 0.05, cat.z), at(cat.x, 0.36, cat.z), at(cat.x + 0.16 * cos, 0.2, cat.z - 0.16 * sin), at(cat.x - 0.16 * cos, 0.2, cat.z + 0.16 * sin)];
        const hidden = 2.5 * hers.filter((place) => w.hidden(place, eye)).length + Number(w.hidden(at(person.x, 0.8, person.z), eye));
        const cost = hidden + 3 * (side - 1.7) ** 2 + 5 * (pitch - 0.24) + 0.25 * Math.abs(wrap(rig.heading - yaw));
        if (cost < least) [best, least] = [[yaw, pitch, 3], cost];
      }
  return best;
};

/** Where Zuhayr stands to show the visitor something: beside them, where they hide it neither from the visitor nor from the camera. */
export const besideThem = (w: World, visitor: Spot, thing: Vector3, yaw: number): Spot => {
  const { floor, host, cat, perch } = w;
  const way = Math.atan2(thing.x - visitor.x, thing.z - visitor.z);
  const off = (a: number, b: number) => Math.abs(wrap(a - b));
  let best: Spot = floor.nearest({ x: visitor.x - Math.sin(way) * 0.95, z: visitor.z - Math.cos(way) * 0.95 });
  let least = Infinity;
  for (const far of [0.85, 1, 1.2])
    for (let i = 0; i < 24; i++) {
      const turn = way + (i / 24) * 2 * Math.PI;
      const spot = { x: visitor.x + Math.sin(turn) * far, z: visitor.z + Math.cos(turn) * far };
      if (floor.clear(spot) < 0.24 || (!perch && Math.hypot(spot.x - cat.x, spot.z - cat.z) < 0.4)) continue;
      const before = clamp(1 - off(turn, way) / 0.6);
      // The camera stands in the direction of the yaw, as seen from the thing.
      const seen = clamp(1 - off(Math.atan2(spot.x - thing.x, spot.z - thing.z), yaw) / 0.5) + clamp(1 - off(turn, yaw) / 0.6);
      const cost = 4 * before + 2.5 * seen + 0.6 * Math.abs(off(turn, way) - HALF * 0.9) + 0.12 * Math.hypot(spot.x - host.x, spot.z - host.z);
      if (cost < least) [best, least] = [spot, cost];
    }
  return best;
};

export const PLACES: Record<ThingId, Thing> = {
  laptop: { mark: at(-2, 0.86, 0.33), box: box(at(-2.2, 0.42, 0.08), at(-1.72, 0.76, 0.6)), spot: { x: -1.55, z: 0.2 }, look: at(-2, 0.6, 0.33), view: [0.9, 0.35, 4] },
  books: { mark: at(2.86, 1.92, -0.66), box: box(at(2.68, 1.42, -0.86), at(3, 1.8, -0.43)), wall: "right", spot: { x: 2.2, z: -0.62 }, look: at(2.86, 1.6, -0.65), view: [-1.1, 0.2, 3.6] },
  table: { mark: at(1.22, 1.16, 0.98), box: box(at(0.72, 0.7, 0.5), at(1.72, 1, 1.46)), spot: { x: 0.44, z: 1.5 }, look: at(1.22, 0.85, 0.98), view: [0.5, 0.5, 4] },
  frames: { mark: at(0.92, 2.22, 2.44), box: box(at(-1.02, 0.98, 2.4), at(2.54, 2.16, 2.52)), wall: "front", spot: { x: 0.45, z: 1.7 }, look: at(0.9, 1.7, 2.46), view: [Math.PI, 0.16, 4.4] },
  chair: { mark: (w) => w.host.figure.spot("head", 0, 1.94, 0, new Vector3()), box: box(at(-0.85, 0, -1.6), at(-0.12, 1.55, -0.6)), also: ({ host: { x, z } }) => box(at(x - 0.26, 0, z - 0.26), at(x + 0.26, 1.75, z + 0.26)), spot: { x: 0.5, z: -0.72 }, look: at(-0.5, 1.3, -0.96), view: [0.75, 0.2, 3.6] },
  desk: { mark: at(-1.32, 1.36, -2.05), box: box(at(-1.66, 0.68, -2.42), at(0.62, 1.42, -1.56)), also: () => box(at(-1.69, 0.6, -1.58), at(-1.05, 0.85, -0.8)), spot: { x: 0.34, z: -0.98 }, look: DESK, view: [0.42, 0.34, 3.7] },
  receipt: { mark: at(-0.12, 1.02, -1.98), box: box(at(-0.21, 0.73, -2.08), at(-0.03, 0.9, -1.88)), spot: { x: 0.42, z: -1.12 }, look: at(-0.12, 0.85, -1.98), view: [0.3, 0.3, 3] },
  window: { mark: at(-2.92, 2.42, -0.3), box: box(at(-3.06, 0.86, -1.8), at(-2.86, 2.5, 1.2)), wall: "left", spot: { x: -2, z: -0.72 }, look: at(-9, 1.7, -0.9), view: [HALF - 0.12, 0.14, 4.3] },
  player: { mark: at(2.72, 1.08, -0.5), box: box(at(2.46, 0.6, -0.82), at(2.98, 0.92, -0.18)), spot: { x: 2.12, z: -0.5 }, look: at(2.73, 0.72, -0.5), view: [-0.7, 0.4, 3.4] },
  pinboard: { mark: at(-2.26, 2.06, -2.42), box: box(at(-2.74, 1.26, -2.52), at(-1.78, 1.98, -2.4)), wall: "back", spot: { x: -1.36, z: -1.34 }, look: at(-2.26, 1.62, -2.48), view: [0.3, 0.24, 3.3] },
  degree: { mark: at(-1.52, 2.14, 2.44), box: box(at(-1.8, 1.52, 2.4), at(-1.24, 2, 2.52)), wall: "front", spot: { x: -1.3, z: 1.86 }, look: at(-1.52, 1.78, 2.46), view: [Math.PI + 0.2, 0.12, 3] },
  // The visitor stands beside the medal, so that the camera can come close to it.
  medal: { mark: at(-1.52, 1.44, 2.47), box: box(at(-1.6, 1.2, 2.4), at(-1.44, 1.52, 2.52)), wall: "front", spot: { x: -1.2, z: 2.06 }, look: at(-1.52, 1.275, 2.485), view: [Math.PI + 0.15, 0.05, 0.62], close: true },
  exchange: { mark: at(2.9, 1.72, -1.03), box: box(at(2.72, 1.45, -1.2), at(3, 1.64, -0.86)), wall: "right", spot: { x: 2.24, z: -1.5 }, look: at(2.93, 1.52, -1.02), view: [-1.12, 0.08, 0.82], close: true },
  suitcase: { mark: at(1.38, 0.9, -2.2), box: box(at(1.16, 0, -2.44), at(1.6, 0.78, -1.98)), spot: { x: 2.05, z: -1.62 }, look: at(1.38, 0.4, -2.2), view: [0.15, 0.3, 4.3] },
  painting: { mark: at(2.88, 2.2, 1.98), box: box(at(2.86, 1.24, 1.56), at(3, 2.08, 2.4)), wall: "right", spot: { x: 1.98, z: 1.28 }, look: at(2.94, 1.66, 1.98), view: [-2.7, 0.12, 1.7] },
  globe: { mark: at(2.86, 1.98, -0.06), box: box(at(2.7, 1.42, -0.24), at(3, 1.84, 0.1)), wall: "right", spot: { x: 2.2, z: -0.1 }, look: at(2.86, 1.62, -0.08), view: [-1.05, 0.2, 3.2] },
  clock: { mark: at(1.86, 2.52, -2.42), box: box(at(2.02, 2.32, -2.52), at(2.38, 2.68, -2.4)), wall: "back", spot: { x: 1.92, z: -1.36 }, look: at(2.2, 2.5, -2.46), view: [0.2, 0.05, 3.2] },
  sign: { mark: at(-0.62, 2.72, -2.42), box: box(at(-1.5, 2, -2.52), at(0.3, 2.68, -2.36)), wall: "back", spot: { x: 0.3, z: -0.4 }, look: at(-0.62, 2.3, -2.46), view: [0.08, 0.08, 4.4] },
  cat: {
    mark: ({ cat }) => cat.eyesAt().add(at(0, 0.2, 0)),
    box: ({ cat: { x, z, ground } }) => box(at(x - 0.24, ground, z - 0.24), at(x + 0.24, ground + 0.4, z + 0.24)),
    spot: besideHer,
    look: ({ cat }) => cat.eyesAt(),
    view: (w) => (w.perch ? HER[w.perch] : beside(w)),
  },
  // Pressing these two leads to something that the visitor does for Muezza. See `care` in director.ts.
  bowl: { mark: at(BOWL.x, 0.26, BOWL.z), box: box(at(BOWL.x - 0.12, 0, BOWL.z - 0.3), at(BOWL.x + 0.4, 0.16, BOWL.z + 0.12)), spot: FEEDING.spot, look: at(BOWL.x, 0.05, BOWL.z), view: [0.42, 0.34, 3] },
  padel: { mark: at(RACKET.x, 0.66, RACKET.z), box: box(at(RACKET.x - 0.17, 0, RACKET.z - 0.12), at(RACKET.x + 0.17, 0.56, RACKET.z + 0.4)), spot: { x: 0.72, z: -1.42 }, look: at(RACKET.x, 0.3, RACKET.z), view: [0.3, 0.3, 3] },
  lamp: { mark: at(0.93, 1.92, -2.1), box: box(at(0.68, 1.1, -2.36), at(1.18, 1.82, -1.84)), spot: { x: 0.98, z: -1.5 }, look: at(0.93, 1.4, -2.1), view: [0.5, 0.26, 3.6] },
};

export const THING_IDS = Object.keys(PLACES) as ThingId[];

const ray = new Ray();
const hit = new Vector3();

/** The first thing that a line of sight meets, and how far away it is. */
export const pressed = (from: Vector3, way: Vector3, w: World, hidden: (wall: Wall) => boolean, wide = 0): { id: ThingId; far: number } | null => {
  ray.set(from, way);
  let best: { id: ThingId; far: number } | null = null;
  for (const id of THING_IDS) {
    const { box: whole, also, wall } = PLACES[id];
    if (wall && hidden(wall)) continue;
    for (const one of also ? [whole, also] : [whole]) {
      const own = now(one, w);
      // Muezza is small and does not stay where she is, so a finger does not have to meet her exactly.
      if (id === "cat" && wide) own.expandByScalar(wide);
      if (!ray.intersectBox(own, hit)) continue;
      // A small thing that stands in front of a large one, or on it, comes first.
      const far = hit.distanceTo(from) + own.min.distanceTo(own.max) * 0.25;
      if (!best || far < best.far) best = { id, far };
    }
  }
  return best;
};

/** What has to happen before the visitor can go to something. */
export const BEFORE: Partial<Record<ThingId, (t: Take, w: World) => Promise<void>>> = {
  // She stops when she sees that somebody wants to come to her.
  cat: async (t, w) => {
    w.catDoes("wait");
    await t.wait(0.1);
    await t.until(() => !w.cat.busy);
  },
};

/** What happens in the room when the visitor has come to something. The first time they only look at some of them. */
export const USE: Partial<Record<ThingId, (t: Take, w: World, c: Cast, again: boolean) => Promise<void>>> = {
  chair: async (_, w, c) => {
    w.hostDoes("listen");
    await c.wave("host", 1.1);
    await c.cuddle();
  },
  globe: async (t, w) => {
    const { guest } = w;
    const touch = (): HandGoal => ({ at: at(2.66, 1.64, 0.02 - 0.14 * push.value), along: at(0.75, 0.2, -0.5).normalize(), back: at(-0.5, 0.2, 0.8).normalize() });
    const push = { value: 0 };
    guest.grip("R", 0.1, 0.15);
    await t.for(guest.hand("R", touch, 0.6));
    w.play("spin", at(2.86, 1.62, -0.08));
    w.globe.speed = 7;
    await t.move(0.22, (v) => (push.value = v));
    guest.release("R");
    guest.relax("R");
    await t.wait(1);
  },
  player: async (t, w, c, again) => {
    const { guest, prop } = w;
    // While a record plays, the first press only looks at it.
    if (!w.music || (prop.needle > 0 && !again)) return;
    const arm = (): HandGoal => ({ at: at(2.56, 0.86 + 0.03 * (1 - prop.needle), -0.3), along: at(0.92, -0.35, 0.05).normalize(), back: at(0.2, 1, 0.1).normalize() });
    guest.grip("R", [0.35, 0.4, 0.45, 0.5], 0.5);
    await t.for(guest.hand("R", arm, 0.7));
    if (prop.needle > 0) {
      await c.to("needle", 0, 0.7);
      w.nextRecord();
      await t.wait(0.35);
    }
    w.record.goal = 0.55;
    await c.to("needle", 1, 0.9);
    guest.release("R");
    guest.relax("R");
  },
  cat: (_, __, c) => c.pet(6.5, false),
  medal: async (t, w) => {
    const { guest } = w;
    // A finger under its edge, and it swings out from the wall and turns on its ribbon.
    const edge = (): HandGoal => ({ at: at(-1.418, 1.262, 2.4), along: at(-0.55, -0.05, 0.83).normalize(), back: at(0.6, 0.7, 0.4).normalize() });
    guest.grip("L", 0.12, 0.2);
    await t.for(guest.hand("L", edge, 0.7));
    w.keepsakes.medal.touch();
    await t.wait(0.3);
    guest.release("L");
    guest.relax("L");
    await t.wait(1.4);
  },
  lamp: async (t, w) => {
    const { guest } = w;
    guest.grip("R", 0.75, 0.6);
    await t.for(guest.hand("R", () => ({ at: at(0.84, 1.2, -1.93), along: at(-0.1, 0.55, -0.85).normalize(), back: at(0.6, 0.5, 0.4).normalize() }), 0.6));
    w.play("switch", at(0.93, 1.3, -2.1));
    guest.release("R");
    guest.relax("R");
  },
};
