import { Vector3 } from "three";
import type { Take } from "./clock";
import type { HandGoal } from "./person";
import type { World } from "./world";

const at = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** Brings the chair to a way of facing and to a place, and sits down on it if need be. */
export const chairTo = async (t: Take, w: World, facing: number, near: number) => {
  const { host, seats, prop } = w;
  // Whoever sits there gets up first.
  await t.until(() => w.guest.seat !== seats.chair);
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

type Who = "guest" | "host";

/** The eyes of somebody in the room. The visitor's are where they are seen, however small they are. */
export const eyesOf = (w: World, who: Who) => () => {
  if (who === "guest" && w.prop.small > 0) return w.guestAt(new Vector3()).add(at(0, 1.52 * w.views.guest.group.scale.x, 0));
  return w[who].figure.spot("head", 0, 1.53, 0.05, new Vector3());
};

/** A place counted from where somebody stands: to their left, up from the floor, and in front of them. */
export const beside = (w: World, who: Who, left: number, up: number, front: number) => {
  const { x, z, facing } = w[who];
  const [sin, cos] = [Math.sin(facing), Math.cos(facing)];
  return at(x + left * cos + front * sin, up, z - left * sin + front * cos);
};

/** Waves with the right hand. */
export const wave = async (t: Take, w: World, who: Who, seconds = 1.6) => {
  const person = w[who];
  const start = person.time;
  person.grip("R", 0.06, 0.1);
  const goal = (): HandGoal => {
    const swing = Math.sin((person.time - start) * 9) * 0.32;
    const [sin, cos] = [Math.sin(person.facing), Math.cos(person.facing)];
    const place = (right: number, up: number, front: number) => at(front * sin - right * cos, up, right * sin + front * cos);
    const hips = person.figure.place[person.figure.at.chest];
    return { at: place(0.34 + swing * 0.12, 0, 0.16).add(at(hips.x, hips.y + 0.24, hips.z)), along: place(swing, 1, 0.05).normalize(), back: place(0, 0, -1), elbow: place(0.7, -0.75, 0.1) };
  };
  await t.for(person.hand("R", goal, 0.5));
  await t.wait(seconds);
  person.release("R", 0.55);
  person.relax("R");
};

/** Talks with the hands, for this long. */
export const explain = async (t: Take, w: World, who: Who, seconds: number) => {
  const person = w[who];
  person.say(seconds);
  const start = person.time;
  const goal = (side: "L" | "R") => (): HandGoal => {
    const sign = side === "L" ? 1 : -1;
    const time = person.time - start;
    const [sin, cos] = [Math.sin(person.facing), Math.cos(person.facing)];
    const place = (left: number, up: number, front: number) => at(left * cos + front * sin, up, -left * sin + front * cos);
    const chest = person.figure.place[person.figure.at.chest];
    const beat = Math.sin(time * 2.3 + sign) * 0.035 + Math.sin(time * 3.7 + sign * 2) * 0.02;
    const out = 0.17 + 0.05 * Math.sin(time * 1.4 + sign * 0.6);
    return {
      at: place(sign * out, -0.13 + beat, 0.3 + 0.03 * Math.sin(time * 1.9)).add(chest),
      along: place(-sign * 0.25 + sign * 0.3 * Math.sin(time * 1.1), 0.28 + beat * 2, 0.9).normalize(),
      back: place(sign * 0.75, -0.55 + 0.3 * Math.sin(time * 1.3 + sign), 0.15).normalize(),
      elbow: place(sign * 0.55, -0.85, -0.25),
    };
  };
  // With Muezza on their lap, one hand stays on her.
  const hands = who === "host" && w.perch === "lap" ? (["R"] as const) : (["R", "L"] as const);
  for (const side of hands) {
    person.grip(side, [0.12, 0.2, 0.26, 0.3], 0.15);
    void person.hand(side, goal(side), side === "R" ? 0.7 : 0.8).catch(() => {});
    await t.wait(0.5);
  }
  await t.wait(Math.max(0.2, seconds - hands.length * 0.5));
  for (const side of hands) {
    person.release(side, side === "R" ? 0.7 : 0.8);
    person.relax(side);
  }
};

/** The two of them shake hands where they stand, and Zuhayr says something. They have to be within reach of each other. */
export const shake = async (t: Take, w: World, words = 3) => {
  const { guest, host } = w;
  const way = Math.atan2(host.x - guest.x, host.z - guest.z);
  host.look(eyesOf(w, "guest"));
  guest.look(eyesOf(w, "host"));
  await t.for(Promise.all([guest.turnTo(way), host.turnTo(way + Math.PI)]));
  const middle = at((guest.x + host.x) / 2, 1.0, (guest.z + host.z) / 2);
  const swing = { value: 0 };
  const start = w.time;
  const grip = (sign: number) => (): HandGoal => {
    const dir = at(Math.sin(way) * sign, 0, Math.cos(way) * sign);
    const right = at(-dir.z, 0, dir.x);
    const up = Math.sin((w.time - start) * 11) * 0.028 * swing.value;
    return { at: middle.clone().addScaledVector(dir, -0.105).addScaledVector(right, 0.022).add(at(0, up, 0)), along: dir.clone().setY(0.02).normalize(), back: right.clone().setY(0.25).normalize() };
  };
  t.last(() => {
    for (const person of [guest, host]) {
      person.release("R", 0.6);
      person.relax("R");
    }
  });
  guest.grip("R", 0.12, 0.1);
  host.grip("R", 0.12, 0.1);
  await t.for(Promise.all([guest.hand("R", grip(1), 0.7), host.hand("R", grip(-1), 0.75)]));
  guest.grip("R", 0.5, 0.35);
  host.grip("R", 0.5, 0.35);
  await t.move(0.25, (v) => (swing.value = v));
  host.say(words);
  await t.wait(1.1);
  await t.move(0.4, (v) => (swing.value = 1 - v));
  for (const person of [guest, host]) {
    person.release("R", 0.6);
    person.relax("R");
  }
};
