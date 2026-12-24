import { Vector3 } from "three";
import type { StopId } from "@/constants/tour";
import type { Shot } from "./camera";
import { quiet, type Take } from "./clock";
import { TINY } from "./cv";
import { clamp, ease, mix } from "./numbers";
import type { Spot } from "./path";
import type { HandGoal, Seat } from "./person";
import { BILL, BILLS } from "./receipt";
import { SESSION } from "./screens";
import { JUMP, type World } from "./world";

export type Act = (t: Take, w: World) => Promise<void>;

const at = (x: number, y: number, z: number) => new Vector3(x, y, z);
const HALF = Math.PI / 2;

/** The room from outside, with two of its walls taken away. */
export const WHOLE: Shot = { eye: at(8.4, 5.4, 9.6), at: at(0, 0.95, 0), fov: 24, back: 1, crop: 0, hand: 0.6 };

/** Where the visitor stands to reach every book on the shelf. */
const AT_SHELF: Spot = { x: 2.2, z: -0.62 };

/** What the visitor does from scene to scene. */
export class Cast {
  constructor(
    private readonly t: Take,
    private readonly w: World,
  ) {}

  /** Moves one of the things in the room from where it is now. A movement that was cut short takes less time. */
  async to(name: "door" | "lap" | "lid" | "out" | "open" | "small" | "near" | "needle", goal: number, seconds: number, curve = ease) {
    const { prop } = this.w;
    const from = prop[name];
    const left = Math.abs(goal - from);
    if (left < 1e-4) return;
    await this.t.move(Math.max(0.12, seconds * left), (v) => (prop[name] = mix(from, goal, v)), curve);
    prop[name] = goal;
  }

  /** Puts away what the visitor still holds, unless this scene goes on with it. */
  async ready(keep?: "laptop" | "book" | "paper") {
    const { w } = this;
    const { prop, guest } = w;
    const holds = { laptop: prop.lap > 0 || prop.lid > 0, book: prop.out > 0, paper: w.inPaper || prop.small > 0 };
    guest.lean(0);
    guest.crouch(0);
    guest.tilt(0);
    guest.face.smile.goal = 0.35;
    if (!keep || !holds[keep]) {
      if (!holds.laptop && !holds.book) this.free();
      await this.comeIn();
    }
    if (keep !== "book" && holds.book) await this.shelve();
    if (keep !== "laptop" && holds.laptop) await this.putLaptopBack();
    if (keep !== "paper" && holds.paper) await this.leavePaper();
    if (!keep) this.free();
  }

  /** Lets in a visitor who is still outside, and closes the door behind them. */
  private async comeIn() {
    const { t, w } = this;
    const { guest, prop } = w;
    if (guest.z < -2.3 && !w.inPaper) {
      w.play("door", at(2.2, 1, -2.5));
      await this.to("door", 1, 1.1);
      await t.for(guest.walk([{ x: 2.26, z: -2.2 }, { x: 2, z: -1.5 }], -0.6, 1.1));
    }
    if (prop.door > 0)
      void this.to("door", 0, 1.4).then(
        () => w.play("clasp", at(2.2, 1, -2.5)),
        () => {},
      );
  }

  free() {
    const { guest } = this.w;
    for (const side of ["L", "R"] as const) {
      guest.release(side);
      guest.relax(side);
    }
    guest.look(null);
  }

  async go(spot: Spot, facing: number, pace = 1) {
    const { guest, host, floor, inPaper } = this.w;
    if (inPaper) return this.t.for(guest.walk([spot], facing, pace));
    if (Math.hypot(spot.x - guest.x, spot.z - guest.z) < 0.08 && !guest.seated && !guest.busy) return this.t.for(guest.turnTo(facing));
    if (guest.seated) await this.t.for(guest.rise(0.95));
    const way = floor.way({ x: guest.x, z: guest.z }, spot, [{ x: host.x, z: host.z, r: 0.42 }]);
    await this.t.for(guest.walk(way, facing, pace));
  }

  async sit(seat: Seat) {
    const { guest } = this.w;
    if (guest.seated >= 1) return;
    await this.go(guest.before(seat), seat.facing, 1.15);
    this.w.play("sit", at(seat.x, seat.high, seat.z));
    await this.t.for(guest.sit(seat));
  }

  // ------------------------------------------------ the travel laptop

