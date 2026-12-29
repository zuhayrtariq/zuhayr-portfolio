import { Vector3 } from "three";
import { HELPINGS, readingTime, THINGS, type Beat, type Care, type Stop, type StopId, type ThingId } from "@/constants/tour";
import { ACTS, Cast, FEEDING, OPENS, PHOTO, PORTRAIT } from "./acts";
import type { Orbit } from "./camera";
import { Cut, quiet, Take } from "./clock";
import { Guide } from "./guide";
import { BOWL } from "./hers";
import type { Wall } from "./interior";
import { clamp, mix, smooth, wrap } from "./numbers";
import type { Spot } from "./path";
import { wave } from "./manners";
import { besideThem, BEFORE, now, PLACES, pressed, THING_IDS, USE } from "./things";
import type { World } from "./world";

/** What the page has to know to draw its controls. */
export interface Scene {
  /** The tour plays, or the visitor walks around by themselves. */
  mode: "tour" | "free";
  stop: number;
  beat: number;
  /** Whether the tour goes on by itself. */
  playing: boolean;
  /** Whether the last scene has been seen to its end. */
  over: boolean;
  /** What is being looked at while walking around. */
  card: ThingId | null;
  /** Which part of an opened thing is shown, such as one book from the shelf: -1 before one has been chosen, and nothing while no thing is open. */
  item: number | null;
  /** What the visitor does for Muezza just now, or that everybody stands still for a photo. */
  doing: Care | "photo" | null;
  /** How many seconds are left until the photo is taken. */
  count: number;
  /** Whether Muezza has eaten enough for now. */
  full: boolean;
  /** The time of day while walking around: 0 is the afternoon, 1 the night. */
  hour: number;
  /** Whether the lamps and the sign on the wall are on while walking around. */
  lamps: boolean;
  sign: boolean;
}

/** Holds what the page draws, and tells it when that has changed. */
export class Store<T extends object> {
  private readonly heard = new Set<() => void>();
  constructor(private value: T) {}
  readonly get = () => this.value;
  readonly subscribe = (listener: () => void) => {
    this.heard.add(listener);
    return () => void this.heard.delete(listener);
  };
  set(change: Partial<T>) {
    if (Object.entries(change).every(([key, value]) => this.value[key as keyof T] === value)) return;
    this.value = { ...this.value, ...change };
    for (const listener of this.heard) listener();
  }
}

export const FIRST: Scene = { mode: "tour", stop: 0, beat: 0, playing: true, over: false, card: null, item: null, doing: null, count: 0, full: false, hour: 0.1, lamps: false, sign: false };

/** The lamps that people switch on themselves when it gets dark. */
const lampsAt = (hour: number, on: boolean | null) => {
  const evening = on === null ? smooth(0.2, 0.45, hour) : Number(on);
  const night = on === null ? smooth(0.3, 0.7, hour) : Number(on);
  return { pendant: 0.85 * evening, stand: 0.95 * evening, desk: 0.95 * night, screens: mix(0.4, 0.95, smooth(0.2, 0.7, hour)) };
};

/** The view of the whole room that walking around starts with. */
const WIDE: Orbit = { yaw: 0.7, pitch: 0.46, far: 10.4 };
const MIDDLE = new Vector3(0, 0.9, 0);
const FOOD = new Vector3(BOWL.x - 0.24, 0.62, BOWL.z - 0.2);

/** After how many seconds Muezza is hungry again. */
const HUNGRY = 150;

/** From where the visitor's care for Muezza is watched: feeding from across the bowl, and playing from far enough to see her run. */
const FEEDS: Orbit = { yaw: 0.36, pitch: 0.3, far: 3.7 };
const PLAYS: Orbit = { yaw: 0.62, pitch: 0.44, far: 6.2 };

