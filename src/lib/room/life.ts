import { Vector3 } from "three";
import { quiet, type Take } from "./clock";
import type { HandGoal } from "./person";
import type { World } from "./world";

/** Where things are on the desk, for the hands of the person who works there. */
export const KEYS = new Vector3(-0.53, 0.752, -1.805);
const MOUSE = new Vector3(-0.31, 0.75, -1.79);

const down = new Vector3(0, 1, 0);

/** A hand over the keyboard: -1 is the left hand, 1 the right one. */
const overKeys = (side: number, press: { value: number }) => (): HandGoal => ({
  at: new Vector3(KEYS.x + side * 0.085, KEYS.y + 0.05 - press.value * 0.006, KEYS.z + 0.125),
  along: new Vector3(-side * 0.2, -0.2, -1).normalize(),
  back: down,
  elbow: new Vector3(side * 0.75, -0.75, 0.35),
});

const onMouse = (): HandGoal => ({ at: new Vector3(MOUSE.x + 0.02, MOUSE.y + 0.045, MOUSE.z + 0.115), along: new Vector3(-0.1, -0.22, -1).normalize(), back: down, elbow: new Vector3(0.75, -0.75, 0.35) });

const some = (low: number, high: number) => low + Math.random() * (high - low);

/** Brings the chair to a way of facing and to a place, and sits down on it if need be. */
export const chairTo = async (t: Take, w: World, facing: number, near: number) => {
  const { host, seats, prop } = w;
  if (!host.seated) {
    const place = host.before(seats.chair);
    await t.for(host.walk(w.floor.way({ x: host.x, z: host.z }, place), seats.chair.facing));
    await t.for(host.sit(seats.chair));
  }
  const from = prop.near;
  const turn = Math.abs(Math.atan2(Math.sin(facing - seats.chair.facing), Math.cos(facing - seats.chair.facing)));
  const out = async () => {
    if (Math.abs(near - from) < 0.01) return;
    w.play("roll", undefined, 0.6);
    await t.move(0.9 * Math.abs(near - from) + 0.2, (v) => (prop.near = from + (near - from) * v));
  };
  // Away from the desk before turning, and turned before going to it.
  if (near < from) await out();
  if (turn > 0.02) await t.for(host.swivel(facing));
  if (near > from) await out();
};

/** What Zuhayr does by themselves. Each one goes on until something else is asked of them. */
export const LIFE = {
  /** Writes, looks from one screen to the other, uses the mouse, and thinks. */
  work: async (t: Take, w: World) => {
    const { host } = w;
    const press = { L: { value: 0 }, R: { value: 0 } };
    t.last(() => {
      host.release("L");
      host.release("R");
      host.relax("L");
      host.relax("R");
      host.look(null);
      host.lean(0);
    });
    host.hush();
    host.face.smile.goal = 0.3;
    host.look(new Vector3(-0.9, 1.12, -2.15));
    await chairTo(t, w, Math.PI, 1);
    host.lean(0.16);
    const hands = async () => {
      const right = quiet(host.hand("R", overKeys(1, press.R), 0.6));
      await t.for(Promise.all([host.hand("L", overKeys(-1, press.L), 0.6), right]));
    };
    await hands();
    for (;;) {
      // A few words.
      for (let word = 0; word < 3 + Math.random() * 4; word++) {
        const keys = Math.round(some(3, 8));
        for (let key = 0; key < keys; key++) {
          const side = Math.random() < 0.5 ? "L" : "R";
          const finger = Math.floor(Math.random() * 4);
          host.grip(side, [0, 1, 2, 3].map((i) => (i === finger ? 0.62 : 0.3 + i * 0.03)), 0.25);
          press[side].value = 1;
          if (key % 2 === 0) w.play("keys", KEYS, some(0.5, 1));
          await t.wait(some(0.07, 0.14));
          press[side].value = 0;
        }
        host.look(new Vector3(-0.9 + some(-0.15, 0.15), 1.12 + some(-0.08, 0.08), -2.15));
        await t.wait(some(0.12, 0.4));
      }
      const next = Math.random();
      if (next < 0.45) {
        // Looks at what came of it.
        host.look(new Vector3(-0.32 + some(-0.1, 0.1), 1.12, -2.18));
        await t.for(host.hand("R", onMouse, 0.5));
        host.grip("R", 0.32, 0.2);
        await t.wait(some(1.2, 2.6));
        host.look(new Vector3(-0.9, 1.12, -2.15));
        await t.for(host.hand("R", overKeys(1, press.R), 0.45));
      } else if (next < 0.7) {
        host.lean(0.02, 0, 0.03);
        host.tilt(0.08);
        host.look(new Vector3(-0.9, 1.2, -2.15));
        await t.wait(some(1.4, 2.8));
        host.tilt(0);
        host.lean(0.16);
        await t.wait(0.4);
      } else await t.wait(some(0.5, 1.2));
    }
  },
  /** Faces the visitor and listens. */
  listen: async (t: Take, w: World) => {
    const { host, guest } = w;
    const eyes = new Vector3();
    t.last(() => host.look(null));
    host.look(() => w.guestAt(eyes).setY(eyes.y + 1.52 * w.views.guest.group.scale.x));
    host.face.smile.goal = 0.75;
    for (;;) {
      const { chair } = w.seats;
      const at = w.guestAt(new Vector3());
      const facing = Math.atan2(at.x - chair.x, at.z - chair.z);
      const off = Math.atan2(Math.sin(facing - chair.facing), Math.cos(facing - chair.facing));
      if (Math.abs(off) > 0.35 || w.prop.near > 0.02 || !host.seated) await chairTo(t, w, facing, 0);
      else await t.wait(0.5);
      void guest;
    }
  },
  /** Leaves the body to a scene of the tour. */
  scene: async () => {},
} as const;

export type Living = keyof typeof LIFE;
