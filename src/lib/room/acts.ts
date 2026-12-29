import { Vector3 } from "three";
import type { StopId, ThingId } from "@/constants/tour";
import type { Shot } from "./camera";
import { quiet, type Take } from "./clock";
import { TINY } from "./cv";
import { clamp, ease, mix } from "./numbers";
import type { Spot } from "./path";
import { Guide, towards } from "./guide";
import { explain, eyesOf, shake, wave } from "./manners";
import type { HandGoal, Seat } from "./person";
import { BALL, BOWL } from "./hers";
import { EATING, MEETING, stroking, type Prowling } from "./prowl";
import { BILL, BILLS } from "./receipt";
import { SHOWN } from "./shows";
import { JUMP, type World } from "./world";

export type Act = (t: Take, w: World) => Promise<void>;

const at = (x: number, y: number, z: number) => new Vector3(x, y, z);
const HALF = Math.PI / 2;

/** The room from outside, with two of its walls taken away. */
export const WHOLE: Shot = { eye: at(8.4, 5.4, 9.6), at: at(0, 0.95, 0), fov: 24, back: 1, crop: 0, hand: 0.6 };

/** Where the visitor stands to reach every book on the shelf. */
const AT_SHELF: Spot = { x: 2.2, z: -0.62 };

/** Where they stand for the photo, with Zuhayr's name on the wall over them, and where the camera is. */
export const PORTRAIT = { host: { x: -0.94, z: 0.42 }, guest: { x: -0.24, z: 0.4 } };
export const PHOTO = { eye: at(-0.5, 1.74, 4.7), at: at(-0.6, 1.13, 0.4), fov: 32.5, blur: 0.012, back: 0.4, crop: 0.46, hand: 0, haze: 0.5 };

/** Where the visitor squats to feed her: behind the bowl, with the tin on their left. */
export const FEEDING = { spot: { x: 2.24, z: 1.25 }, facing: 0.12 };

/** A hand in front of somebody: how far to the right, how far above the chest, and how far out. */
const inFront = (person: World["guest"], right: number, up: number, front: number) => (): HandGoal => {
  const [sin, cos] = [Math.sin(person.facing), Math.cos(person.facing)];
  const chest = person.figure.place[person.figure.at.chest];
  return { at: at(chest.x + front * sin - right * cos, chest.y + up, chest.z + front * cos + right * sin), along: at(sin, 0.25, cos).normalize(), back: at(0.25 * sin, -1, 0.25 * cos).normalize() };
};