  /** Both hands at the sides of the laptop. */
  private holdLaptop(side: "L" | "R") {
    const sign = side === "L" ? -1 : 1;
    return (): HandGoal => ({ at: this.w.onLaptop(0.12, -0.012, sign * 0.196), along: at(0.96, 0.04, -sign * 0.1).normalize(), back: at(-0.05, -0.3, sign).normalize(), elbow: at(-0.3, -0.75, sign * 0.7) });
  }

  /** A hand on the edge of the lid. */
  private holdLid() {
    return (): HandGoal => {
      const { w } = this;
      const angle = 1.92 * w.prop.lid;
      const edge = w.onLaptop(-0.108 + Math.cos(angle) * 0.2, 0.012 + Math.sin(angle) * 0.2, 0.05);
      return { at: edge.add(at(-0.105, 0.035 + 0.03 * w.prop.lid, 0)), along: at(1, -0.12 - 0.2 * w.prop.lid, -0.1).normalize(), back: at(0.1, 1, 0.1).normalize(), elbow: at(-0.35, -0.7, 0.75) };
    };
  }

  async takeLaptop() {
    const { t, w } = this;
    const { guest, prop, seats } = w;
    w.screens.fetch();
    await this.sit(seats.window);
    guest.look(() => w.lidAt());
    if (prop.lap < 1) {
      await t.for(Promise.all([guest.hand("R", this.holdLaptop("R"), 0.65), guest.hand("L", this.holdLaptop("L"), 0.75)]));
      w.play("laptop", w.laptopAt().at);
      await this.to("lap", 1, 0.95);
    }
    if (prop.lid < 1) {
      await t.for(guest.hand("R", this.holdLid(), 0.4));
      w.play("laptop", w.laptopAt().at, 0.7);
      await this.to("lid", 1, 0.8);
    }
  }

  /** The finger on the touchpad of the laptop. */
  readonly touch = { x: 0, y: 0 };
  async useLaptop() {
    const { guest } = this.w;
    guest.grip("R", [0.12, 0.42, 0.5, 0.55], 0.35);
    await this.t.for(guest.hand("R", () => ({ at: this.w.onLaptop(0.175 - this.touch.y, 0.052, 0.035 + this.touch.x), along: at(1, -0.24, -0.12).normalize(), back: at(0.2, 1, 0.12).normalize(), elbow: at(-0.35, -0.7, 0.75) }), 0.45));
  }

  private async putLaptopBack() {
    const { t, w } = this;
    const { guest, prop } = w;
    if (prop.lid > 0) {
      await t.for(guest.hand("R", this.holdLid(), 0.35));
      await this.to("lid", 0, 0.5);
      w.play("laptop", w.laptopAt().at, 0.8);
    }
    if (prop.lap > 0) {
      await t.for(Promise.all([guest.hand("R", this.holdLaptop("R"), 0.3), guest.hand("L", this.holdLaptop("L"), 0.3)]));
      await this.to("lap", 0, 0.7);
      w.play("laptop", w.laptopAt().at, 0.6);
    }
  }

  // ------------------------------------------------ the books on the shelf

  async takeBook(index: number) {
    const { t, w } = this;
    const { guest, prop, books } = w;
    if (prop.out > 0 && prop.book !== index) await this.shelve();
    if (prop.out <= 0) {
      await this.go(AT_SHELF, HALF);
      prop.book = index;
      books.print(index);
      const { at: home } = books.volumes[index].home;
      guest.look(at(home.x, home.y + 0.2, home.z));
      guest.grip("R", 0.16, 0.12);
      await t.for(guest.hand("R", () => w.spineGrip(), 0.7, 0.02));
      guest.grip("R", 0.45, 0.5);
      w.play("book", home, 0.8);
    }
    guest.look(() => w.books.volumes[index].root.localToWorld(at(0.05, 0.17, 0)));
    const out = quiet(this.to("out", 1, 1.5));
    await t.wait(prop.out < 0.4 ? 0.55 : 0);
    guest.grip("R", 0.3, 0.3);
    guest.grip("L", 0.3, 0.3);
    const hands = quiet(Promise.all([guest.hand("L", () => books.grip(index, "L"), 0.8, 0.02), guest.hand("R", () => books.grip(index, "R"), 0.8, 0.02)]));
    await out;
    await t.for(hands);
    w.play("page", books.volumes[index].root.position);
    await this.to("open", 1, 0.85);
  }

