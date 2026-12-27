import { Vector3 } from "three";
import type { Cat, PoseName } from "./cat";
import { quiet, type Take } from "./clock";
import { TINY } from "./cv";
import { BALL, BOWL } from "./hers";
import { KEYS } from "./life";
import { clamp, mix, wrap } from "./numbers";
import type { Spot } from "./path";
import type { HandGoal, Person } from "./person";
import type { World } from "./world";

const at = (x: number, y: number, z: number) => new Vector3(x, y, z);
const HALF = Math.PI / 2;
const some = (low: number, high: number) => low + Math.random() * (high - low);

/** A place off the floor that she likes. */
interface Perch {
  high: number;
  /** Where she jumps up from and down to, and where she lands on it. The second one is for when somebody stands at the first. */
  ways: { floor: Spot; edge: Spot }[];
  /** Where she settles on it, and the way she faces there. */
  own: Spot;
  facing: number;
}

export const PERCHES = {
  /** On the window seat, in the sun. */
  window: { high: 0.465, ways: [{ floor: { x: -1.92, z: 0.86 }, edge: { x: -2.6, z: 0.8 } }, { floor: { x: -1.9, z: -0.45 }, edge: { x: -2.58, z: -0.45 } }], own: { x: -2.67, z: 0.6 }, facing: 1.12 },
  /** On the sideboard, beside the record player. */
  music: { high: 0.642, ways: [{ floor: { x: 2.06, z: -0.06 }, edge: { x: 2.68, z: -0.07 } }, { floor: { x: 1.92, z: 0.34 }, edge: { x: 2.68, z: -0.04 } }], own: { x: 2.74, z: -0.09 }, facing: -1.95 },
  /** On the desk, in front of the printer. */
  desk: { high: 0.738, ways: [{ floor: { x: 0.2, z: -1.02 }, edge: { x: 0.2, z: -1.8 } }, { floor: { x: 0.88, z: -1.3 }, edge: { x: 0.5, z: -1.76 } }], own: { x: 0.12, z: -1.8 }, facing: -1.9 },
  /** On the round table, behind the CV. */
  table: { high: 0.76, ways: [{ floor: { x: 1.22, z: -0.06 }, edge: { x: 1.22, z: 0.68 } }, { floor: { x: 0.72, z: 0.02 }, edge: { x: 1.02, z: 0.68 } }], own: { x: 1.22, z: 0.725 }, facing: 0 },
  /** On the bench under the reviews. */
  bench: { high: 0.46, ways: [{ floor: { x: -0.08, z: 1.6 }, edge: { x: -0.08, z: 2.22 } }, { floor: { x: 0.56, z: 1.62 }, edge: { x: 0.46, z: 2.22 } }], own: { x: 0.12, z: 2.25 }, facing: HALF },
} satisfies Record<string, Perch>;

export type PerchName = keyof typeof PERCHES;

/** How she curls up on the bench: across it, with her face towards the room. */
const BED = { own: { x: 0.014, z: 2.215 }, facing: 0.4 };
/** Where she is: on one of her places, on Zuhayr's lap, or on the floor. */
export type Whereabouts = PerchName | "lap" | null;

/** What she does, put together from walking, jumping and lying down. She can start it from wherever she is. */
export class Prowl {
  constructor(
    private readonly t: Take,
    private readonly w: World,
  ) {}

  private get cat() {
    return this.w.cat;
  }

  /** Whether a place in the room is in the picture just now. */
  private seen(x: number, y: number, z: number) {
    const { stage } = this.w;
    const place = stage.onScreen(look.set(x, y, z), look);
    return place.z < 1 && place.x > -0.12 && place.x < 1.12 && place.y > -0.16 && place.y < 1.1;
  }

  /** Whether nobody would notice if she were suddenly somewhere else. */
  private hidden(x: number, y: number, z: number) {
    const { cat } = this;
    return !this.seen(cat.x, cat.ground + 0.15, cat.z) && !this.seen(x, y + 0.15, z);
  }

  /** A way up to one of her places, or down from it, where nobody stands. If there is none, she waits a little. */
  private async way(name: PerchName) {
    const { t, w } = this;
    const { ways } = PERCHES[name];
    const free = () =>
      ways.find(({ floor }) => [w.guest, w.host].every((person) => (w.inPaper && person === w.guest) || [person, person.goal].every((at) => !at || Math.hypot(at.x - floor.x, at.z - floor.z) > 0.42)));
    const until = w.time + 4;
    if (!free()) await t.until(() => Boolean(free()) || w.time > until);
    return free() ?? ways[0];
  }