/** A place on the floor with room around it, far enough from the visitor for Muezza to run, and not behind them. */
const somewhere = ({ guest, floor, host }: World): Spot => {
  let best = floor.nearest({ x: 0, z: 0.4 });
  let most = -Infinity;
  for (let i = 0; i < 90; i++) {
    const spot = { x: -2.2 + Math.random() * 4.6, z: -1.3 + Math.random() * 3.4 };
    const far = Math.hypot(spot.x - guest.x, spot.z - guest.z);
    const clear = floor.clear(spot);
    if (clear < 0.3 || far < 1.2) continue;
    let open = 1;
    for (let k = 1; k < 10; k++) {
      const on = { x: mix(guest.x, spot.x, k / 10), z: mix(guest.z, spot.z, k / 10) };
      if (floor.clear(on) < 0.12 || Math.hypot(on.x - host.x, on.z - host.z) < 0.35) open = 0;
    }
    const ahead = Math.cos(Math.atan2(spot.x - guest.x, spot.z - guest.z) - guest.facing);
    const good = 3 * open + Math.min(far, 2.6) + 0.6 * ahead + Math.min(clear, 0.8);
    if (good > most) [best, most] = [spot, good];
  }
  return best;
};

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
    guest.crouch(0, guest.low > 0.5 ? 0.8 : 0.4);
    guest.tilt(0);
    guest.face.smile.goal = 0.35;
    if (guest.low > 0.5) await this.t.until(() => guest.low < 0.35);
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
    const { guest, host, cat, floor, inPaper, perch } = this.w;
    if (inPaper) return this.t.for(guest.walk([spot], facing, pace));
    if (Math.hypot(spot.x - guest.x, spot.z - guest.z) < 0.08 && !guest.seated && !guest.busy) return this.t.for(guest.turnTo(facing));
    if (guest.seated) await this.t.for(guest.rise(0.95));
    // Around Zuhayr, and around Muezza if she sits on the floor.
    const others = [{ x: host.x, z: host.z, r: 0.42 }];
    if (!perch && !cat.walking && !cat.flying && Math.hypot(cat.x - spot.x, cat.z - spot.z) > 0.42) others.push({ x: cat.x, z: cat.z, r: 0.3 });
    const way = floor.way({ x: guest.x, z: guest.z }, spot, others);
    await this.t.for(guest.walk(way, facing, pace));
  }

  async sit(seat: Seat) {
    const { guest } = this.w;
    if (guest.seated >= 1 && guest.seat === seat) return;
    // Zuhayr has to be off their chair, and it away from the desk.
    await this.t.until(() => this.w.host.seat !== seat && (seat !== this.w.seats.chair || this.w.prop.near < 0.02));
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
    this.free();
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

  // ------------------------------------------------ Muezza

  /** Goes down to Muezza, or bends over her if she lies higher up, and strokes her until something else happens. */
  async pet(seconds: number, stay = true) {
    const { t, w } = this;
    const { guest, cat } = w;
    const stop = () => {
      cat.purring = false;
      cat.pleased.goal = 0;
      guest.look(null);
      guest.release("R", 0.6);
      guest.relax("R");
      guest.lean(0);
      guest.crouch(0, 0.9);
    };
    t.last(stop);
    guest.look(() => cat.eyesAt());
    if (!guest.seated) {
      const low = clamp((0.9 - cat.ground) / 0.9);
      guest.crouch(2.05 * low, 0.9);
      guest.lean(mix(0.3, 0.46, low));
    }
    guest.grip("R", 0.14, 0.25);
    await t.wait(0.35);
    // On Zuhayr's lap their hand lies on her back already.
    await t.for(guest.hand("R", stroking(cat, guest, { last: w.perch === "lap" ? 0.6 : 1 }), 0.9, 0.08));
    cat.purring = true;
    cat.pleased.goal = 1;
    await t.wait(seconds);
    if (stay) return;
    stop();
    guest.look(() => cat.eyesAt());
    await t.until(() => guest.low < 0.1);
  }

  /** Squats down behind her bowl, shakes the tin until she comes, pours, and strokes her when she has eaten. */
  async feed() {
    const { t, w } = this;
    const { guest, cat, hers } = w;
    await this.go(FEEDING.spot, FEEDING.facing, 1.25);
    t.last(() => {
      hers.held = false;
      guest.look(null);
      guest.release("L", 0.6);
      guest.relax("L");
      guest.lean(0);
      guest.crouch(0, 0.9);
    });
    guest.look(() => hers.tinAt());
    guest.face.smile.goal = 0.8;
    guest.crouch(2.05, 0.9);
    guest.lean(0.5);
    guest.grip("L", 0.18, 0.3);
    await t.wait(0.4);
    await t.for(guest.hand("L", hers.grip, 0.8, 0.05));
    guest.grip("L", 0.5, 0.5);
    await t.wait(0.2);
    hers.raise(true);
    await t.until(() => hers.raised > 0.95);
    const near = () => !w.perch && !cat.flying && Math.hypot(cat.x - EATING.spot.x, cat.z - EATING.spot.z) < 0.12;
    // She hears it wherever she is.
    for (let round = 0; round < 4 && !near(); round++) {
      hers.rattle();
      for (let i = 0; i < 6; i++) {
        hers.shakeOnce(i % 2 ? -1 : 1);
        await t.wait(0.09);
      }
      hers.shakeOnce(0);
      guest.look(() => cat.eyesAt());
      const until = w.time + 2.6;
      await t.until(() => near() || w.time > until);
    }
    const until = w.time + 6;
    await t.until(() => (near() && !cat.busy) || w.time > until);
    guest.look(at(BOWL.x, 0.03, BOWL.z));
    w.play("pour", at(BOWL.x, 0.05, BOWL.z));
    hers.pour(true);
    const enough = w.time + 4;
    await t.until(() => hers.food >= 1 || w.time > enough);
    hers.pour(false);
    await t.wait(0.4);
    hers.raise(false);
    await t.until(() => hers.raised < 0.04);
    hers.held = false;
    hers.heard = false;
    guest.release("L", 0.6);
    guest.relax("L");
    guest.look(() => cat.eyesAt());
    await t.until(() => hers.food <= 0);
    await t.wait(1.6);
    await this.pet(14, false);
  }

  /** Goes to the ball and picks it up. */
  async pickUp() {
    const { t, w } = this;
    const { guest, floor, hers, cat } = w;
    const { ball } = hers;
    if (ball.held) return;
    guest.look(() => ball.at);
    await t.until(() => ball.still);
    // From the nearest side on which there is room.
    const spots = Array.from({ length: 16 }, (_, i) => (i / 16) * 2 * Math.PI).map((turn) => ({ x: ball.at.x + Math.sin(turn) * 0.4, z: ball.at.z + Math.cos(turn) * 0.4 }));
    const free = spots.filter((spot) => floor.clear(spot) >= 0.2 && (w.perch || Math.hypot(spot.x - cat.x, spot.z - cat.z) > 0.34));
    const far = (spot: Spot) => Math.hypot(spot.x - guest.x, spot.z - guest.z);
    const spot = free.sort((a, b) => far(a) - far(b))[0] ?? floor.nearest(ball.at);
    if (far(spot) > 0.12 || Math.hypot(ball.at.x - guest.x, ball.at.z - guest.z) > 0.5) await this.go(spot, Math.atan2(ball.at.x - spot.x, ball.at.z - spot.z), 1.25);
    else await t.for(guest.turnTo(Math.atan2(ball.at.x - guest.x, ball.at.z - guest.z)));
    t.last(() => {
      guest.crouch(0, 0.8);
      guest.lean(0);
    });
    guest.crouch(1.9, 0.7);
    guest.lean(0.42);
    guest.grip("R", 0.2, 0.25);
    const over = (): HandGoal => {
      const way = at(ball.at.x - guest.x, 0, ball.at.z - guest.z).normalize();
      return { at: ball.at.clone().addScaledVector(way, -0.085).add(at(0, 0.055, 0)), along: way.clone().setY(-0.35).normalize(), back: way.clone().multiplyScalar(0.35).setY(1).normalize() };
    };
    await t.for(guest.hand("R", over, 0.75, 0.05));
    guest.grip("R", 0.5, 0.45);
    ball.hold(() => guest.figure.palm("R", 0.095, BALL + 0.012));
    await t.wait(0.18);
    guest.crouch(0, 0.7);
    guest.lean(0);
    await this.showBall();
  }

  /** Holds the ball up in front of them, ready to be thrown. */
  private async showBall() {
    const { t, w } = this;
    const { guest, cat } = w;
    guest.look(() => cat.eyesAt());
    guest.face.smile.goal = 0.8;
    await t.for(guest.hand("R", inFront(guest, 0.17, -0.12, 0.3), 0.6));
  }

  /** Throws the ball to a place on the floor. Without one, somewhere in the room where there is space to run. */
  async toss(to?: Spot, back = true) {
    const { t, w } = this;
    const { guest, hers } = w;
    const { ball } = hers;
    w.catDoes("chase");
    await t.until(() => !ball.thrown);
    // When the scene is cut, the ball falls out of the hand.
    t.last(() => {
      if (!ball.keep) {
        ball.free();
        guest.release("R", 0.5);
        guest.relax("R");
      }
      ball.keep = false;
      guest.look(null);
    });
    await this.pickUp();
    const goal = to ?? somewhere(w);
    const way = Math.atan2(goal.x - guest.x, goal.z - guest.z);
    guest.look(at(goal.x, 0.3, goal.z));
    await t.for(guest.turnTo(way));
    // From below: the arm swings back, and the ball leaves the hand in front.
    const swing = { value: 0 };
    const arm = (): HandGoal => {
      const angle = mix(-0.75, 1.25, swing.value);
      const [sin, cos] = [Math.sin(guest.facing), Math.cos(guest.facing)];
      const shoulder = guest.figure.place[guest.figure.at.armR];
      const out = (front: number, up: number) => at(front * sin, up, front * cos);
      const hand = out(Math.sin(angle) * 0.5, -Math.cos(angle) * 0.5);
      return { at: shoulder.clone().add(hand).add(at(-0.05 * cos, 0, 0.05 * sin)), along: hand.clone().normalize(), back: out(-Math.cos(angle), -Math.sin(angle)).normalize() };
    };
    await t.for(guest.hand("R", arm, 0.4));
    guest.lean(0.12);
    await t.move(0.26, (v) => (swing.value = v), (v) => v * v);
    guest.lean(0);
    const from = ball.at;
    const long = Math.max(0.4, Math.hypot(goal.x - from.x, goal.z - from.z));
    // It bounces and rolls for the last part of the way, so it comes down where it will end up nearest to that place.
    const air = mix(0.5, 0.72, clamp(long / 4));
    const throws = [0.3, 0.36, 0.42, 0.48, 0.54, 0.6, 0.66].map((part) => {
      const speed = (part * long) / air;
      const start = at(((goal.x - from.x) / long) * speed, (4.9 * air * air - from.y + BALL) / air, ((goal.z - from.z) / long) * speed);
      const end = ball.ends(start);
      return { start, off: Math.hypot(end.x - goal.x, end.z - goal.z) };
    });
    ball.free(throws.sort((a, b) => a.off - b.off)[0].start);
    ball.thrown = true;
    guest.grip("R", 0.1, 0.1);
    await t.wait(0.3);
    guest.release("R", 0.6);
    guest.relax("R");
    guest.look(() => ball.at);
    if (!back) {
      // Long enough to see her catch it.
      await t.wait(1);
      await t.until(() => ball.speed.length() < 0.6);
      return t.wait(2.4);
    }
    // Muezza brings it back, or as near as she can.
    await t.until(() => !ball.thrown);
    await this.pickUp();
  }

  /** Inside the paper CV Muezza is a giant. She puts her head over its edge, and the small visitor reaches up to stroke her chin. */
  async meetGiant(closer: () => void) {
    const { t, w } = this;
    const { guest, cat } = w;
    t.last(() => {
      cat.purring = false;
      cat.pleased.goal = 0;
      guest.look(null);
      guest.release("R", 0.5);
      guest.relax("R");
    });
    w.catDoes("giant");
    await t.until(() => cat.pose === "sniff");
    closer();
    guest.look(() => w.onPaper(cat.eyesAt()));
    await t.for(guest.turnTo(Math.PI));
    await t.until(() => cat.pose === "sniff" && !cat.busy);
    guest.face.smile.goal = 1;
    await t.wait(0.5);
    const chin = (): HandGoal => {
      const place = w.onPaper(cat.chinAt(new Vector3()));
      place.x += 0.1 * Math.sin((guest.time - start) * 3.4);
      return { at: place, along: at(-0.1, 0.85, -0.5).normalize(), back: at(0.1, -0.5, -0.85).normalize(), elbow: at(-0.6, -0.7, 0.4) };
    };
    const start = guest.time;
    guest.grip("R", 0.15, 0.2);
    await t.for(guest.hand("R", chin, 0.8));
    cat.purring = true;
    cat.pleased.goal = 0.8;
    await t.wait(3.2);
  }

  /** Zuhayr's left hand strokes Muezza for as long as this scene goes on and she lies on their lap. */
  async cuddle() {
    const { t, w } = this;
    const { host, cat } = w;
    await t.until(() => w.perch === "lap" && !cat.busy);
    host.grip("L", 0.16, 0.2);
    t.last(() => {
      host.release("L");
      host.relax("L");
    });
    await t.for(host.hand("L", stroking(cat, host, { slow: 2.8, first: 0.42, behind: true }), 0.9));
  }

  // ------------------------------------------------ manners

  /** Waves with the right hand. */
  wave(who: "guest" | "host", seconds = 1.6) {
    return wave(this.t, this.w, who, seconds);
  }

  /** Talks with the hands, for this long. */
  explain(who: "host" | "guest", seconds: number) {
    return explain(this.t, this.w, who, seconds);
  }
}