  private async shelve() {
    const { t, w } = this;
    const { guest, prop, books } = w;
    await this.to("open", 0, 0.4);
    if (guest.busy || Math.hypot(guest.x - AT_SHELF.x, guest.z - AT_SHELF.z) > 0.2) await this.go(AT_SHELF, HALF);
    guest.release("L", 0.4);
    const hand = quiet(guest.hand("R", () => w.spineGrip(), 0.55, 0));
    await this.to("out", 0, 0.95);
    w.play("book", books.volumes[prop.book].home.at, 0.6);
    await t.for(hand);
    guest.release("R", 0.45);
  }

  // ------------------------------------------------ the paper world on the table

  /** Opens the CV and jumps into it. */
  async enterPaper(chapter: number) {
    const { t, w } = this;
    const { guest, cv, prop, hop } = w;
    if (w.inPaper && prop.small >= 1) return;
    if (prop.small <= 0) {
      await this.go(JUMP, Math.atan2(1.12 - JUMP.x, 1.0 - JUMP.z), 1.1);
      if (cv.unfolded < 1) {
        guest.look(at(1.22, 0.85, 0.98));
        guest.grip("R", 0.2, 0.2);
        await t.for(guest.hand("R", () => ({ at: at(0.86 + 0.16 * clamp(cv.unfolded * 2), 0.88 + 0.1 * Math.sin(Math.PI * clamp(cv.unfolded * 1.6)), 1.2 + 0.06 * clamp(cv.unfolded * 2)), along: at(0.85, -0.2, -0.5).normalize(), back: at(0.1, 1, 0.1).normalize() }), 0.6));
        w.play("paper", at(1.22, 0.8, 0.98));
        const from = cv.unfolded;
        const opening = quiet(t.move(2.4 * (1 - from), (v) => (cv.unfolded = mix(from, 1, v))));
        await t.wait(1.1);
        guest.release("R");
        guest.relax("R");
        await opening;
      }
      // Bends the knees, and jumps.
      hop.paper = { ...cv.stands[chapter] };
      hop.room = { x: guest.x, z: guest.z };
      guest.look(null);
      guest.crouch(1);
      guest.lean(0.25);
      await t.wait(0.35);
      guest.crouch(0);
      guest.lean(0);
      w.play("hop");
    }
    w.pan.set(hop.paper.x);
    const from = prop.small;
    await t.move(Math.max(0.2, 1.15 * (1 - from)), (v) => {
      prop.small = mix(from, 1, v);
      guest.lift = Math.sin(Math.PI * prop.small) * 0.3;
    }, (v) => v);
    guest.lift = 0;
    prop.small = 1;
    const facing = guest.facing;
    guest.stand({ ...hop.paper, facing });
    w.inPaper = true;
    guest.crouch(0.6);
    w.play("step", undefined, 0.6);
    await t.wait(0.15);
    guest.crouch(0);
  }

  /** Jumps back down to the floor. */
  async leavePaper() {
    const { t, w } = this;
    const { guest, prop, hop, cv } = w;
    if (w.inPaper) {
      hop.paper = { x: guest.x, z: guest.z };
      hop.room = { ...JUMP };
      guest.crouch(0.8);
      await t.wait(0.2);
      guest.crouch(0);
      w.play("hop", undefined, 0.8);
      const { facing } = guest;
      guest.stand({ ...hop.room, facing });
      w.inPaper = false;
    }
    const from = prop.small;
    await t.move(Math.max(0.2, 0.95 * from), (v) => {
      prop.small = mix(from, 0, v);
      guest.lift = Math.sin(Math.PI * prop.small) * 0.25;
    }, (v) => v);
    guest.lift = 0;
    prop.small = 0;
    cv.closeAll();
    guest.crouch(0.5);
    w.play("step");
    await t.wait(0.12);
    guest.crouch(0);
  }

  /** Goes along the paper to a chapter, which stands up when they come. */
  async chapter(index: number) {
    const { t, w } = this;
    const { guest, cv } = w;
    const place = cv.stands[index];
    await this.ready("paper");
    if (!w.inPaper) await this.enterPaper(index);
    cv.showUpTo(index);
    w.play("pop");
    guest.look(null);
    // From far away the visitor starts nearer, out of the picture.
    const far = place.x - guest.x;
    if (Math.abs(far) > 5.5) guest.stand({ x: place.x - Math.sign(far) * 3.4, z: place.z, facing: Math.sign(far) * HALF });
    await t.for(guest.walk([place], Math.PI * 0.86, 1.1));
  }

  // ------------------------------------------------ manners