/** Runs the tour, and lets the visitor walk around in the room. */
export class Director {
  readonly scene = new Store<Scene>(FIRST);
  /** The direction that the visitor asks for by keys: to the right and forwards. */
  readonly keys = { x: 0, y: 0 };
  /** How much of the time for the text has gone by, from 0 to 1. */
  progress = 0;
  /** For how long a moment of the tour is spoken, in seconds. Whatever makes the sound says so, and without sound it is nothing. */
  speech: (beat: Beat) => number = () => 0;
  private take = new Take();
  private waited = 0;
  private acted = false;
  /** Whether nothing is in the visitor's hands any more, so that they can be sent anywhere. */
  private ready = false;
  private steered = false;
  private lamps: boolean | null = null;
  private sign: boolean | null = null;
  private fullUntil = 0;
  /** Takes the photo that everybody stands still for. */
  private onPhoto: () => void = () => {};
  private readonly pivot = new Vector3();
  private readonly eyes = new Vector3();

  constructor(
    readonly world: World,
    readonly stops: Stop[],
  ) {
    world.snap = () => this.onPhoto();
  }

  private get beats() {
    return this.stops[this.scene.get().stop].beats;
  }

  // ------------------------------------------------------------ the tour

  /** Runs something as the scene of now. What ran before is cut. */
  private run(act: (t: Take) => Promise<void>, then?: () => void) {
    this.take.end();
    const own = (this.take = new Take());
    act(own).then(
      () => own === this.take && then?.(),
      (why: unknown) => {
        if (why instanceof Cut) return;
        // The tour goes on without a scene that failed.
        console.error(why);
        if (own === this.take) then?.();
      },
    );
  }

  /** Goes to a moment of the tour. */
  show(stop: number, beat = 0) {
    const { scene, world } = this;
    const from = scene.get();
    if (from.mode === "free") {
      this.steered = false;
      world.guest.drive(null);
    }
    this.lamps = this.sign = null;
    this.keys.x = this.keys.y = 0;
    world.rig.give();
    scene.set({ mode: "tour", stop, beat, card: null, item: null, doing: null, over: false });
    this.waited = this.progress = 0;
    this.acted = this.ready = false;
    this.run(
      (t) => ACTS[this.stops[stop].id][beat](t, world),
      () => (this.acted = true),
    );
  }

  /** Goes to the start of a chapter. */
  chapter(id: StopId, beat = 0) {
    const stop = this.stops.findIndex((one) => one.id === id);
    if (stop >= 0) this.show(stop, beat);
  }

  get first() {
    const { stop, beat } = this.scene.get();
    return !stop && !beat;
  }

  get last() {
    const { stop, beat } = this.scene.get();
    return stop === this.stops.length - 1 && beat === this.beats.length - 1;
  }

  next() {
    const { stop, beat } = this.scene.get();
    if (beat < this.beats.length - 1) this.show(stop, beat + 1);
    else if (stop < this.stops.length - 1) this.show(stop + 1);
  }

  back() {
    const { stop, beat } = this.scene.get();
    if (beat > 0) this.show(stop, beat - 1);
    else if (stop > 0) this.show(stop - 1, this.stops[stop - 1].beats.length - 1);
  }

  play(on: boolean) {
    this.scene.set({ playing: on });
  }

  // ------------------------------------------------------------ walking around

  /** Lets the visitor go where they want. */
  explore() {
    const { scene, world } = this;
    if (scene.get().mode === "free") return;
    scene.set({ mode: "free", card: null, item: null, doing: null, hour: clamp(world.mood.hour.goal) });
    this.lamps = this.sign = null;
    this.light();
    world.shows = null;
    world.hostDoes("guide");
    world.catDoes("roam");
    world.rig.take(MIDDLE);
    world.rig.face(WIDE);
    this.ready = false;
    this.run(
      async (t) => {
        const c = new Cast(t, world);
        await c.ready();
        if (world.guest.seated) await t.for(world.guest.rise());
      },
      () => (this.ready = true),
    );
  }

  /** Goes on with the tour where it was left. */
  resume() {
    const { stop, beat } = this.scene.get();
    this.show(stop, beat);
  }