const lampsOff = { pendant: 0, stand: 0, desk: 0, sign: 0 };

// ------------------------------------------------------------------------------------------------ the scenes

/** Where Zuhayr stands to welcome the visitor, with Muezza between the two, and where the two shake hands beside her. */
const HELLO: Spot = { x: 0.1, z: -0.6 };
const HANDS: Spot = { x: 0.9, z: -0.22 };

/** The desk and the door, when Zuhayr hears somebody come. Then the two of them from the side, with Muezza between them, and nearer to her. */
const HEARS: Shot = { eye: at(-1.95, 1.5, 1.7), at: at(0.75, 1.02, -1.75), fov: 44, blur: 0.012, back: 0.6 };
const COMING: Shot = { eye: at(0.45, 1.3, 2.05), at: at(0.68, 1.05, -0.55), fov: 42, blur: 0.014, back: 0.5 };
const PETTING: Shot = { eye: at(0.15, 0.8, 1.4), at: at(0.7, 0.62, -0.6), fov: 40, blur: 0.016, back: 0.3, crop: 0.2, haze: 0.6 };

const welcome: Act[] = [
  async (t, w) => {
    const c = new Cast(t, w);
    const g = new Guide(t, w);
    const { guest, host, cat, rig } = w;
    w.toMood({ hour: 0.05, ...lampsOff, screens: 0.4 });
    w.screens.still("review");
    const outside = guest.z < -2.4;
    if (!outside) await c.ready();
    w.catDoes("greet");
    const way = towards(HELLO, MEETING.spot);
    if (outside) {
      // For a moment Zuhayr is still at work. Then they hear the door.
      w.hostDoes("work");
      void rig.go(HEARS, 3.4).catch(() => {});
      guest.stand({ x: 2.24, z: -3.02, facing: 0 });
      await t.wait(1.4);
      // They get up, and go to meet whoever comes in.
      const meets = quiet(
        (async () => {
          g.attend(0.9);
          host.look(at(2.2, 1.5, -2.4));
          await t.wait(0.2);
          await g.go(HELLO, way, 0.95);
          host.look(eyesOf(w, "guest"));
        })(),
      );
      await t.wait(0.5);
      guest.look(at(-1.4, 1.35, 1));
      guest.face.smile.goal = 0.6;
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
      const walk = quiet(guest.walk([{ x: 2.26, z: -2.2 }, { x: 2.0, z: -1.45 }, MEETING.spot], MEETING.facing, 0.95));
      await door;
      guest.look(eyesOf(w, "host"));
      await t.wait(0.7);
      void rig.go(COMING, 3).catch(() => {});
      void c.to("door", 0, 1.7).then(
        () => w.play("clasp", at(2.2, 1, -2.5)),
        () => {},
      );
      await t.for(Promise.all([walk, meets]));
    } else {
      void rig.go(COMING, 3).catch(() => {});
      const comes = quiet(g.go(HELLO, way));
      await c.go(MEETING.spot, MEETING.facing);
      await comes;
    }
    // A wave from each of them, and then Muezza wants to be greeted first.
    guest.face.smile.goal = 0.85;
    guest.look(eyesOf(w, "host"));
    host.say(1.6);
    const waves = quiet(c.wave("host", 1.1));
    await t.wait(0.5);
    await c.wave("guest", 0.8);
    await waves;
    guest.look(() => cat.eyesAt());
    host.look(() => cat.eyesAt());
    await t.until(() => cat.pose === "sit" && !cat.busy);
    guest.face.smile.goal = 1;
    host.face.smile.goal = 1;
    void rig.go(PETTING, 2.6).catch(() => {});
    void quiet(g.kneel(cat));
    await c.pet(4.4);
  },
  async (t, w) => {
    const c = new Cast(t, w);
    const g = new Guide(t, w);
    const { guest, host, rig } = w;
    w.toMood({ hour: 0.06, ...lampsOff, screens: 0.4 });
    void rig.go({ eye: at(0.42, 1.34, 1.62), at: at(0.5, 1.2, -0.42), fov: 37, blur: 0.02, back: 0.6 }, 2.8).catch(() => {});
    w.catDoes("greet");
    g.attend(0.9);
    await c.ready();
    guest.look(eyesOf(w, "host"));
    guest.face.smile.goal = 0.8;
    // They shake hands beside Muezza, who looks up at them.
    const comes = quiet(g.go(HELLO, towards(HELLO, HANDS)));
    await c.go(HANDS, towards(HANDS, HELLO));
    await comes;
    await shake(t, w, 2.6);
    void rig.go({ eye: () => eyesOf(w, "guest")().add(at(0.16, 0.02, 0.66)), at: () => eyesOf(w, "host")().add(at(0.16, -0.12, 0)), fov: 34, blur: 0.03, back: 0.6 }, 2.6).catch(() => {});
    await t.wait(0.3);
    await g.tell(5);
    host.look(eyesOf(w, "guest"));
  },
];