  /** Comes down to the floor. */
  async down() {
    const { t, w, cat } = this;
    await t.until(() => !cat.flying);
    const { perch } = w;
    if (!perch) return;
    const off = () => (w.perch = null);
    if (perch === "lap") {
      const { host } = w;
      const way = host.facing;
      const to = w.floor.nearest({ x: cat.x + Math.sin(way) * 0.62, z: cat.z + Math.cos(way) * 0.62 });
      await t.for(cat.go([], Math.atan2(to.x - cat.x, to.z - cat.z)));
      await t.for(cat.jump({ ...to, ground: 0 }, off));
      return;
    }
    const { floor, edge } = await this.way(perch);
    const out = (from: Spot) => Math.atan2(floor.x - from.x, floor.z - from.z);
    // She jumps from where she lies if she is near the edge and faces it.
    const near = Math.hypot(floor.x - cat.x, floor.z - cat.z) < 0.95 && Math.abs(wrap(out(cat) - cat.facing)) < 0.7;
    await t.for(near ? cat.turnTo(out(cat)) : cat.go(Math.hypot(edge.x - cat.x, edge.z - cat.z) > 0.05 ? [edge] : [], out(edge)));
    await t.for(cat.jump({ ...floor, ground: 0 }, off));
  }

  /** Walks over the floor to a place, around the furniture and the people. */
  async walk(spot: Spot, facing?: number, pace: "walk" | "trot" = "walk") {
    const { t, w, cat } = this;
    await this.down();
    if (Math.hypot(spot.x - cat.x, spot.z - cat.z) < 0.05) {
      if (facing !== undefined) await t.for(cat.turnTo(facing));
      return;
    }
    const people = [w.guest, w.host].filter((person) => !(w.inPaper && person === w.guest) && Math.hypot(person.x - spot.x, person.z - spot.z) > 0.32).map(({ x, z }) => ({ x, z, r: 0.3 }));
    await t.for(cat.go(w.floor.way({ x: cat.x, z: cat.z }, spot, people), facing, pace));
  }

  /** Goes to one of her places, by the shortest way that nobody can find strange. */
  async to(name: PerchName, pose: PoseName, { own = PERCHES[name].own, facing = PERCHES[name].facing, pace = "trot" as "walk" | "trot" } = {}) {
    const { t, w, cat } = this;
    const { high } = PERCHES[name];
    await t.until(() => !cat.flying);
    if (w.perch !== name) {
      if (this.hidden(own.x, high, own.z)) {
        w.perch = name;
        cat.put({ ...own, ground: high, facing }, pose);
        return;
      }
      const { floor, edge } = await this.way(name);
      await this.walk(floor, Math.atan2(edge.x - floor.x, edge.z - floor.z), pace);
      await t.for(cat.jump({ ...edge, ground: high }, () => (w.perch = name)));
    }
    if (cat.pose === pose && Math.hypot(own.x - cat.x, own.z - cat.z) < 0.04 && Math.abs(wrap(facing - cat.facing)) < 0.1) return;
    await t.for(cat.go(Math.hypot(own.x - cat.x, own.z - cat.z) > 0.03 ? [own] : [], facing));
    await t.for(cat.be(pose));
  }

  /** Curls up on the bench. */
  nap() {
    return this.to("bench", "sleep", BED);
  }

  /** Wakes up there, and turns so that she stands along the bench. */
  async rise() {
    const { t, cat } = this;
    const { own, facing } = PERCHES.bench;
    await t.for(cat.be("stand", 1.2));
    await t.for(cat.go([own], facing));
  }

  /** Jumps onto Zuhayr's lap and lies down across it. */
  async lap(pose: PoseName = "loaf") {
    const { t, w, cat } = this;
    const { host } = w;
    await t.until(() => !cat.flying);
    if (w.perch !== "lap") {
      await t.until(() => host.seated >= 1 && !host.busy && w.prop.near < 0.02);
      const lap = w.lapAt();
      const from = { x: lap.x + Math.sin(host.facing) * 0.6, z: lap.z + Math.cos(host.facing) * 0.6 };
      if (this.hidden(lap.x, lap.ground, lap.z)) {
        w.perch = "lap";
        cat.put(lap, pose);
        return;
      }
      await this.walk(from, host.facing + Math.PI);
      cat.look(() => host.figure.spot("head", 0, 1.53, 0.05, new Vector3()));
      await t.wait(0.5);
      const goal = w.lapAt();
      await t.for(cat.jump({ x: goal.x, z: goal.z, ground: goal.ground }, () => (w.perch = "lap")));
      await t.for(cat.go([], goal.facing));
    }
    await t.for(cat.be(pose));
  }