  /** Waves with the right hand. */
  async wave(who: "guest" | "host", seconds = 1.6) {
    const { t, w } = this;
    const person = w[who];
    const start = person.time;
    person.grip("R", 0.06, 0.1);
    const goal = (): HandGoal => {
      const swing = Math.sin((person.time - start) * 9) * 0.32;
      const [sin, cos] = [Math.sin(person.facing), Math.cos(person.facing)];
      const place = (right: number, up: number, front: number) => at(person.x * 0 + right * -cos + front * sin, up, right * sin + front * cos);
      const hips = person.figure.place[person.figure.at.chest];
      return { at: place(0.34 + swing * 0.12, 0, 0.16).add(at(hips.x, hips.y + 0.24, hips.z)), along: place(swing, 1, 0.05).normalize(), back: place(0, 0, -1), elbow: place(0.7, -0.75, 0.1) };
    };
    await t.for(person.hand("R", goal, 0.5));
    await t.wait(seconds);
    person.release("R", 0.55);
    person.relax("R");
  }

  /** Talks with the hands, for this long. */
  async explain(who: "host" | "guest", seconds: number) {
    const { t, w } = this;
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
    person.grip("L", [0.12, 0.2, 0.26, 0.3], 0.15);
    person.grip("R", [0.12, 0.2, 0.26, 0.3], 0.15);
    void person.hand("R", goal("R"), 0.7).catch(() => {});
    await t.wait(0.5);
    void person.hand("L", goal("L"), 0.8).catch(() => {});
    await t.wait(Math.max(0.2, seconds - 1));
    person.release("L", 0.8);
    person.release("R", 0.7);
  }
}

/** The eyes of somebody in the room. */
const eyesOf = (w: World, who: "guest" | "host") => () => {
  const { figure } = w[who];
  return figure.spot("head", 0, 1.53, 0.05, new Vector3());
};

const lampsOff = { pendant: 0, stand: 0, desk: 0, sign: 0 };

// ------------------------------------------------------------------------------------------------ the scenes

const welcome: Act[] = [
  async (t, w) => {
    const c = new Cast(t, w);
    const { guest, rig, host } = w;
    w.toMood({ hour: 0.05, ...lampsOff, screens: 0.4 });
    w.screens.still("review");
    w.hostDoes("work");
    const outside = guest.z < -2.4;
    if (!outside) await c.ready();
    void rig.go({ eye: at(-0.35, 1.5, 1.35), at: at(2.02, 1.12, -2.3), fov: 38, blur: 0.02, back: 0.5 }, 3.4).catch(() => {});
    if (outside) {
      guest.stand({ x: 2.24, z: -3.02, facing: 0 });
      await t.wait(1.9);
      guest.look(at(1.2, 1.4, 0));
      const handle = (): HandGoal => {
        const { pivot } = w.stage.interior.movers.door;
        const place = pivot.localToWorld(at(0.8, 1.05, -0.12));
        return { at: place, along: at(0.05, 0.1, 1).applyQuaternion(pivot.quaternion).normalize(), back: at(0.9, 0.35, -0.3).normalize() };
      };
      void guest.hand("L", handle, 0.5).catch(() => {});
      await t.wait(0.4);
      w.play("door", at(2.2, 1, -2.5));
      const door = quiet(c.to("door", 1, 1.5));
      await t.wait(0.65);
      guest.release("L", 0.7);
      const walk = quiet(guest.walk([{ x: 2.26, z: -2.2 }, { x: 2.0, z: -1.45 }, { x: 1.25, z: -0.5 }], -1.15, 0.95));
      await door;
      await t.wait(0.7);
      void rig.go({ eye: at(-1.05, 1.42, 1.15), at: at(1.0, 1.1, -0.85), fov: 40, blur: 0.02, back: 0.5 }, 3).catch(() => {});
      void c.to("door", 0, 1.7).then(
        () => w.play("clasp", at(2.2, 1, -2.5)),
        () => {},
      );
      await t.for(walk);
    } else await c.go({ x: 1.25, z: -0.5 }, -1.15);
    // Looks around the room.
    guest.face.smile.goal = 0.7;
    guest.look(at(2.8, 1.5, -0.5));
    await t.wait(1.1);
    guest.look(at(-3, 1.3, -0.3));
    await t.wait(1.2);
    guest.look(eyesOf(w, "host"));
    void host;
    await t.wait(0.4);
  },
  async (t, w) => {
    const c = new Cast(t, w);
    const { guest, host, rig } = w;
    w.toMood({ hour: 0.06, ...lampsOff, screens: 0.4 });
    await c.ready();
    void rig.go({ eye: at(0.98, 1.42, 1.95), at: at(0.12, 1.08, -0.85), fov: 32, blur: 0.02, back: 0.6 }, 2.8).catch(() => {});
    w.hostDoes("listen");
    guest.look(eyesOf(w, "host"));
    await c.go({ x: 0.72, z: -0.66 }, Math.atan2(-0.5 - 0.72, -0.96 + 0.66));
    await t.until(() => Boolean(host.seated) && w.prop.near < 0.05 && !host.busy);
    host.say(6.5);
    const wave = quiet(c.wave("host", 1.5));
    await t.wait(0.7);
    await c.wave("guest", 0.9);
    await wave;
    await t.wait(0.4);
    await c.explain("host", 3.6);
  },
  async (t, w) => {
    const c = new Cast(t, w);
    const { guest, rig } = w;
    w.toMood({ hour: 0.08, ...lampsOff, screens: 0.4 });
    await c.ready();
    void rig.go({ eye: at(0.95, 1.36, 0.42), at: at(-0.42, 1.06, -0.98), fov: 31, blur: 0.035, back: 0.6 }, 2.6).catch(() => {});
    w.hostDoes("listen");
    guest.look(eyesOf(w, "host"));
    const walk = quiet(c.go({ x: 0.84, z: -0.78 }, Math.atan2(-0.5 - 0.84, -0.96 + 0.78)));
    await t.wait(0.8);
    await c.explain("host", 5.5);
    await walk;
    guest.look(at(-0.9, 1.1, -2.1));
    await t.wait(1.2);
    guest.look(eyesOf(w, "host"));
  },
];