/** The two of them on their way through the room, from a place that stays where it is. */
const walking = ({ guest, host }: World, eye: Vector3): Shot => ({ eye, at: () => at((guest.x + host.x) / 2, 1.02, (guest.z + host.z) / 2), fov: 46, blur: 0.014, back: 0.6 });

/** Watches them walk to a place, if it is far and there is a place to watch from, and then looks at what is there. */
const arrive = async (t: Take, w: World, spot: Spot, eye: Vector3 | null, then: Shot, seconds = 2.4) => {
  const { rig, guest } = w;
  const far = () => Math.hypot(guest.x - spot.x, guest.z - spot.z);
  if (eye && !w.inPaper && far() > 1.7) {
    void rig.go(walking(w, eye), 1.8).catch(() => {});
    await t.until(() => far() < 1);
  }
  await rig.go(then, seconds);
};

/** The window seat, with the visitor on it, Zuhayr on one side of them and Muezza on the other. */
const SEAT: Shot = { eye: at(-0.62, 1.42, 1.28), at: at(-2.45, 0.92, -0.38), fov: 42, blur: 0.02, back: 0.6, haze: 0.4 };

/**
 * Five ways to look at the screen of the laptop, one for each product: where the camera is from the lid, and how much of the
 * world it takes in. All of them come from the visitor's right, because Zuhayr sits at their left.
 */
const ANGLES = [
  { eye: at(-0.54, 0.56, 0.52), fov: 23 },
  { eye: at(-0.5, 0.42, 0.56), fov: 24 },
  { eye: at(-0.4, 0.3, 0.14), fov: 38 },
  { eye: at(-0.6, 0.78, 0.3), fov: 25 },
  { eye: at(-0.36, 0.36, 0.42), fov: 30 },
];

/** Past the visitor, at the screen and at Muezza, who looks at it as well. */
const withHer = (w: World): Shot => ({ eye: () => w.lidAt().add(at(0.62, 0.62, 1.1)), at: () => w.lidAt().add(at(-0.2, 0.06, -0.06)), fov: 40, blur: 0.012, back: 0.75, crop: 0.2, hand: 0.5, haze: 0.4 });

/** Over the visitor's shoulder, at the screen of the laptop. */
const screen = (w: World, index: number): Shot => {
  const { eye, fov } = ANGLES[index % ANGLES.length];
  return { eye: () => w.lidAt().add(eye), at: () => w.lidAt().add(at(-0.02, -0.035, 0.0)), fov, blur: 0.012, back: 0.75, crop: 0.1, hand: 0.5, haze: 0.4 };
};

