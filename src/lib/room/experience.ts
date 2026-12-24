import { Vector3, WebGLRenderer } from "three";
import type { Look } from "@/constants/looks";
import type { Stop } from "@/constants/tour";
import { WHOLE } from "./acts";
import type { Shot } from "./camera";
import { Director } from "./director";
import { Hands } from "./hands";
import { LIGHTS } from "./hours";
import { loadFiles } from "./interior";
import { Pack } from "./pack";
import type { Fonts } from "./pen";
import type { PeopleAbout } from "./people";
import { Sound } from "./sound";
import { TIERS, type Tier } from "./stage";
import type { RoomPack } from "./types";
import { World } from "./world";

const UP = new Vector3(0, 1, 0);

/** How many files there are to fetch before the room can be shown. */
export const FILES = 5 + LIGHTS.length + 2;

export interface Opening {
  /** Where scripts/room/finish.py put its files. */
  base: string;
  stops: Stop[];
  fonts: Fonts;
  /** Called with how much has been fetched, from 0 to 1. */
  progress: (share: number) => void;
  signal: AbortSignal;
}

/**
 * Phones get a simpler picture from the start. What is still too much for a device is given up while it runs.
 * Safari says 4 cores for everything with fewer than 8, which is every iPhone, so 4 must not count as slow.
 */
const tierFor = (): Tier => {
  const { hardwareConcurrency: cores = 4 } = navigator;
  const { deviceMemory: memory = 8 } = navigator as Navigator & { deviceMemory?: number };
  if (!matchMedia("(pointer: coarse)").matches) return cores <= 2 ? TIERS.middle : TIERS.high;
  return memory <= 3 || cores < 4 ? TIERS.low : TIERS.middle;
};

/** The picture before anybody presses anything: the whole room, slowly turning. On a wide window it leaves space for the words beside it. */
const waiting = (clock: () => number): Shot => ({
  ...WHOLE,
  fov: innerWidth > innerHeight ? 33.5 : 26,
  eye: () => {
    const { eye } = WHOLE;
    if (typeof eye === "function") return eye();
    const turn = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : Math.sin(clock() * 0.12) * 0.16;
    return eye.clone().applyAxisAngle(UP, turn);
  },
});

/** Watches how long the pictures take, and says when something has to be given up. */
class Pace {
  private sum = 0;
  private count = 0;
  private slow = 0;
  private was = 0;
  level = 0;
  /** Some screens only show thirty pictures a second, whatever one gives up. */
  private settled = false;

  /** Takes the seconds since the last picture. Returns true when the level has changed. */
  add(seconds: number) {
    if (this.settled || seconds > 0.4) return false;
    this.sum += seconds;
    if (++this.count < 45 && this.sum < 1) return false;
    const mean = this.sum / this.count;
    this.sum = this.count = 0;
    if (mean < 1 / 44) {
      this.slow = 0;
      return false;
    }
    if (++this.slow < 2) return false;
    this.slow = 0;
    if (this.level && mean > this.was * 0.94 && Math.abs(mean - 1 / 30) < 0.002) {
      this.level--;
      this.settled = true;
      return true;
    }
    if (this.level >= 4) {
      this.settled = true;
      return false;
    }
    this.was = mean;
    this.level++;
    return true;
  }
}

/** The whole thing: it fetches the room, draws it for as long as it is seen, and passes on what the visitor does. */
export class Experience {
  readonly director: Director;
  readonly hands: Hands;
  readonly sound: Sound;
  /** Called after every picture, for what the page lays over it. */
  private readonly watchers = new Set<() => void>();
  private onLost: () => void = () => {};
  private readonly pace = new Pace();
  private asked = 0;
  private last = 0;
  private started = false;
  /** Whether any of the picture is in the window. Before the tour, a reader may have scrolled down to the words. */
  private inView = true;
  private readonly size: ResizeObserver;
  private readonly view: IntersectionObserver;