/** The window seat, with the visitor on it. */
const SEAT: Shot = { eye: at(-0.62, 1.42, 1.28), at: at(-2.45, 0.92, -0.28), fov: 37, blur: 0.02, back: 0.6, haze: 0.4 };

/** Five ways to look at the screen of the laptop, one for each product: where the camera is from the lid, and how much of the world it takes in. */
const ANGLES = [
  { eye: at(-0.54, 0.56, -0.52), fov: 23 },
  { eye: at(-0.5, 0.42, 0.56), fov: 24 },
  { eye: at(-0.4, 0.3, -0.12), fov: 38 },
  { eye: at(-0.62, 0.78, -0.3), fov: 25 },
  { eye: at(-0.48, 0.5, 0.36), fov: 26 },
];

/** Over the visitor's shoulder, at the screen of the laptop. */
const screen = (w: World, index: number): Shot => {
  const { eye, fov } = ANGLES[index % ANGLES.length];
  return { eye: () => w.lidAt().add(eye), at: () => w.lidAt().add(at(-0.02, -0.035, 0.0)), fov, blur: 0.012, back: 0.75, crop: 0.1, hand: 0.5, haze: 0.4 };
};

const product =
  (index: number): Act =>
  async (t, w) => {
    const c = new Cast(t, w);
    const { rig, screens, guest } = w;
    w.toMood({ hour: 0.12 + index * 0.025, ...lampsOff, screens: 0.5 });
    w.hostDoes("work");
    if (w.prop.lap < 1) void rig.go(SEAT, 2.6).catch(() => {});
    await c.ready("laptop");
    await c.takeLaptop();
    void rig.go(screen(w, index), 2.4).catch(() => {});
    await c.useLaptop();
    w.play("tap", w.lidAt());
    screens.open(index);
    guest.look(() => w.lidAt());
    await t.wait(1.5);
    // Reads the page from top to bottom, a piece at a time.
    for (const goal of [0.16, 0.34, 0.52, 0.72, 0.9]) {
      await t.move(0.16, (v) => (c.touch.y = -0.025 * v));
      screens.scroll.goal = goal;
      await t.move(0.4, (v) => (c.touch.y = -0.025 + 0.05 * v));
      await t.move(0.2, (v) => (c.touch.y = 0.025 * (1 - v)));
      await t.wait(1.25);
    }
  };

const products: Act[] = [
  async (t, w) => {
    const c = new Cast(t, w);
    const { rig, screens, guest } = w;
    w.toMood({ hour: 0.12, ...lampsOff, screens: 0.5 });
    w.hostDoes("work");
    screens.fetch();
    void rig.go(SEAT, 3).catch(() => {});
    await c.ready("laptop");
    screens.open(-1);
    await c.takeLaptop();
    guest.face.smile.goal = 0.6;
    await t.wait(0.5);
    await c.useLaptop();
    void rig.go(screen(w, 0), 2.4).catch(() => {});
    await t.wait(1.5);
  },
  ...[0, 1, 2, 3, 4].map(product),
];

