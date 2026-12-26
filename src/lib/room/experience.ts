import { Vector3, WebGLRenderer } from "three";
import type { Look } from "@/constants/looks";
import type { Stop } from "@/constants/tour";
import { WHOLE } from "./acts";
import type { Shot } from "./camera";
import { PHOTO } from "./acts";
import { Director } from "./director";
import type { CatAbout } from "./fur";
import { Hands } from "./hands";
import { LIGHTS } from "./hours";
import { loadFiles } from "./interior";
import { Pack } from "./pack";
import { sheet, type Fonts } from "./pen";
import type { PeopleAbout } from "./people";
import { Sound } from "./sound";
import { TIERS, type Tier } from "./stage";
import type { RoomPack } from "./types";
import { World } from "./world";

const UP = new Vector3(0, 1, 0);

/** How many files there are to fetch before the room can be shown. */
export const FILES = 5 + LIGHTS.length + 3;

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

/** How wide the camera saw, in degrees from top to bottom, when scripts/room/stills.mjs took the picture that stands on the page before the 3D is there. */
const STILL = 33.5;

/** The room before anybody presses anything: how long it has been turning, and how high its picture on the page is, in heights of the window. */
interface Resting {
  time: number;
  size: number;
}

/** The view before anybody presses anything: the whole room, slowly turning. */
const waiting = (resting: Resting): Shot => ({
  ...WHOLE,
  back: 0,
  crop: 1,
  get fov() {
    return (Math.atan(Math.tan((STILL * Math.PI) / 360) / resting.size) * 360) / Math.PI;
  },
  eye: () => {
    const { eye } = WHOLE;
    if (typeof eye === "function") return eye();
    const turn = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : Math.sin(resting.time * 0.12) * 0.16;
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
    private readonly resting: Resting,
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
    const somebody = <T>(name: string) => Pack.load<T>(`${base}/${name}.bin`, signal).then((pack) => (done(), pack));
    const [files, guest, host, cat] = await Promise.all([
      loadFiles(base, (href) => Pack.load(href, signal) as Promise<RoomPack>, LIGHTS, done, signal),
      somebody<PeopleAbout>("guest"),
      somebody<PeopleAbout>("host"),
      somebody<CatAbout>("muezza"),
    ]);
    signal.throwIfAborted();
    const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    const resting = { time: 0, size: 1 };
    const world = new World(renderer, { files, guest, host, cat }, tierFor(), fonts, waiting(resting));
    const experience = new Experience(canvas, world, stops, base, resting);
    world.hostDoes("work");
    world.catDoes("sun");
    world.rig.still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    try {
      await world.stage.prepare();
      signal.throwIfAborted();
    } catch (why) {
      experience.dispose();
      throw why;
    }
    return experience;
  }

  private fit() {
    const { clientWidth: wide, clientHeight: high } = this.canvas;
    if (!wide || !high) return;
    this.world.stage.size(wide, high, devicePixelRatio);
    // A canvas is empty after a change of its size, and this one comes too late for the next picture.
    if (this.started && this.inView && !document.hidden) this.picture();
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
    // This empties the canvas, so it has to come before the picture.
    if (this.pace.add(seconds)) this.world.stage.save(this.pace.level);
    this.picture();
  };

  /** Moves everything on. Long steps are taken in pieces, so that nobody skips over the floor. */
  advance(seconds: number) {
    const pieces = Math.max(1, Math.ceil(seconds / 0.034));
    for (let i = 0; i < pieces; i++) {
      this.resting.time += seconds / pieces;
      this.director.step(seconds / pieces);
    }
    this.sound.step(seconds);
  }

  picture() {
    this.world.stage.draw();
    for (const watcher of this.watchers) watcher();
  }

  /** Takes a photo of everybody in the room, in a size of its own. The window goes on with its picture at once. */
  photo(wide: number, high: number) {
    const { stage, rig } = this.world;
    const { canvas, pen } = sheet(wide, high);
    const { held } = stage.film;
    stage.film.held = 0;
    stage.exactly(wide, high);
    rig.once(PHOTO);
    stage.draw();
    pen.drawImage(this.canvas, 0, 0);
    stage.film.held = held;
    stage.save(this.pace.level);
    rig.step(0, stage.time);
    this.picture();
    return canvas;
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

  /** Puts the room where its picture stands on the page, and makes it just as large. */
  rest(picture: Element) {
    const all = this.canvas.getBoundingClientRect();
    const own = picture.getBoundingClientRect();
    if (!all.height || !own.height) return;
    this.resting.size = own.height / all.height;
    this.frame((own.left + own.right - all.left - all.right) / all.width, (all.top + all.bottom - own.top - own.bottom) / all.height, true);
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