  /** Changes the time of day. */
  setHour(hour: number) {
    this.scene.set({ hour });
    this.light();
  }

  private light() {
    const { hour } = this.scene.get();
    const mood = { hour, ...lampsAt(hour, this.lamps), sign: this.sign === null ? 0.95 * smooth(0.2, 0.5, hour) : Number(this.sign) };
    this.world.toMood(mood);
    this.scene.set({ lamps: mood.stand > 0.3, sign: mood.sign > 0.3 });
  }

  /** Closes the text about a thing and shows the whole room again. */
  close() {
    const { doing, item } = this.scene.get();
    this.leave();
    this.scene.set({ card: null, doing: null });
    if (doing === "photo") this.world.rig.take(MIDDLE);
    this.world.rig.face(WIDE);
    // Whoever feeds her or plays with her gets up again, and whoever reads puts the book back.
    if (doing || item !== null) this.idle();
  }

  /** Leaves the thing that was opened, and gives the camera back to the visitor. */
  private leave() {
    const { scene, world } = this;
    if (scene.get().item === null) return;
    scene.set({ item: null });
    world.rig.take(MIDDLE);
  }

  /** Opens a thing that has several parts, or shows one of them. Until it is closed, the camera goes where there is something to see. */
  open(id: ThingId, item?: number) {
    const { scene, world } = this;
    const { first, items } = OPENS[id]!;
    if (scene.get().doing === "photo") return;
    if (scene.get().mode === "tour") this.explore();
    // Pressing it once more goes on to its next part.
    const { card, item: now } = scene.get();
    const again = card === id && now !== null && items.length > 0;
    const next = item ?? (again ? (now + 1) % items.length : first ? -1 : 0);
    scene.set({ card: id, item: next, doing: null });
    this.steered = false;
    this.ready = false;
    world.shows = null;
    world.rig.give();
    this.run(
      (t) => (next < 0 ? first! : items[next])(t, world),
      () => {},
    );
    // The scenes come with their own hour. Here it stays as the visitor has set it.
    this.light();
  }

  /** The visitor stands up, with nothing in their hands. */
  private idle() {
    this.ready = false;
    this.run(
      (t) => new Cast(t, this.world).ready(),
      () => (this.ready = true),
    );
  }

  /** Does something for Muezza: strokes her, feeds her, or throws the ball for her, to a place or anywhere. */
  care(doing: Care, to?: Spot) {
    const { scene, world } = this;
    const { hers, rig } = world;
    if (scene.get().doing === "photo") return;
    if (doing === "stroke") return this.look("cat");
    if (doing === "feed" && scene.get().full) return;
    if (scene.get().mode === "tour") this.explore();
    this.leave();
    const goesOn = scene.get().doing === doing;
    // The ball stays in the hand from one throw to the next.
    hers.ball.keep = doing === "play" && hers.ball.held;
    scene.set({ card: "cat", doing });
    this.steered = false;
    this.ready = false;
    world.shows = null;
    if (!goesOn) rig.face(doing === "feed" ? FEEDS : PLAYS);
    world.catDoes(doing === "feed" ? "eat" : "chase");
    if (doing === "feed") {
      const bowl = new Vector3(BOWL.x, 0.1, BOWL.z);
      world.shows = { look: () => world.cat.eyesAt(), spot: besideThem(world, FEEDING.spot, bowl, FEEDS.yaw), visitor: FEEDING.spot, kneels: true };
      world.hostDoes("guide", true);
    }
    this.run(
      async (t) => {
        const c = new Cast(t, world);
        if (!hers.ball.held) await c.ready();
        if (world.guest.seated) await t.for(world.guest.rise(0.95));
        this.ready = true;
        await (doing === "feed" ? c.feed() : c.toss(to));
        if (doing === "feed" && hers.helpings >= HELPINGS) {
          this.fullUntil = world.time + HUNGRY;
          scene.set({ full: true });
        }
      },
      () => (this.ready = true),
    );
  }