const why: Act[] = [0, 1, 2, 3, 4, 5].map((index) => async (t, w) => {
  const c = new Cast(t, w);
  const { rig, prop } = w;
  w.toMood({ hour: 0.2 + index * 0.016, pendant: 0.35, stand: 0.6, desk: 0, sign: 0.4, screens: 0.6 });
  w.hostDoes("work");
  // From the side while the book is taken, and over the shoulder when it is open.
  void rig.go({ eye: at(1.42, 1.62, -1.72), at: at(2.42, 1.36, -0.5), fov: 40, blur: 0.02, back: 0.6 }, 2.4).catch(() => {});
  await c.ready("book");
  const taking = quiet(c.takeBook(index));
  await t.until(() => prop.book === index && prop.out > 0.55);
  const { root } = w.books.volumes[index];
  const pages = () => root.localToWorld(at(0.06, 0.16, 0));
  void rig.go({ eye: () => pages().add(at(-0.44, 0.78, 0.33)), at: () => pages().add(at(0, 0, 0.02)), fov: 27, blur: 0.015, back: 0.75, crop: 0.32, hand: 0.6 }, 2).catch(() => {});
  await taking;
  await t.wait(2.4);
});

/** Beside the small visitor, inside the paper. */
const inPaper = (w: World, dx = 0.1, near = 0): Shot => ({
  eye: () => w.paperPlace(w.pan.value + dx - 0.45, 1.28 + 2.05 - near * 0.5, -0.3 + 9.85 - near * 3),
  at: () => w.paperPlace(w.pan.value + dx, 1.28, -0.3),
  fov: 27,
  blur: 0.045 * 0.9,
  back: 0.8,
  crop: 0.42,
  hand: 0.35,
});

const cv: Act[] = [0, 1, 2, 3, 4, 5].map((index) => async (t, w) => {
  const c = new Cast(t, w);
  const { rig, guest, cv: book } = w;
  w.toMood({ hour: 0.4 + index * 0.03, pendant: 0.85, stand: 0.8, desk: 0.6, sign: 0.75, screens: 0.8 });
  w.hostDoes("work");
  if (!w.inPaper) {
    void rig.go({ eye: at(1.62, 1.5, 2.44), at: at(0.8, 0.98, 1.12), fov: 41, blur: 0.015, back: 0.6 }, 2.8).catch(() => {});
    await c.ready("paper");
    const jump = quiet(c.enterPaper(index));
    await t.until(() => w.prop.small > 0.04 || w.inPaper);
    void rig.go(inPaper(w), 1.9).catch(() => {});
    await jump;
  } else void rig.go(inPaper(w), 1.6).catch(() => {});
  await c.chapter(index);
  guest.look(() => guest.figure.spot("head", 0.7, 1.6, 2, new Vector3()));
  await t.wait(1.2);
  guest.look(null);
  void book;
  await t.wait(1.4);
});

const AT_DESK: Spot = { x: 0.34, z: -0.98 };