  /** Washes a front paw and rubs it over her face. */
  async wash(rounds = 2) {
    const { t, cat } = this;
    await t.for(cat.be("sit"));
    const side = "R";
    let far = 0;
    let rub = 0;
    const start = cat.time;
    cat.reach(side, () => {
      // From in front of her mouth over her cheek and back, in the space of her head.
      const lick = Math.sin((cat.time - start) * 9.5);
      return cat.bones.spot("head", mix(-0.012, -0.046, rub), mix(0.236, 0.262 + 0.05 * far, rub) + 0.008 * lick * (1 - rub), mix(0.272, 0.244 - 0.03 * far, rub), new Vector3());
    });
    t.last(() => {
      cat.lower(side);
      cat.tongue.goal = 0;
      cat.mouth.goal = 0;
      cat.tilted.goal = 0;
      cat.nod = 0;
    });
    for (let i = 0; i < rounds; i++) {
      cat.nod = 0.42;
      cat.mouth.goal = 0.3;
      for (let n = 0; n < 5; n++) {
        cat.tongue.goal = 1;
        await t.wait(0.2);
        cat.tongue.goal = 0.15;
        await t.wait(0.16);
      }
      cat.mouth.goal = 0;
      cat.tongue.goal = 0;
      cat.tilted.goal = 0.3;
      await t.move(0.3, (v) => (rub = v));
      for (let n = 0; n < 2; n++) {
        await t.move(0.34, (v) => (far = v));
        await t.move(0.34, (v) => (far = 1 - v));
      }
      cat.tilted.goal = 0;
      await t.move(0.3, (v) => (rub = 1 - v));
    }
    cat.lower(side);
    cat.nod = 0;
    await t.wait(0.4);
  }

  /** Stretches, first back and then forwards, and yawns while she does it. */
  async stretch() {
    const { t, cat } = this;
    t.last(() => (cat.mouth.goal = 0));
    await t.for(cat.be("bow", 0.9));
    cat.mouth.goal = 1;
    await t.wait(1.1);
    cat.mouth.goal = 0;
    await t.wait(0.3);
    await t.for(cat.be("long", 0.9));
    await t.wait(0.5);
    await t.for(cat.be("stand", 0.6));
  }

  /** Pats something with a front paw. */
  async pat(side: "L" | "R", goal: (out: Vector3) => Vector3, touched?: () => void, times = 2) {
    const { t, cat } = this;
    let near = 0;
    const [to, from] = [new Vector3(), new Vector3()];
    cat.reach(side, () => {
      // From in front of her chest, a little higher than what she wants to touch.
      cat.bones.spot("chest", side === "L" ? 0.04 : -0.04, 0.16, 0.17, from);
      from.y = Math.max(from.y, goal(to).y + 0.03);
      return to.lerp(from, 1 - near);
    });
    t.last(() => cat.lower(side));
    await t.wait(0.35);
    for (let i = 0; i < times; i++) {
      await t.move(0.12, (v) => (near = v));
      touched?.();
      await t.move(0.22, (v) => (near = 1 - v));
      await t.wait(0.08);
    }
    cat.lower(side);
    await t.wait(0.4);
  }

  async meow() {
    const { t, w, cat } = this;
    w.play("meow", cat.eyesAt());
    cat.mouth.goal = 0.55;
    await t.wait(0.42);
    cat.mouth.goal = 0;
    await t.wait(0.25);
  }
}

const look = new Vector3();

/** The eyes of somebody in the room. */
const eyes = (person: Person) => () => person.figure.spot("head", 0, 1.53, 0.05, new Vector3());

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

/** Where she lies beside the visitor on the window seat, and where she sits to reach their laptop. */
const BESIDE = { own: { x: -2.64, z: 0.36 }, facing: 1.3 };
const CLOSE = { own: { x: -2.45, z: 0.24 }, facing: 1.9 };
/** How often she presses the keys for her line. */
const PRESSES = 10;
/** Where she sits on the desk to reach the keyboard. */
const TYPING = { own: { x: -0.25, z: -1.8 }, facing: -HALF - 0.1 };

/** Behind the chapter of the paper CV where the visitor is, as far as the table goes. */
const behind = (w: World): Spot => {
  const { own } = PERCHES.table;
  return { x: own.x + clamp(w.pan.goal * TINY, -0.28, 0.28), z: own.z };
};

/** Where the visitor has to stand to stroke her. */
export const besideHer = ({ cat, perch, guest, host, floor }: World): Spot => {
  const from = perch === "lap" ? { x: host.x + Math.sin(host.facing) * 2, z: host.z + Math.cos(host.facing) * 2 } : perch ? PERCHES[perch].ways[0].floor : guest;
  // She turns round when she wakes up on the bench.
  const { x, z } = perch === "bench" ? PERCHES.bench.own : cat;
  const way = Math.atan2(from.x - x, from.z - z);
  const beside = (turn: number) => ({ x: x + Math.sin(way + turn) * 0.6, z: z + Math.cos(way + turn) * 0.6 });
  // When she is on the floor and something stands there, they come from another side.
  const free = (spot: Spot) => floor.clear(spot) > 0.2 && Math.hypot(spot.x - host.x, spot.z - host.z) > 0.6;
  return (perch ? undefined : [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI].map(beside).find(free)) ?? floor.nearest(beside(0));
};