  /** Says what takes the photo at the end of the countdown. */
  whenPhoto(then: () => void) {
    this.onPhoto = then;
  }

  /** Everybody comes together under Zuhayr's name, looks into the camera, and counts to three. */
  photo() {
    const { scene, world } = this;
    if (scene.get().doing === "photo") return;
    if (scene.get().mode === "tour") this.explore();
    this.leave();
    const { guest, host, rig, stage } = world;
    scene.set({ card: null, doing: "photo", count: 0 });
    this.steered = false;
    this.ready = false;
    world.shows = null;
    this.run(
      async (t) => {
        const c = new Cast(t, world);
        const g = new Guide(t, world);
        t.last(() => {
          scene.set({ count: 0, ...(scene.get().doing === "photo" ? { doing: null } : {}) });
          for (const person of [guest, host]) person.look(null);
        });
        g.attend(0.9);
        world.catDoes("photo");
        rig.give();
        const there = quiet(rig.go(PHOTO, 2.4));
        await c.ready();
        const lens = () => stage.camera.position;
        const facing = (spot: Spot) => Math.atan2(PHOTO.eye.x - spot.x, PHOTO.eye.z - spot.z) * 0.8;
        const comes = quiet(g.go(PORTRAIT.host, facing(PORTRAIT.host) + 0.16, 1.2));
        await c.go(PORTRAIT.guest, facing(PORTRAIT.guest) - 0.16, 1.25);
        await comes;
        await t.for(there);
        host.look(lens);
        guest.look(lens);
        guest.face.smile.goal = 1;
        host.face.smile.goal = 1;
        const late = world.time + 5;
        await t.until(() => (world.cat.pose === "sit" && !world.cat.busy) || world.time > late);
        const waves = quiet(wave(t, world, "host", 3.2));
        for (let left = 3; left > 0; left--) {
          scene.set({ count: left });
          world.play("tap", undefined, 1.4);
          await t.wait(0.85);
        }
        scene.set({ count: 0 });
        this.onPhoto();
        await waves;
      },
      () => {
        this.ready = true;
        scene.set({ doing: null });
        rig.take(MIDDLE);
        rig.face(WIDE);
      },
    );
  }

  /** Goes to one of the things in the room. Pressing it once more does something with it. */
  use(id: ThingId) {
    if (this.scene.get().doing === "photo") return;
    if (id === "bowl") return this.care("feed");
    if (id === "padel" && this.scene.get().card === id) return this.care("play");
    this.look(id);
  }

  private look(id: ThingId) {
    const { scene, world } = this;
    const thing = THINGS[id];
    if ("stop" in thing) return this.chapter(thing.stop);
    if ("items" in thing) return this.open(id);
    if (scene.get().mode === "tour") this.explore();
    this.leave();
    const again = scene.get().card === id;
    const { spot, look, view } = PLACES[id];
    scene.set({ card: id, doing: id === "cat" ? "stroke" : null });
    const watch = () => {
      const [yaw, pitch, far] = now(view, world);
      world.rig.face({ yaw, pitch, far });
    };
    watch();
    this.steered = false;
    this.run(
      async (t) => {
        const { guest } = world;
        const c = new Cast(t, world);
        if (id === "player") {
          // The needle waits for the visitor's hand.
          world.handOnNeedle = true;
          t.last(() => (world.handOnNeedle = false));
        }
        const waits = quiet(BEFORE[id]?.(t, world) ?? Promise.resolve());
        await c.ready();
        this.ready = true;
        await waits;
        // Muezza may have gone a little further.
        if (BEFORE[id]) watch();
        const place = world.floor.nearest(now(spot, world));
        const goal = now(look, world);
        // Zuhayr comes along and shows it to them.
        world.shows = null;
        if (id !== "chair") {
          world.shows = { look: typeof look === "function" ? () => look(world) : look, spot: besideThem(world, place, goal, now(view, world)[0]), visitor: place };
          world.hostDoes("guide", true);
        }
        await c.go(place, Math.atan2(goal.x - place.x, goal.z - place.z), 1.25);
        guest.look(typeof look === "function" ? () => look(world) : look);
        await USE[id]?.(t, world, c, again);
        world.handOnNeedle = false;
        if (again && id === "lamp") this.lamps = !scene.get().lamps;
        if (again && id === "sign") this.sign = !scene.get().sign;
        this.light();
      },
      () => (this.ready = true),
    );
  }