const claude: Act[] = [
  async (t, w) => {
    const c = new Cast(t, w);
    const { rig, guest, screens } = w;
    w.toMood({ hour: 0.88, pendant: 0.25, stand: 0.75, desk: 0.95, sign: 0.9, screens: 1 });
    w.hostDoes("work");
    void rig.go({ eye: at(-1.72, 1.6, 0.85), at: at(-0.28, 1.02, -1.9), fov: 37, blur: 0.02, back: 0.6 }, 3).catch(() => {});
    screens.build(0, true);
    await c.ready();
    const walk = quiet(c.go(AT_DESK, -2.55, 1.1));
    await t.wait(1);
    screens.session("research");
    await walk;
    guest.look(at(-0.95, 1.12, -2.15));
    guest.lean(0.08);
    void rig.go({ eye: at(0.12, 1.42, -0.98), at: at(-0.83, 1.09, -2.16), fov: 32, blur: 0.012, back: 0.1, crop: 0.38 }, 2.8).catch(() => {});
    await t.wait(SESSION.research.long - 2.4);
    screens.session("plan");
    await t.wait(SESSION.plan.long + 0.5);
  },
  async (t, w) => {
    const c = new Cast(t, w);
    const { rig, guest, screens } = w;
    w.toMood({ hour: 0.9, pendant: 0.25, stand: 0.75, desk: 0.95, sign: 0.9, screens: 1 });
    w.hostDoes("work");
    await c.ready();
    void rig.go({ eye: at(-1.02, 1.68, -0.52), at: at(-0.6, 1.07, -2.16), fov: 33, blur: 0.012, back: 0.55 }, 2.6).catch(() => {});
    screens.session("build");
    await c.go(AT_DESK, -2.55);
    guest.look(at(-0.32, 1.12, -2.18));
    guest.lean(0.08);
    screens.build(0.5);
    await t.wait(4);
    guest.look(at(-0.95, 1.12, -2.15));
    screens.build(1);
    await t.wait(3.6);
  },
  async (t, w) => {
    const c = new Cast(t, w);
    const { rig, guest, screens } = w;
    w.toMood({ hour: 0.92, pendant: 0.25, stand: 0.75, desk: 0.95, sign: 0.9, screens: 1 });
    w.hostDoes("work");
    await c.ready();
    screens.build(1);
    void rig.go({ eye: at(-1.62, 1.36, -1.3), at: at(-0.42, 1.08, -1.52), fov: 38, blur: 0.03, back: 0.5 }, 3).catch(() => {});
    screens.session("review");
    await c.go(AT_DESK, -2.55);
    guest.look(at(-0.95, 1.12, -2.15));
    guest.lean(0.1);
    await t.wait(3.4);
    void rig.go({ eye: at(0.04, 1.4, -1), at: at(-0.9, 1.1, -2.16), fov: 29, blur: 0.012, back: 0.1, crop: 0.38 }, 2.6).catch(() => {});
    await t.wait(3.4);
    guest.look(eyesOf(w, "host"));
  },
  async (t, w) => {
    const c = new Cast(t, w);
    const { rig, guest, receipt, screens } = w;
    w.toMood({ hour: 0.94, pendant: 0.25, stand: 0.75, desk: 1, sign: 0.9, screens: 0.9 });
    w.hostDoes("work");
    await c.ready();
    screens.bills(0);
    // Close to the first bill, and further away for the others, so that all four can be compared.
    const paper = () => receipt.slot.clone().add(at(-0.06, 0.055, 0.02));
    void rig.go({ eye: () => paper().add(at(0.1, 0.12, 0.5)), at: paper, fov: 27, blur: 0.008, back: 0.6, hand: 0.5 }, 2.6).catch(() => {});
    const walk = quiet(c.go({ x: 0.42, z: -1.12 }, -2.6));
    receipt.out = Math.min(receipt.out, 0.002);
    await t.wait(1.6);
    guest.look(paper);
    for (let i = 0; i < BILLS.length; i++) {
      w.play("print", receipt.slot);
      const from = receipt.out;
      await t.move(1.5, (v) => {
        receipt.out = mix(from, (i + 1) * BILL, v);
        screens.bills(i + v);
      }, (v) => v);
      if (i === 0) {
        await t.wait(1.3);
        void rig.go({ eye: receipt.slot.clone().add(at(0.02, 0.36, 1.02)), at: receipt.slot.clone().add(at(-0.13, 0.2, 0)), fov: 28, blur: 0.008, back: 0.6, hand: 0.5 }, 2.4).catch(() => {});
        await t.wait(0.7);
      } else await t.wait(1.1);
    }
    await walk;
  },
];

/** The light in the evening, when one reads what hangs on the wall. */
const EVENING = { pendant: 0.8, stand: 0.9, desk: 0.5, sign: 0.8, screens: 0.7 };

/** Goes to a picture on the front wall and reads it: where the visitor stands, where the picture hangs, and the camera. */
const readWall =
  (spot: Spot, picture: Vector3, shot: Shot, hour: number, first?: Shot): Act =>
  async (t, w) => {
    const c = new Cast(t, w);
    const { rig, guest } = w;
    w.toMood({ hour, ...EVENING });
    w.hostDoes("work");
    void rig.go(first ?? shot, 2.8).catch(() => {});
    await c.ready();
    await c.go(spot, Math.atan2(picture.x - spot.x, picture.z - spot.z));
    guest.look(picture);
    if (first) void rig.go(shot, 2.8).catch(() => {});
    await t.wait(3);
  };

