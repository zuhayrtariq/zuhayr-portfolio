import { Vector3 } from "three";
import { readingTime, THINGS, type Stop, type StopId, type ThingId } from "@/constants/tour";
import { ACTS, Cast } from "./acts";
import type { Orbit } from "./camera";
import { Cut, quiet, Take } from "./clock";
import type { Wall } from "./interior";
import { clamp, mix, smooth, wrap } from "./numbers";
import type { Spot } from "./path";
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

export const FIRST: Scene = { mode: "tour", stop: 0, beat: 0, playing: true, over: false, card: null, hour: 0.1, lamps: false, sign: false };

/** The lamps that people switch on themselves when it gets dark. */
const lampsAt = (hour: number, on: boolean | null) => {
  const evening = on === null ? smooth(0.2, 0.45, hour) : Number(on);
  const night = on === null ? smooth(0.3, 0.7, hour) : Number(on);
  return { pendant: 0.85 * evening, stand: 0.95 * evening, desk: 0.95 * night, screens: mix(0.4, 0.95, smooth(0.2, 0.7, hour)) };
};

/** The view of the whole room that walking around starts with. */
const WIDE: Orbit = { yaw: 0.7, pitch: 0.46, far: 10.4 };
const MIDDLE = new Vector3(0, 0.9, 0);

/** Runs the tour, and lets the visitor walk around in the room. */
export class Director {
  readonly scene = new Store<Scene>(FIRST);
  /** The direction that the visitor asks for by keys: to the right and forwards. */
  readonly keys = { x: 0, y: 0 };
  /** How much of the time for the text has gone by, from 0 to 1. */
  progress = 0;
  private take = new Take();
  private waited = 0;
  private acted = false;
  /** Whether nothing is in the visitor's hands any more, so that they can be sent anywhere. */
  private ready = false;
  private steered = false;
  private lamps: boolean | null = null;
  private sign: boolean | null = null;
  private readonly pivot = new Vector3();
  private readonly eyes = new Vector3();

  constructor(
    readonly world: World,
    readonly stops: Stop[],
  ) {}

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
    scene.set({ mode: "tour", stop, beat, card: null, over: false });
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
    scene.set({ mode: "free", card: null, hour: clamp(world.mood.hour.goal) });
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
    this.scene.set({ card: null });
    this.world.rig.face(WIDE);
  }

  /** Goes to one of the things in the room. Pressing it once more does something with it. */
  use(id: ThingId) {
    const { scene, world } = this;
    const thing = THINGS[id];
    if ("stop" in thing) return id === "receipt" ? this.chapter("claude", 3) : this.chapter(thing.stop);
    if (scene.get().mode === "tour") this.explore();
    const again = scene.get().card === id;
    const { spot, look, view } = PLACES[id];
    scene.set({ card: id });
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
  at(x: number, y: number): { thing: ThingId } | { floor: Spot } | null {
    const { camera } = this.world.stage;
    const from = camera.position.clone();
    const way = new Vector3(x, y, 0.5).unproject(camera).sub(from).normalize();
    const thing = pressed(from, way, this.world, this.hidden);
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
    scene.set({ card: null });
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
    if (!this.ready) return;
    if (!this.steered) {
      this.take.end();
      this.steered = true;
      guest.look(null);
      this.scene.set({ card: null });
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
    const { card } = this.scene.get();
    // The camera follows the visitor, more closely the nearer it is.
    const near = 1 - clamp((rig.distance - 3.4) / 6.5);
    world.guestAt(this.pivot).setY(0.95);
    if (card) {
      const { mark, look, close } = PLACES[card];
      const place = typeof mark === "function" ? mark(world) : now(look, world);
      if (close) this.pivot.copy(place);
      else {
        this.pivot.lerp(this.eyes.copy(place).clampLength(0, 4), 0.55);
        const high = Math.min(place.y, 2.5);
        this.pivot.y = Math.min(high, mix(0.95, high, 0.6));
      }
    } else this.pivot.lerp(MIDDLE, 1 - mix(0.3, 1, near));
    rig.pivot.copy(this.pivot);
    rig.near = card ? 0.35 : 0;
    // Zuhayr sits down for a question. Otherwise they come along.
    world.hostDoes(card === "chair" ? "listen" : "guide");
    // Muezza stays with whoever strokes her, until they turn to something else.
    if (card !== "cat") world.catDoes("roam");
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
      const need = readingTime(this.stops[stop].beats[beat]);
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