  /** Whether a wall is taken away because the camera is behind it. */
  readonly hidden = (wall: Wall) => !this.world.stage.interior.group(wall).visible;

  /** Where the name of a thing hangs in the picture, from 0 to 1, or nothing while it cannot be seen. */
  mark(id: ThingId): { x: number; y: number } | null {
    const { mark, wall } = PLACES[id];
    if (wall && this.hidden(wall)) return null;
    const { x, y, z } = this.world.stage.onScreen(now(mark, this.world), this.eyes);
    return z < 1 && x > 0 && x < 1 && y > 0 && y < 1 ? { x, y: 1 - y } : null;
  }

  /** Turns the room until a thing can be seen, for somebody who goes from name to name with the keyboard. */
  turnTo(id: ThingId) {
    const at = this.mark(id);
    if (at && at.x > 0.1 && at.x < 0.9 && at.y > 0.08 && at.y < 0.85) return;
    const [yaw, pitch] = now(PLACES[id].view, this.world);
    this.world.rig.face({ yaw, pitch: Math.max(pitch, 0.3), far: 7 });
  }

  /** What is under a point of the picture, given from -1 to 1. */
  at(x: number, y: number, wide = 0): { thing: ThingId } | { floor: Spot } | null {
    const { camera } = this.world.stage;
    const from = camera.position.clone();
    const way = new Vector3(x, y, 0.5).unproject(camera).sub(from).normalize();
    const thing = pressed(from, way, this.world, this.hidden, wide);
    if (thing) return { thing: thing.id };
    if (way.y > -0.02) return null;
    const far = -from.y / way.y;
    const spot = { x: from.x + way.x * far, z: from.z + way.z * far };
    return Math.abs(spot.x) < 3 && Math.abs(spot.z) < 2.5 ? { floor: spot } : null;
  }

  /** Walks to a place on the floor. */
  walkTo(spot: Spot) {
    const { world, scene } = this;
    if (scene.get().mode !== "free") return;
    if (scene.get().doing === "photo") return;
    // While somebody plays with Muezza, the ball goes there and not the visitor.
    if (scene.get().doing === "play") return this.care("play", world.floor.nearest(spot));
    this.leave();
    scene.set({ card: null, doing: null });
    this.steered = false;
    this.run(
      async (t) => {
        const c = new Cast(t, world);
        await c.ready();
        this.ready = true;
        const { guest } = world;
        const goal = world.floor.nearest(spot);
        if (guest.seated) await t.for(guest.rise(0.9));
        const way = world.floor.way({ x: guest.x, z: guest.z }, goal, [{ x: world.host.x, z: world.host.z, r: 0.42 }]);
        const from = way.length > 1 ? way[way.length - 2] : guest;
        await c.go(goal, Math.atan2(goal.x - from.x, goal.z - from.z), 1.25);
      },
      () => (this.ready = true),
    );
  }