  private constructor(
    private readonly canvas: HTMLCanvasElement,
    readonly world: World,
    stops: Stop[],
    base: string,
  ) {
    this.director = new Director(world, stops);
    this.sound = new Sound(base, world, this.director);
    this.hands = new Hands(canvas, this.director);
    this.size = new ResizeObserver(() => this.fit());
    this.size.observe(canvas);
    this.view = new IntersectionObserver((entries) => {
      this.inView = entries[entries.length - 1].isIntersecting;
      this.wake();
    });
    this.view.observe(canvas);
    this.fit();
    document.addEventListener("visibilitychange", this.wake);
    canvas.addEventListener("webglcontextlost", this.lost);
  }

  static async open(canvas: HTMLCanvasElement, { base, stops, fonts, progress, signal }: Opening) {
    let count = 0;
    const done = () => progress(++count / FILES);
    const people = (name: string) => Pack.load<PeopleAbout>(`${base}/${name}.bin`, signal).then((pack) => (done(), pack));
    const [files, guest, host] = await Promise.all([loadFiles(base, (href) => Pack.load(href, signal) as Promise<RoomPack>, LIGHTS, done, signal), people("guest"), people("host")]);
    signal.throwIfAborted();
    const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    let time = 0;
    const world = new World(renderer, { files, guest, host }, tierFor(), fonts, waiting(() => time));
    const experience = new Experience(canvas, world, stops, base);
    world.hostDoes("work");
    world.rig.still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    try {
      await world.stage.prepare();
      signal.throwIfAborted();
    } catch (why) {
      experience.dispose();
      throw why;
    }
    experience.before = (dt) => void (time += dt);
    return experience;
  }
  private before: (dt: number) => void = () => {};

  private fit() {
    const { clientWidth: wide, clientHeight: high } = this.canvas;
    if (wide && high) this.world.stage.size(wide, high, devicePixelRatio);
  }

  /** Draws from now on, whenever the picture can be seen. */
  start() {
    this.started = true;
    this.wake();
  }

  private readonly wake = () => {
    cancelAnimationFrame(this.asked);
    if (!this.started || document.hidden || !this.inView) return;
    this.last = performance.now();
    this.asked = requestAnimationFrame(this.draw);
  };

  private readonly draw = (now: number) => {
    this.asked = requestAnimationFrame(this.draw);
    const seconds = Math.max(0, (now - this.last) / 1000);
    this.last = now;
    this.advance(Math.min(seconds, 0.12));
    this.picture();
    if (this.pace.add(seconds)) this.world.stage.save(this.pace.level);
  };

  /** Moves everything on. Long steps are taken in pieces, so that nobody skips over the floor. */
  advance(seconds: number) {
    const pieces = Math.max(1, Math.ceil(seconds / 0.034));
    for (let i = 0; i < pieces; i++) {
      this.before(seconds / pieces);
      this.director.step(seconds / pieces);
    }
    this.sound.step(seconds);
  }

  picture() {
    this.world.stage.draw();
    for (const watcher of this.watchers) watcher();
  }

  /** Calls a function after every picture until the one that it gives back is called. */
  watch(watcher: () => void) {
    this.watchers.add(watcher);
    return () => void this.watchers.delete(watcher);
  }

  /** Says what to do when the graphics card gives up. */
  whenLost(then: () => void) {
    this.onLost = then;
  }

  /** Puts the middle of the room somewhere else in the picture, from -1 to 1, so that nothing covers it. */
  frame(x: number, y: number, now = false) {
    const { frame } = this.world.rig;
    for (const [spring, value] of [[frame.x, x], [frame.y, y]] as const) {
      if (now) spring.set(value);
      else spring.goal = value;
    }
  }

  /** Puts the room into one of the two looks of the site. */
  wear(look: Look) {
    const { lighting } = this.world.stage;
    lighting.look = look;
    lighting.set({});
  }

  private readonly lost = (event: Event) => {
    event.preventDefault();
    this.started = false;
    cancelAnimationFrame(this.asked);
    this.onLost();
  };

  dispose() {
    this.started = false;
    cancelAnimationFrame(this.asked);
    this.size.disconnect();
    this.view.disconnect();
    document.removeEventListener("visibilitychange", this.wake);
    this.canvas.removeEventListener("webglcontextlost", this.lost);
    this.hands.dispose();
    this.sound.dispose();
    this.director.dispose();
    this.world.dispose();
  }
}