const product =
  (index: number): Act =>
  async (t, w) => {
    const c = new Cast(t, w);
    const g = new Guide(t, w);
    const { rig, screens, guest } = w;
    w.toMood({ hour: 0.12 + index * 0.025, ...lampsOff, screens: 0.5 });
    g.attend();
    const sits = quiet(g.sitBeside());
    w.catDoes("beside");
    if (w.prop.lap < 1) void rig.go(SEAT, 2.6).catch(() => {});
    await c.ready("laptop");
    await c.takeLaptop();
    void rig.go(screen(w, index), 2.4).catch(() => {});
    await c.useLaptop();
    w.play("tap", w.lidAt());
    screens.open(index);
    guest.look(() => w.lidAt());
    // Zuhayr points at the page and says what it is.
    void quiet(sits.then(() => g.show(() => w.lidAt(), 3.4)).then(() => g.tell(3)));
    if (index === 4) {
      // There are animals on this page, and Muezza comes to see them.
      w.catDoes("screen");
      await t.wait(1.2);
      void rig.go(withHer(w), 2.6).catch(() => {});
      // And back to the page, once she has seen them.
      void quiet(t.wait(6.5).then(() => rig.go(screen(w, index), 2.4)));
    }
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

/** The laptop by the window: the page with all products, and then each of them. */
const openLaptop: Act = async (t, w) => {
  const c = new Cast(t, w);
  const g = new Guide(t, w);
  const { rig, screens, guest, host, seats } = w;
  w.toMood({ hour: 0.12, ...lampsOff, screens: 0.5 });
  g.attend();
  w.catDoes("beside");
  screens.fetch();
  void rig.go(SEAT, 3).catch(() => {});
  // They go to the window together. Zuhayr offers the visitor the seat, and sits down beside them.
  const comes = quiet(
    (async () => {
      if (host.seat === seats.beside) return;
      const place = host.before(seats.beside);
      await g.go(place, towards(place, guest.before(seats.window)), 1.1);
      await g.show(at(-2.4, 0.6, -0.1), 1.6);
      await g.sitBeside();
    })(),
  );
  await c.ready("laptop");
  screens.open(-1);
  await t.wait(guest.seated ? 0 : 0.5);
  await c.takeLaptop();
  await comes;
  guest.face.smile.goal = 0.6;
  await t.wait(0.5);
  await c.useLaptop();
  void rig.go(screen(w, 0), 2.4).catch(() => {});
  await t.wait(1.5);
};


/** Where Zuhayr stands while the visitor reads at the shelf. Muezza can still come past to the record player. */
const BY_SHELF: Spot = { x: 1.55, z: -0.05 };

/** Takes a book from the shelf and reads it. */
const books: Act[] = [0, 1, 2, 3, 4, 5].map((index) => async (t, w) => {
  const c = new Cast(t, w);
  const g = new Guide(t, w);
  const { rig, prop } = w;
  w.toMood({ hour: 0.2 + index * 0.016, pendant: 0.35, stand: 0.6, desk: 0, sign: 0.4, screens: 0.6 });
  g.attend();
  w.catDoes("music");
  // Zuhayr shows the visitor the next book, and tells them about it while they read.
  void quiet(
    (async () => {
      await g.go(BY_SHELF, towards(BY_SHELF, AT_SHELF));
      const { at: home } = w.books.volumes[index].home;
      await g.show(at(home.x, home.y + 0.1, home.z), 2.2);
      await t.until(() => prop.book === index && prop.open > 0.5);
      await g.tell(5);
    })(),
  );
  // From the side while the book is taken, and over the shoulder when it is open.
  // Somebody who has only just come in is at the shelf already, and the door would be in the way.
  void quiet(arrive(t, w, AT_SHELF, w.guest.z < -1.8 ? null : at(1.75, 1.72, -2.05), { eye: at(1.3, 1.62, -1.8), at: at(2.1, 1.34, -0.42), fov: 44, blur: 0.02, back: 0.6 }));
  await c.ready("book");
  const taking = quiet(c.takeBook(index));
  await t.until(() => prop.book === index && prop.out > 0.55);
  const { root } = w.books.volumes[index];
  const pages = () => root.localToWorld(at(0.06, 0.16, 0));
  void rig.go({ eye: () => pages().add(at(-0.44, 0.78, 0.33)), at: () => pages().add(at(0.02, -0.02, 0.055)), fov: 29, blur: 0.015, back: 0.75, crop: 0.32, hand: 0.6 }, 2).catch(() => {});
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

/** A little further away and higher, for the moment when Muezza puts her head over the edge of the paper. */
const withGiant = (w: World): Shot => ({ eye: () => w.paperPlace(w.pan.value - 0.6, 2.9, 10.7), at: () => w.paperPlace(w.pan.value + 0.1, 2.1, -0.3), fov: 31, blur: 0.016, back: 0.8, crop: 0.5, hand: 0.35 });
/** Higher still, to see her behind the whole of the last chapter, with the birds around her. */
const overEdge = (w: World): Shot => ({ eye: () => w.paperPlace(w.pan.value - 1.5, 2.5, 11.4), at: () => w.paperPlace(w.pan.value - 1, 3.0, -0.3), fov: 38, blur: 0.012, back: 0.8, crop: 0.35, hand: 0.35 });

/** Where Zuhayr stands to show the CV on the table, and then to watch the visitor in it, where nobody inside the paper sees them. */
const BY_TABLE: Spot = { x: 0.1, z: 0.62 };
const OVER_PAPER: Spot = { x: 0.34, z: 1.02 };

const cv: Act[] = [0, 1, 2, 3, 4, 5].map((index) => async (t, w) => {
  const c = new Cast(t, w);
  const g = new Guide(t, w);
  const { rig, guest, cat } = w;
  w.toMood({ hour: 0.4 + index * 0.03, pendant: 0.85, stand: 0.8, desk: 0.6, sign: 0.75, screens: 0.8 });
  g.attend();
  void quiet(
    (async () => {
      if (!w.inPaper) {
        await g.go(BY_TABLE, towards(BY_TABLE, { x: 1.22, z: 0.98 }));
        if (w.prop.small <= 0) await g.show(at(1.1, 0.8, 0.95), 2.4);
        await t.until(() => w.inPaper);
      }
      await g.go(OVER_PAPER, HALF);
      // From here on the visitor is as small as a finger, and Zuhayr looks down at them.
      w.host.look(() => w.guestAt(new Vector3()));
      w.host.lean(0.16);
      w.host.say(5);
    })(),
  );
  // In the middle chapters she would be in the way, so she goes back to the sun.
  if (index < 5) w.catDoes(index < 2 ? "behind" : index < 4 ? "sun" : "beyond");
  if (!w.inPaper) {
    void rig.go({ eye: at(1.62, 1.5, 2.44), at: at(0.8, 0.98, 1.12), fov: 41, blur: 0.015, back: 0.6 }, 2.8).catch(() => {});
    await c.ready("paper");
    const jump = quiet(c.enterPaper(index));
    await t.until(() => w.prop.small > 0.04 || w.inPaper);
    void rig.go(inPaper(w), 1.9).catch(() => {});
    await jump;
  } else void rig.go(inPaper(w), 1.6).catch(() => {});
  if (index === 5) w.catDoes("birds");
  await c.chapter(index);
  guest.look(() => guest.figure.spot("head", 0.7, 1.6, 2, new Vector3()));
  await t.wait(1.2);
  guest.look(null);
  if (index === 1) return c.meetGiant(() => void rig.go(withGiant(w), 2.2).catch(() => {}));
  if (index === 5) {
    // Behind the last chapter she tries to catch the birds, and the visitor waves to her.
    void rig.go(overEdge(w), 2.6).catch(() => {});
    await t.until(() => cat.pose === "peek" && !cat.busy);
    guest.look(() => w.onPaper(cat.eyesAt()));
    await t.for(guest.turnTo(Math.PI));
    await c.wave("guest", 1.8);
  }
  await t.wait(1.4);
});

/** Where Zuhayr stands while the visitor sits on their chair: at the end of the desk, turned to the visitor and to the screens. */
const AT_DESK: Spot = { x: -2.04, z: -1.0 };
/** Past the visitor on the chair, at both monitors. */
const MONITORS: Shot = { eye: at(0.3, 1.46, -0.12), at: at(-0.6, 1.04, -2.1), fov: 34, blur: 0.012, back: 0.3, crop: 0.25 };
const DESK_LIGHT = { pendant: 0.2, stand: 0.35, desk: 0.6, sign: 0.4, screens: 1 };

/** The visitor on Zuhayr's own chair, turned to the monitors. */
const takeChair = async (t: Take, w: World, c: Cast) => {
  const { guest, seats } = w;
  if (guest.seat !== seats.chair) await c.sit(seats.chair);
  await t.for(guest.swivel(FACING_DESK));
};
const FACING_DESK = Math.PI;

/** Watches them come to the desk, if they are far from it, from over the shelf. */
const toDesk = (t: Take, w: World, then: Shot) => arrive(t, w, w.seats.chair, at(1.35, 1.6, 1.15), then, 2.6);

const desk: Act[] = [
  async (t, w) => {
    const c = new Cast(t, w);
    const g = new Guide(t, w);
    const { guest, host, rig, seats, screens } = w;
    w.toMood({ hour: 0.12, ...DESK_LIGHT });
    screens.fetch();
    g.attend(0.9);
    w.catDoes("desk");
    void rig.go({ eye: at(1.35, 1.6, 1.15), at: at(-0.55, 0.92, -1.15), fov: 42, blur: 0.016, back: 0.6 }, 2.8).catch(() => {});
    // Zuhayr goes ahead and offers their chair.
    const offers = quiet(
      (async () => {
        await g.go(AT_DESK, towards(AT_DESK, seats.chair), 1.15);
        await g.show(at(-0.5, 0.75, -0.95), 1.6);
        host.look(eyesOf(w, "guest"));
      })(),
    );
    await c.ready();
    await t.wait(0.4);
    await c.sit(seats.chair);
    guest.face.smile.goal = 1;
    guest.face.brow.goal = 0.7;
    t.last(() => (guest.face.brow.goal = 0));
    await offers;
    // Nobody can resist: once all the way round.
    host.face.smile.goal = 1;
    w.play("roll", at(-0.5, 0.1, -0.95), 0.5);
    const start = seats.chair.facing;
    for (let i = 1; i <= 3; i++) await t.for(guest.swivel(start + (i * 2 * Math.PI) / 3, i === 3 ? 0.62 : 0.5));
    host.say(1.4);
    await t.wait(1);
  },
  async (t, w) => {
    const c = new Cast(t, w);
    const g = new Guide(t, w);
    const { guest, screens } = w;
    w.toMood({ hour: 0.15, ...DESK_LIGHT });
    g.attend(0.9);
    w.catDoes("desk");
    screens.fetch();
    await c.ready();
    const comes = quiet(g.go(AT_DESK, towards(AT_DESK, { x: -0.6, z: -1.4 })));
    void quiet(toDesk(t, w, MONITORS));
    await takeChair(t, w, c);
    guest.look(at(-0.62, 1.1, -2.16));
    guest.face.smile.goal = 0.8;
    void quiet(comes.then(() => g.show(at(-0.95, 1.12, -2.1), 3)).then(() => g.tell(5)));
    // One product after the other goes over both monitors.
    for (let i = 0; i < SHOWN.length; i++) {
      screens.present(i);
      w.play("tap", at(-0.6, 0.8, -1.9), 0.6);
      await t.wait(2.5);
    }
  },
];

const claude: Act[] = [
  async (t, w) => {
    const c = new Cast(t, w);
    const g = new Guide(t, w);
    const { guest, host, cat, rig, screens } = w;
    w.toMood({ hour: 0.24, ...DESK_LIGHT, desk: 0.8 });
    g.attend(0.8);
    w.catDoes("desk");
    screens.build(0, true);
    screens.session("work");
    await c.ready();
    const comes = quiet(g.go(AT_DESK, towards(AT_DESK, { x: -0.6, z: -1.4 })));
    void quiet(toDesk(t, w, { eye: at(-0.14, 1.4, -1.02), at: at(-0.82, 1.08, -2.14), fov: 38, blur: 0.012, back: 0.1, crop: 0.38 }));
    await takeChair(t, w, c);
    guest.look(at(-0.95, 1.12, -2.15));
    void quiet(comes.then(() => g.show(at(-0.95, 1.12, -2.1), 2.4)));
    await t.wait(2);
    screens.build(1);
    await t.wait(2.4);
    // The tests have passed. Then Muezza has something to add.
    w.catDoes("type");
    // From the other side, where one sees her face and the line that she writes.
    void rig.go({ eye: at(-1.0, 1.36, -0.92), at: at(-0.66, 1, -2.08), fov: 46, blur: 0.012, back: 0.1, crop: 0.3 }, 2.2).catch(() => {});
    await t.until(() => cat.pose === "sit" && !cat.busy);
    guest.look(() => cat.eyesAt());
    host.look(() => cat.eyesAt());
    await t.until(() => screens.typed > 0);
    guest.face.smile.goal = 1;
    host.face.smile.goal = 1;
    host.face.brow.goal = 1;
    t.last(() => (host.face.brow.goal = 0));
    await t.until(() => screens.typed > 0.99);
    await t.wait(0.8);
    screens.session("answer");
    guest.look(at(-0.95, 1.12, -2.15));
    await t.wait(1.2);
    host.say(1.2);
    await t.wait(1.8);
  },
];

const printBill: Act = async (t, w) => {
  const c = new Cast(t, w);
  const g = new Guide(t, w);
  const { rig, guest, receipt, screens } = w;
  w.toMood({ hour: 0.94, pendant: 0.25, stand: 0.75, desk: 1, sign: 0.9, screens: 0.9 });
  g.attend();
  void quiet(g.sit({ x: 0.3, z: -1.75 }).then(() => g.show(at(-0.12, 0.88, -1.98), 4)));
  w.catDoes("desk");
  await c.ready();
  screens.bills(0);
  // Close to the first bill, which Muezza inspects, and further away for the others, so that all four can be compared.
  const from = (x: number, y: number, z: number) => receipt.slot.clone().add(at(x, y, z));
  void rig.go({ eye: from(-0.23, 0.18, 0.43), at: from(0.06, 0.1, 0), fov: 47, blur: 0.008, back: 0, crop: 0.25, hand: 0.5 }, 2.6).catch(() => {});
  const walk = quiet(c.go({ x: 0.42, z: -1.12 }, -2.6));
  receipt.out = Math.min(receipt.out, 0.002);
  await t.wait(1.6);
  guest.look(from(0, 0.055, 0.02));
  for (let i = 0; i < BILLS.length; i++) {
    w.play("print", receipt.slot);
    const { out } = receipt;
    await t.move(1.5, (v) => {
      receipt.out = mix(out, (i + 1) * BILL, v);
      screens.bills(i + v);
    }, (v) => v);
    if (i === 0) {
      await t.wait(1.3);
      void rig.go({ eye: from(0.04, 0.36, 1.02), at: from(-0.07, 0.2, 0), fov: 28, blur: 0.008, back: 0.6, crop: -0.2, hand: 0.5 }, 2.4).catch(() => {});
      await t.wait(0.7);
    } else await t.wait(1.1);
  }
  await walk;
};

/** The light in the evening, when one reads what hangs on the wall. */
const EVENING = { pendant: 0.8, stand: 0.9, desk: 0.5, sign: 0.8, screens: 0.7 };

/** Goes to a picture on the front wall and reads it: where the visitor stands and where Zuhayr does, where the picture hangs, and the camera. */
const readWall =
  (spot: Spot, aside: Spot, picture: Vector3, shot: Shot, hour: number, cat: Prowling = "sleep"): Act =>
  async (t, w) => {
    const c = new Cast(t, w);
    const g = new Guide(t, w);
    const { guest } = w;
    w.toMood({ hour, ...EVENING });
    g.attend();
    // Like somebody who shows people around an exhibition: on the other side of the picture, turned to the visitor.
    const shows = quiet(
      (async () => {
        await g.go(aside, towards(aside, spot), 1.1);
        await g.show(picture, 2.6);
        await g.tell(3);
      })(),
    );
    w.catDoes(cat);
    void quiet(arrive(t, w, spot, at(-1.7, 1.72, 1.85), shot, 2.8));
    await c.ready();
    await c.go(spot, Math.atan2(picture.x - spot.x, picture.z - spot.z));
    guest.look(picture);
    await t.wait(3);
    await shows;
  };

/** The four things on the wall, for whoever looks around. */
const wall: Act[] = [
  readWall({ x: 1.32, z: 1.8 }, { x: 2.74, z: 1.86 }, at(2.2, 1.7, 2.46), { eye: at(1.78, 1.58, 0.3), at: at(1.98, 1.63, 2.48), fov: 35, blur: 0.012, back: 0.85 }, 0.86),
  readWall({ x: 0.45, z: 1.7 }, { x: 1.98, z: 1.86 }, at(1.24, 1.84, 2.46), { eye: at(0.35, 1.62, 0.3), at: at(1.06, 1.76, 2.48), fov: 32, blur: 0.012, back: 0.85 }, 0.86),
  readWall({ x: -0.55, z: 1.72 }, { x: 1.02, z: 1.76 }, at(0.2, 1.84, 2.46), { eye: at(-0.7, 1.62, 0.3), at: at(0.04, 1.76, 2.48), fov: 32, blur: 0.012, back: 0.85 }, 0.87),
  readWall({ x: -0.62, z: 1.62 }, { x: 1.3, z: 1.78 }, at(0.3, 1.26, 2.46), { eye: at(0, 1.42, -0.4), at: at(0.18, 1.2, 2.48), fov: 36, blur: 0.012, back: 0.85 }, 0.88, "wake"),
];

const clients: Act[] = [
  async (t, w) => {
    const c = new Cast(t, w);
    const g = new Guide(t, w);
    const { guest, rig } = w;
    w.toMood({ hour: 0.8, ...EVENING });
    g.attend();
    w.catDoes("sleep");
    const [spot, aside] = [{ x: 1.32, z: 1.62 }, { x: 2.7, z: 1.7 }];
    const record = at(2.2, 1.7, 2.46);
    const quote = at(0.2, 1.84, 2.46);
    const shows = quiet(g.go(aside, towards(aside, spot), 1.15).then(() => g.show(record, 2.2)));
    void quiet(arrive(t, w, spot, at(-1.7, 1.72, 1.85), { eye: at(1.75, 1.58, 0.2), at: at(1.95, 1.62, 2.48), fov: 36, blur: 0.012, back: 0.85 }, 2.6));
    await c.ready();
    await c.go(spot, Math.atan2(record.x - spot.x, record.z - spot.z));
    guest.look(record);
    await shows;
    // Along the reviews to the one that the page quotes, over Muezza, who sleeps under it.
    void rig.go({ eye: at(-0.3, 1.4, -0.05), at: at(0.18, 1.24, 2.48), fov: 43, blur: 0.012, back: 0.85 }, 3.4).catch(() => {});
    guest.look(quote);
    void quiet(g.tell(3));
    await c.go({ x: 0.95, z: 1.45 }, Math.atan2(quote.x - 0.95, quote.z - 1.45), 0.8);
    await t.wait(2.4);
  },
];

/** Where the two of them meet at the end. */
const MEET = { guest: { x: -0.077, z: 0.143 }, host: { x: -0.763, z: 0.697 } };

/** From the window over the floor to the shelf and the door. It turns a little with Muezza, so that she stays in the picture when she runs after the ball. */
const game = ({ cat }: World): Shot => ({ eye: at(-2.2, 1.85, 1.75), at: () => at(0.4, 0.74, -0.6).lerp(at(cat.x, 0.2, cat.z), 0.27), fov: 47, blur: 0.01, back: 0.7 });

const contact: Act[] = [
  async (t, w) => {
    const c = new Cast(t, w);
    const g = new Guide(t, w);
    const { host, hers, rig } = w;
    w.toMood({ hour: 0.88, pendant: 0.9, stand: 1, desk: 0.8, sign: 1, screens: 0.8 });
    g.attend(0.9);
    void rig.go(game(w), 3).catch(() => {});
    const aside = { x: 1.5, z: -0.75 };
    void quiet(
      (async () => {
        await g.go(aside, towards(aside, { x: 0, z: 0 }));
        await g.tell(3);
        host.look(() => hers.ball.at);
        host.face.smile.goal = 1;
      })(),
    );
    await c.ready();
    await c.toss({ x: 0.02, z: 0.5 }, false);
  },
  async (t, w) => {
    const c = new Cast(t, w);
    const g = new Guide(t, w);
    const { rig, guest, host, cat, stage } = w;
    w.toMood({ hour: 0.96, pendant: 0.9, stand: 1, desk: 0.8, sign: 1, screens: 0.8 });
    void rig.go({ eye: at(1.06, 1.42, 2.25), at: at(-0.42, 0.88, 0.42), fov: 47, blur: 0.02, back: 0.6 }, 2.8).catch(() => {});
    g.attend(0.9);
    await c.ready();
    w.catDoes("photo");
    const way = towards(MEET.guest, MEET.host);
    const comes = quiet(g.go(MEET.host, way + Math.PI, 1.15));
    await c.go(MEET.guest, way, 1.15);
    guest.face.smile.goal = 0.8;
    await comes;
    await shake(t, w);
    // One picture to remember it by, all three together.
    void rig.go({ ...PHOTO, crop: 0.3 }, 2.2).catch(() => {});
    const lens = () => stage.camera.position;
    const turn = (spot: Spot, more: number) => Math.atan2(PHOTO.eye.x - spot.x, PHOTO.eye.z - spot.z) * 0.8 + more;
    await t.for(Promise.all([quiet(g.go(PORTRAIT.host, turn(PORTRAIT.host, 0.16), 1.1)), quiet(c.go(PORTRAIT.guest, turn(PORTRAIT.guest, -0.16), 1.1))]));
    for (const person of [guest, host]) {
      person.look(lens);
      person.face.smile.goal = 1;
    }
    const late = w.time + 4;
    await t.until(() => (cat.pose === "sit" && !cat.busy) || w.time > late);
    const waves = quiet(c.wave("host", 2.6));
    await t.wait(1.1);
    w.snap();
    await t.wait(0.7);
    // And from far away one sees the whole room.
    const from = at(6.9, 4.7, 8.6);
    void rig.go({ ...WHOLE, eye: from, at: at(0, 0.98, 0.1), fov: 25 }, 5).catch(() => {});
    await waves;
    await t.wait(1.4);
    const goodbye = quiet(c.wave("host", 2.2));
    await t.wait(0.3);
    await c.wave("guest", 2);
    await goodbye;
  },
];

export const ACTS: Record<StopId, Act[]> = { welcome, work: desk, claude, cv, clients, contact };

/** What can be opened in the room when somebody looks around alone: what happens first, if that is more than its first part, and then each part. */
export const OPENS: Partial<Record<ThingId, { first?: Act; items: Act[] }>> = {
  laptop: { first: openLaptop, items: [0, 1, 2, 3, 4].map(product) },
  books: { items: books },
  frames: { items: wall },
  receipt: { first: printBill, items: [] },
};

export { TINY };