  /** Walks by the keys, around what is in the way. */
  private steer() {
    const { keys, world } = this;
    const { guest, floor, rig, host, cat, perch } = world;
    if (!keys.x && !keys.y) {
      if (this.steered) guest.drive(null);
      this.steered = false;
      return;
    }
    // Whoever walks away puts down what they hold first.
    if (this.scene.get().item !== null) this.close();
    if (!this.ready) return;
    if (!this.steered) {
      this.take.end();
      this.steered = true;
      guest.look(null);
      this.scene.set({ card: null, doing: null });
    }
    // Nobody walks while they squat.
    if (guest.low > 0.35) return;
    const [sin, cos] = [Math.sin(rig.heading), Math.cos(rig.heading)];
    const way = Math.atan2(cos * keys.x - sin * keys.y, -sin * keys.x - cos * keys.y);
    const free = (turn: number) =>
      [0.16, 0.34].every((far) => {
        const spot = { x: guest.x + Math.sin(way + turn) * far, z: guest.z + Math.cos(way + turn) * far };
        return floor.clear(spot) > 0.19 && Math.hypot(spot.x - host.x, spot.z - host.z) > 0.42 && (perch !== null || Math.hypot(spot.x - cat.x, spot.z - cat.z) > 0.28);
      });
    const turn = [0, 0.45, -0.45, 0.9, -0.9, 1.3, -1.3].find(free);
    guest.drive(turn === undefined ? null : wrap(way + turn));
  }

  private roam() {
    this.steer();
    const { world } = this;
    const { rig } = world;
    const { card, item, doing, full } = this.scene.get();
    if (full && world.time > this.fullUntil) {
      world.hers.helpings = 0;
      this.scene.set({ full: false });
    }
    if (doing === "photo" || item !== null) return;
    // The camera follows the visitor, more closely the nearer it is.
    const near = 1 - clamp((rig.distance - 3.4) / 6.5);
    world.guestAt(this.pivot).setY(0.95);
    if (card) {
      const { mark, look, close } = PLACES[card];
      const place = doing === "feed" ? FOOD : typeof mark === "function" ? mark(world) : now(look, world);
      if (close) this.pivot.copy(place);
      else {
        // She runs far while somebody plays with her, and must not run out of a narrow picture.
        this.pivot.lerp(this.eyes.copy(place).clampLength(0, 4), doing === "play" ? 0.8 : 0.55);
        const high = Math.min(place.y, 2.5);
        this.pivot.y = Math.min(high, mix(0.95, high, 0.6));
      }
    } else this.pivot.lerp(MIDDLE, 1 - mix(0.3, 1, near));
    rig.pivot.copy(this.pivot);
    rig.near = !card ? 0 : doing === "play" ? 0.18 : 0.35;
    // Zuhayr sits down for a question. Otherwise they come along.
    world.hostDoes(card === "chair" ? "listen" : "guide");
    // Then Muezza jumps onto their lap. She stays with whoever strokes her, until they turn to something else.
    // Whoever eats is left in peace.
    if (card !== "cat" && !(world.catIs === "eat" && world.hers.food > 0 && !world.hers.held)) world.catDoes(card === "chair" ? "lap" : "roam");
  }

  /** The thing that is nearest to the visitor, if they stand close enough to use it. Muezza often is, and comes after the others. */
  get near(): ThingId | null {
    const { guest, cat } = this.world;
    let best: ThingId | null = null;
    let least = 0.75;
    for (const id of THING_IDS) {
      const { spot } = PLACES[id];
      const far = typeof spot === "function" ? Math.hypot(cat.x - guest.x, cat.z - guest.z) - 0.2 : Math.hypot(spot.x - guest.x, spot.z - guest.z);
      if (far < least) [best, least] = [id, far];
    }
    return best;
  }

  // ------------------------------------------------------------ time

  step(dt: number) {
    this.take.step(dt);
    const { mode, playing, beat, stop } = this.scene.get();
    if (mode === "tour") {
      this.waited += dt;
      const now = this.stops[stop].beats[beat];
      const need = Math.max(readingTime(now), this.speech(now));
      this.progress = clamp(this.waited / need) * (this.acted ? 1 : 0.98);
      if (this.acted && this.waited >= need) {
        if (this.last) this.scene.set({ over: true });
        else if (playing) this.next();
      }
    } else this.roam();
    this.world.step(dt);
  }

  dispose() {
    this.take.end();
  }
}