const clients: Act[] = [
  readWall({ x: 1.32, z: 1.8 }, at(2.2, 1.7, 2.46), { eye: at(1.78, 1.58, 0.3), at: at(1.98, 1.63, 2.48), fov: 35, blur: 0.012, back: 0.85 }, 0.86, {
    eye: at(0.2, 1.52, -1.3),
    at: at(1.02, 1.36, 2.4),
    fov: 42,
    blur: 0.012,
    back: 0.6,
    crop: 0.4,
  }),
  readWall({ x: 0.45, z: 1.7 }, at(1.24, 1.84, 2.46), { eye: at(0.35, 1.62, 0.3), at: at(1.06, 1.76, 2.48), fov: 32, blur: 0.012, back: 0.85 }, 0.86),
  readWall({ x: -0.55, z: 1.72 }, at(0.2, 1.84, 2.46), { eye: at(-0.7, 1.62, 0.3), at: at(0.04, 1.76, 2.48), fov: 32, blur: 0.012, back: 0.85 }, 0.87),
  readWall({ x: -0.62, z: 1.62 }, at(0.3, 1.26, 2.46), { eye: at(0, 1.42, -0.4), at: at(0.18, 1.3, 2.48), fov: 34, blur: 0.012, back: 0.85 }, 0.88),
];

/** Where the two of them meet at the end. */
const MEET = { guest: { x: -0.077, z: 0.143 }, host: { x: -0.763, z: 0.697 } };

const contact: Act[] = [
  async (t, w) => {
    const c = new Cast(t, w);
    const { rig, guest, host } = w;
    w.toMood({ hour: 0.96, pendant: 0.9, stand: 1, desk: 0.8, sign: 1, screens: 0.8 });
    void rig.go({ eye: at(1.06, 1.42, 2.25), at: at(-0.42, 1.12, 0.42), fov: 34, blur: 0.02, back: 0.6 }, 3).catch(() => {});
    await c.ready();
    const way = Math.atan2(MEET.host.x - MEET.guest.x, MEET.host.z - MEET.guest.z);
    w.hostDoes("scene");
    const walk = quiet(guest.walk(w.floor.way({ x: guest.x, z: guest.z }, MEET.guest), way, 1.05));
    host.look(eyesOf(w, "guest"));
    guest.look(eyesOf(w, "host"));
    host.release("L");
    host.release("R");
    host.lean(0);
    host.face.smile.goal = 0.85;
    guest.face.smile.goal = 0.8;
    if (host.seated) {
      if (w.prop.near > 0) await c.to("near", 0, 0.9);
      await t.for(host.swivel(0.3));
      await t.for(host.rise());
    }
    await t.for(host.walk([MEET.host], way + Math.PI));
    await t.for(walk);
    // A handshake in the middle between them.
    const middle = at((MEET.guest.x + MEET.host.x) / 2, 1.0, (MEET.guest.z + MEET.host.z) / 2);
    const shake = { value: 0 };
    const start = w.time;
    const grip = (sign: number) => (): HandGoal => {
      const dir = at(Math.sin(way) * sign, 0, Math.cos(way) * sign);
      const right = at(-dir.z, 0, dir.x);
      const up = Math.sin((w.time - start) * 11) * 0.028 * shake.value;
      return { at: middle.clone().addScaledVector(dir, -0.105).addScaledVector(right, 0.022).add(at(0, up, 0)), along: dir.clone().setY(0.02).normalize(), back: right.clone().setY(0.25).normalize() };
    };
    guest.grip("R", 0.12, 0.1);
    host.grip("R", 0.12, 0.1);
    await t.for(Promise.all([guest.hand("R", grip(1), 0.7), host.hand("R", grip(-1), 0.75)]));
    guest.grip("R", 0.5, 0.35);
    host.grip("R", 0.5, 0.35);
    await t.move(0.25, (v) => (shake.value = v));
    host.say(3);
    await t.wait(1.1);
    await t.move(0.4, (v) => (shake.value = 1 - v));
    for (const person of [guest, host]) {
      person.release("R", 0.6);
      person.relax("R");
    }
    // From far away one sees the whole room, and the two of them say goodbye.
    const from = at(6.9, 4.7, 8.6);
    void rig.go({ ...WHOLE, eye: from, at: at(0, 0.98, 0.1), fov: 25 }, 6).catch(() => {});
    await t.wait(1.2);
    await c.explain("host", 3.4);
    const turn = (x: number, z: number) => Math.atan2(from.x - x, from.z - z);
    guest.look(from);
    host.look(from);
    await t.for(Promise.all([guest.turnTo(turn(guest.x, guest.z)), host.turnTo(turn(host.x, host.z))]));
    const waves = quiet(c.wave("host", 2));
    await t.wait(0.35);
    await c.wave("guest", 1.7);
    await waves;
  },
];

export const ACTS: Record<StopId, Act[]> = { welcome, work: products, why, cv, claude, clients, contact };

export { TINY };