/** Goes after the visitor for a while, sits down near them, and looks up at them. */
const follow = async (t: Take, w: World, p: Prowl, seconds: number) => {
  const { cat, guest, floor } = w;
  const until = w.time + seconds;
  let greeted = false;
  /** A place near the visitor, on the side of them where she is if there is room. */
  const beside = (person: Spot, far: number) => {
    const way = Math.atan2(cat.x - person.x, cat.z - person.z);
    const spots = [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1, Math.PI].map((turn) => ({ x: person.x + Math.sin(way + turn) * far, z: person.z + Math.cos(way + turn) * far }));
    return spots.find((spot) => floor.clear(spot) > 0.2) ?? floor.nearest(spots[0]);
  };
  while (w.time < until) {
    const goal = guest.goal;
    const far = Math.hypot(guest.x - cat.x, guest.z - cat.z);
    const inTheWay = !w.perch && goal && Math.hypot(goal.x - cat.x, goal.z - cat.z) < 0.45;
    if (w.perch || far > 1.2 || inTheWay) {
      cat.look(eyes(guest));
      const to = goal ?? { x: guest.x, z: guest.z };
      const spot = beside(to, 0.72);
      let there = false;
      void quiet(p.walk(spot, Math.atan2(to.x - spot.x, to.z - spot.z), far > 1.7 ? "trot" : "walk")).then(() => (there = true), () => {});
      // When the visitor goes somewhere else meanwhile, she changes her mind, but not before she is on the floor.
      await t.until(() => there || (cat.walking && !w.perch && Math.hypot((guest.goal ?? guest).x - to.x, (guest.goal ?? guest).z - to.z) > 0.6));
    } else if (guest.busy) await t.wait(0.2);
    else {
      if (cat.pose !== "sit") await t.for(cat.be("sit"));
      if (!greeted) await p.meow();
      greeted = true;
      const next = w.time + some(1.5, 3);
      await t.until(() => guest.busy || w.time > next);
      if (!guest.busy) cat.slowBlink();
    }
  }
};

/** What she watches on each of the places where she likes to be, how she lies there, and for how long. */
const LIKES: { name: PerchName; pose: PoseName; long: [number, number] }[] = [
  { name: "window", pose: "hers", long: [16, 26] },
  { name: "music", pose: "sit", long: [14, 20] },
  { name: "desk", pose: "loaf", long: [14, 22] },
  { name: "bench", pose: "sleep", long: [18, 28] },
];

/** A point on the record that goes round with it. */
const turning = (w: World) => {
  const { x, y, z } = w.stage.interior.files.pack.about.places.player;
  const start = w.time;
  return () => at(x + 0.1 * Math.cos((w.time - start) * 1.4), y + 0.02, z + 0.1 * Math.sin((w.time - start) * 1.4));
};

/** Lies behind the paper, where the small visitor cannot see her yet. */
const waiting = (own: Spot, facing: number) => async (t: Take, w: World, p: Prowl) => {
  const { cat } = w;
  cat.look(null);
  await p.to("table", "lie", { own, facing });
  for (;;) {
    await t.wait(some(3, 6));
    cat.slowBlink();
  }
};

/** What Muezza does by herself. Each one goes on until the tour asks for something else. */
export const PROWLS = {
  /** Lies in the sun on the window seat, as she does in the photo. */
  sun: async (t: Take, w: World, p: Prowl) => {
    const { cat } = w;
    cat.look(null);
    await p.to("window", "hers");
    for (;;) {
      await t.wait(some(7, 12));
      if (Math.random() < 0.5) cat.slowBlink();
    }
  },
  /** Hears the visitor come in, and goes to meet them. */
  greet: async (t: Take, w: World, p: Prowl) => {
    const { cat, guest } = w;
    t.last(() => (cat.glad = 0.7));
    // She hears them before the door opens.
    cat.look(guest.z < -2.4 ? at(2.2, 1.2, -2.5) : eyes(guest));
    cat.glad = 1;
    await t.wait(0.8);
    await p.down();
    cat.look(eyes(guest));
    // They meet where the visitor will stand.
    const { spot, facing } = MEETING;
    await p.walk({ x: spot.x + Math.sin(facing) * 0.6 - Math.cos(facing) * 0.07, z: spot.z + Math.cos(facing) * 0.6 + Math.sin(facing) * 0.07 }, facing + Math.PI, "trot");
    await t.for(cat.be("sit"));
    await p.meow();
    for (;;) {
      await t.wait(some(3, 5));
      cat.slowBlink();
    }
  },
  /** Follows the visitor to Zuhayr, and jumps onto their lap. */
  lap: async (t: Take, w: World, p: Prowl) => {
    const { cat, host, guest } = w;
    if (w.perch !== "lap") {
      cat.look(eyes(host));
      await p.down();
      await p.walk({ x: 0.14, z: -0.42 }, -2.2, "trot");
      await t.for(cat.be("sit"));
      await t.wait(1.2);
    }
    await p.lap();
    cat.look(eyes(guest));
    cat.purring = true;
    t.last(() => (cat.purring = false));
    for (;;) {
      await t.wait(some(3, 6));
      cat.slowBlink();
      cat.look(Math.random() < 0.5 ? eyes(guest) : null);
    }
  },
  /** Sits beside the record player and watches the record turn. */
  music: async (t: Take, w: World, p: Prowl) => {
    const { cat } = w;
    cat.look(null);
    await p.to("music", "sit");
    for (;;) {
      cat.look(turning(w));
      await t.wait(some(5, 8));
      cat.look(eyes(w.guest));
      await t.wait(some(1.5, 3));
      cat.slowBlink();
      await t.wait(1.6);
    }
  },
  /** Lies beside the visitor on the window seat, while they read on the laptop. */
  beside: async (t: Take, w: World, p: Prowl) => {
    const { cat, guest } = w;
    cat.look(null);
    await p.to("window", "loaf", BESIDE);
    for (;;) {
      await t.wait(some(3, 6));
      cat.look(() => w.lidAt());
      await t.wait(some(3, 5));
      cat.slowBlink();
      cat.look(Math.random() < 0.5 ? eyes(guest) : null);
    }
  },
  /** Comes closer when there are animals on the screen, and pats them. */
  screen: async (t: Take, w: World, p: Prowl) => {
    const { cat, guest } = w;
    cat.look(() => w.lidAt());
    t.last(() => (cat.tilted.goal = 0));
    await p.to("window", "sit", CLOSE);
    await t.wait(1.2);
    for (;;) {
      const back = some(-0.03, 0.05);
      await p.pat("L", (out) => w.onLaptop(back, 0.02, 0.15, out), () => w.play("tap", cat.eyesAt(), 0.35), 2);
      // She tilts her head at what she sees.
      cat.tilted.goal = Math.random() < 0.5 ? 0.3 : -0.3;
      await t.wait(some(1.4, 2.2));
      cat.tilted.goal = 0;
      cat.look(eyes(guest));
      await t.wait(some(1.2, 2.2));
      cat.look(() => w.lidAt());
      await t.wait(some(1, 2));
    }
  },
  /** Waits behind the paper CV, to the right of the first chapters. */
  behind: waiting({ x: 1.4, z: 0.725 }, -HALF),
  /** Waits there to the left of the last chapters. */
  beyond: waiting({ x: 0.97, z: 0.725 }, HALF),
  /** Puts her head over the edge of the paper, like a giant, to find out who walks there. */
  giant: async (t: Take, w: World, p: Prowl) => {
    const { cat } = w;
    const watcher = () => w.stage.camera.position;
    cat.look(watcher);
    await p.to("table", "stand", { own: { ...behind(w), z: 0.748 } });
    await t.for(cat.be("sniff", 1.2));
    for (;;) {
      await t.wait(some(2, 3));
      cat.slowBlink();
      cat.tilted.goal = Math.random() < 0.5 ? 0.12 : -0.12;
      await t.wait(some(1.5, 2.5));
      cat.tilted.goal = 0;
    }
  },
  /** Looks over the edge at the paper birds, and tries to catch one. */
  birds: async (t: Take, w: World, p: Prowl) => {
    const { cat, cv } = w;
    const bird = new Vector3();
    const flying = (out: Vector3) => w.paperPlace(cv.bird.x, cv.bird.y, cv.bird.z, out);
    cat.look(() => flying(bird));
    await p.to("table", "peek", { own: behind(w) });
    for (;;) {
      await t.wait(some(1.6, 2.6));
      // Only when it comes near enough.
      await t.until(() => Math.abs(flying(bird).x - cat.x) < 0.09);
      await p.pat(bird.x > cat.x ? "L" : "R", flying, undefined, 1);
    }
  },
  /** Lies on the desk and watches the work. When the small printer writes something, she sits up and pats the paper. */
  desk: async (t: Take, w: World, p: Prowl) => {
    const { cat, receipt, host, guest } = w;
    const paper = (out: Vector3) => receipt.at(Math.max(0, receipt.out - 0.03), out);
    const hands = () => host.figure.place[host.figure.at.handR];
    cat.look(null);
    await p.to("desk", receipt.printing ? "sit" : "loaf");
    for (;;) {
      if (receipt.printing) {
        cat.look(() => paper(new Vector3()));
        await t.for(cat.be("sit"));
        await t.until(() => !receipt.printing);
        await t.wait(0.25);
        await p.pat("L", paper, () => receipt.touch(), 2);
      } else {
        const next = [hands, eyes(guest), null][Math.floor(Math.random() * 3)];
        cat.look(receipt.out > 0.02 && cat.pose === "sit" ? () => paper(new Vector3()) : next);
        if (Math.random() < 0.4) cat.slowBlink();
        const until = w.time + some(2, 4);
        await t.until(() => receipt.printing || w.time > until);
      }
    }
  },
  /** Goes to the keyboard and writes a line of her own with both paws. */
  type: async (t: Take, w: World, p: Prowl) => {
    const { cat, screens, guest, host } = w;
    cat.look(KEYS);
    await p.to("desk", "sit", TYPING);
    await t.wait(0.3);
    // Both paws lie on the keys, and she kneads them in turns.
    const lift = { L: 1, R: 1 };
    const sides = ["L", "R"] as const;
    t.last(() => sides.forEach((side) => cat.lower(side)));
    for (const side of sides) cat.reach(side, () => at(KEYS.x + (side === "L" ? 0.1 : 0.12) + 0.03 * lift[side], KEYS.y + 0.02 + 0.075 * lift[side], KEYS.z + (side === "L" ? 0.045 : -0.035)));
    await t.wait(0.3);
    for (let i = 0; i < PRESSES; i++) {
      const side = sides[i % 2];
      await t.move(0.13, (v) => (lift[side] = 1 - v));
      screens.paw(1 / PRESSES);
      w.play("keys", KEYS, 1);
      await t.move(0.2, (v) => (lift[sides[1 - (i % 2)]] = v));
    }
    await t.wait(0.3);
    for (const side of sides) cat.lower(side);
    // And looks round for applause.
    cat.look(eyes(guest));
    await t.wait(1);
    for (;;) {
      cat.slowBlink();
      cat.look(Math.random() < 0.5 ? eyes(host) : eyes(guest));
      await t.wait(some(2, 3.5));
    }
  },
  /** Sleeps on the bench under the reviews. */
  sleep: async (t: Take, w: World, p: Prowl) => {
    w.cat.look(null);
    await p.nap();
    await t.until(() => false);
  },
  /** Wakes up there, stretches, and looks who has come. */
  wake: async (t: Take, w: World, p: Prowl) => {
    const { cat, guest } = w;
    cat.look(eyes(guest));
    if (cat.pose === "sleep") {
      await t.wait(0.8);
      await p.rise();
    } else await p.to("bench", "loaf");
    await p.stretch();
    await t.for(cat.be("sit"));
    cat.look(eyes(guest));
    for (;;) {
      await t.wait(some(2, 4));
      cat.slowBlink();
    }
  },
  /** Goes where she likes while the visitor looks around alone: after them for a while, then to one of her places, and back. */
  roam: async (t: Take, w: World, p: Prowl) => {
    const { cat, guest } = w;
    let next = Math.floor(Math.random() * LIKES.length);
    for (;;) {
      await follow(t, w, p, some(15, 24));
      if (Math.random() < 0.6) await p.wash();
      // Never twice to the same place.
      next = (next + 1 + Math.floor(Math.random() * (LIKES.length - 1))) % LIKES.length;
      const { name, pose, long } = LIKES[next];
      cat.look(null);
      await (pose === "sleep" ? p.nap() : p.to(name, pose));
      const until = w.time + some(...long);
      while (w.time < until) {
        if (pose !== "sleep") cat.look(Math.random() < 0.4 ? eyes(guest) : name === "music" ? turning(w) : null);
        await t.wait(some(2.5, 5));
        if (pose !== "sleep") cat.slowBlink();
      }
      await (pose === "sleep" ? p.rise() : t.for(cat.be("stand")));
      await p.stretch();
    }
  },
  /** Stays where she is when somebody comes to stroke her. */
  wait: async (t: Take, w: World, p: Prowl) => {
    const { cat, guest } = w;
    await t.until(() => !cat.flying);
    cat.look(eyes(guest));
    if (!w.perch) await t.for(cat.turnTo(Math.atan2(guest.x - cat.x, guest.z - cat.z)));
    // Lying down is fine too, but she wakes up.
    if (cat.pose === "sleep") {
      await p.rise();
      await t.for(cat.be("loaf"));
    } else if (!w.perch || cat.pose === "stand" || cat.walking) await t.for(cat.be("sit"));
    for (;;) {
      await t.wait(some(3, 6));
      cat.slowBlink();
    }
  },
  /** Hears the food in the tin, comes running, waits beside her bowl until it is full, and eats. */
  eat: async (t: Take, w: World, p: Prowl) => {
    const { cat, guest, hers } = w;
    t.last(() => {
      cat.nod = 0;
      cat.eager = 1;
      cat.glad = 0.7;
      cat.mouth.goal = cat.tongue.goal = 0;
    });
    await t.until(() => !cat.flying);
    cat.look(eyes(guest));
    // Whoever sleeps goes on sleeping until there is something to hear.
    await t.until(() => hers.heard || hers.food > 0);
    if (cat.pose === "sleep") await p.rise();
    cat.glad = 1;
    cat.look(() => hers.tinAt());
    await p.meow();
    cat.eager = 1.35;
    await p.walk(EATING.spot, EATING.facing, "trot");
    cat.eager = 1;
    if (hers.food < 0.97) {
      await t.for(cat.be("sit"));
      await p.meow();
      await t.until(() => hers.food >= 0.97 || (hers.food > 0 && !hers.held));
      await t.wait(0.3);
    }
    cat.look(null);
    await t.for(cat.be("eat", 0.7));
    while (hers.food > 0) {
      // A mouthful: down to it, and then she chews.
      await t.move(0.22, (v) => (cat.nod = 0.06 + 0.12 * v));
      cat.mouth.goal = 0.4;
      await t.wait(0.12);
      hers.food = Math.max(0, hers.food - some(0.14, 0.18));
      await t.move(0.2, (v) => (cat.nod = 0.18 - 0.12 * v));
      for (let i = 0; i < 2; i++) {
        w.play("crunch", cat.eyesAt(), some(0.6, 1));
        cat.mouth.goal = 0.05;
        await t.wait(0.13);
        cat.mouth.goal = 0.22;
        await t.wait(0.1);
      }
    }
    hers.helpings++;
    cat.nod = 0;
    cat.mouth.goal = 0;
    cat.look(eyes(guest));
    await t.for(cat.be("sit"));
    // She licks what is left from her nose.
    for (let i = 0; i < 3; i++) {
      cat.mouth.goal = 0.18;
      cat.tongue.goal = 1;
      await t.wait(0.2);
      cat.tongue.goal = 0;
      await t.wait(0.22);
    }
    cat.mouth.goal = 0;
    for (;;) {
      await t.wait(some(2, 4));
      cat.slowBlink();
    }
  },
  /** Waits for the ball to be thrown, runs after it, pats it once or twice, and sends it back to the visitor. */
  chase: async (t: Take, w: World, p: Prowl) => {
    const { cat, guest, floor, hers } = w;
    const { ball } = hers;
    t.last(() => {
      cat.eager = 1;
      cat.glad = 0.7;
      cat.tilted.goal = 0;
      ball.thrown = false;
    });
    await t.until(() => !cat.flying);
    cat.look(() => ball.at);
    if (cat.pose === "sleep") await p.rise();
    const off = () => Math.hypot(ball.at.x - cat.x, ball.at.z - cat.z);
    const way = () => Math.atan2(ball.at.x - cat.x, ball.at.z - cat.z);
    /** A place on the floor from which the ball is just in front of her paws. */
    const behindIt = () => ({ x: ball.at.x - Math.sin(way()) * 0.2, z: ball.at.z - Math.cos(way()) * 0.2 });
    /** Runs after it for as long as it rolls, and further until it lies in front of her. */
    const reach = async () => {
      const until = w.time + 7;
      cat.eager = 1.7;
      let goal: Spot | null = null;
      let there = true;
      while (w.time < until && (off() > 0.3 || ball.speed.length() > 0.5)) {
        // To where it will be in a moment. She only changes her mind when it goes somewhere else, because every change costs her a step.
        const lead = { x: ball.at.x + ball.speed.x * 0.35, z: ball.at.z + ball.speed.z * 0.35 };
        const next: Spot = floor.clear(lead) > 0.05 ? lead : { x: ball.at.x, z: ball.at.z };
        if (!goal || Math.hypot(next.x - goal.x, next.z - goal.z) > (there ? 0.06 : 0.3)) {
          goal = next;
          const from = Math.atan2(goal.x - cat.x, goal.z - cat.z);
          if (Math.hypot(goal.x - cat.x, goal.z - cat.z) > 0.24) {
            there = false;
            const mine = goal;
            void quiet(p.walk({ x: goal.x - Math.sin(from) * 0.2, z: goal.z - Math.cos(from) * 0.2 }, undefined, "trot").then(() => {
              if (goal === mine) there = true;
            }));
            await t.until(() => there || cat.walking);
          } else there = true;
        } else if (there && ball.speed.length() < 0.1) break;
        const later = w.time + 0.25;
        await t.until(() => w.time > later || (off() < 0.28 && ball.speed.length() < 0.4));
      }
      cat.eager = 1.2;
      if (off() > 0.34) await p.walk(behindIt(), way());
      await t.for(cat.turnTo(way()));
    };
    /** A place some way off with room around it, rather ahead of her than behind her. */
    const onwards = (): Spot => {
      let best: Spot = { x: ball.at.x, z: ball.at.z };
      let most = -Infinity;
      for (let i = 0; i < 40; i++) {
        const [turn, far] = [cat.facing + some(-2.4, 2.4), some(0.5, 1)];
        const spot = { x: ball.at.x + Math.sin(turn) * far, z: ball.at.z + Math.cos(turn) * far };
        const open = Math.min(...[0.4, 0.7, 1].map((k) => floor.clear({ x: mix(ball.at.x, spot.x, k), z: mix(ball.at.z, spot.z, k) })));
        const good = 3 * Math.min(open, 0.4) - 0.3 * Math.abs(wrap(turn - cat.facing)) + 0.3 * far;
        if (good > most) [best, most] = [spot, good];
      }
      return best;
    };
    const pat = async (to: Spot) => {
      const side = Math.sin(Math.atan2(to.x - cat.x, to.z - cat.z) - cat.facing) > 0 ? "R" : "L";
      await p.pat(side, (out) => out.copy(ball.at).setY(BALL * 1.7), () => {
        w.play("bounce", ball.at, 0.25);
        ball.roll(to);
      }, 1);
    };
    for (;;) {
      if (!ball.thrown) {
        // She sits where she can see it, and does not take her eyes off it.
        await p.down();
        if (Math.hypot(guest.x - cat.x, guest.z - cat.z) > 1.7) {
          const from = Math.atan2(cat.x - guest.x, cat.z - guest.z);
          await p.walk(floor.nearest({ x: guest.x + Math.sin(from) * 0.95, z: guest.z + Math.cos(from) * 0.95 }), from + Math.PI, "trot");
        }
        if (!ball.thrown) await t.for(cat.turnTo(way()));
        if (!ball.thrown) await t.for(cat.be("sit"));
        while (!ball.thrown) {
          cat.tilted.goal = Math.random() < 0.5 ? 0 : some(-0.26, 0.26);
          const next = w.time + some(0.8, 1.8);
          await t.until(() => ball.thrown || w.time > next);
        }
        cat.tilted.goal = 0;
      }
      cat.glad = 1;
      await p.down();
      await reach();
      // Down low, with a wiggle, and onto it: it slips away from under her.
      for (let i = 0; i < 2; i++) {
        await pat(onwards());
        await reach();
      }
      // And back to whoever threw it.
      const from = Math.atan2(ball.at.x - guest.x, ball.at.z - guest.z);
      const home = floor.nearest({ x: guest.x + Math.sin(from) * 0.5, z: guest.z + Math.cos(from) * 0.5 });
      if (Math.hypot(home.x - ball.at.x, home.z - ball.at.z) > 0.25) {
        await pat(home);
        await t.wait(0.35);
        // She trots after it, and is there when they pick it up.
        await p.walk(floor.nearest({ x: guest.x + Math.sin(from) * 0.95, z: guest.z + Math.cos(from) * 0.95 }), from + Math.PI, "trot");
      }
      await t.until(() => ball.still || ball.held);
      ball.thrown = false;
    }
  },
  /** Sits in front of the two people and looks into the camera. */
  photo: async (t: Take, w: World, p: Prowl) => {
    const { cat, stage } = w;
    cat.look(() => stage.camera.position);
    await p.walk(POSING.spot, POSING.facing, "trot");
    await t.for(cat.be("sit"));
    await t.until(() => false);
  },
  /** Leaves her to a scene of the tour. */
  scene: async () => {},
} as const;

export type Prowling = keyof typeof PROWLS;

/** Where she stands to eat, and the way she faces there. */
export const EATING = { spot: { x: BOWL.x - 0.236, z: BOWL.z + 0.02 }, facing: HALF + 0.08 };

/** Where she sits for the photo, in front of the two people. */
export const POSING = { spot: { x: -0.59, z: 0.78 }, facing: 0 };

/** Where the visitor stands when they have come in, and where they look. */
export const MEETING = { spot: { x: 1.25, z: -0.5 }, facing: -1.78 };
