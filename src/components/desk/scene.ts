import { isDark, timeThere } from "@/lib/clock";
import { createLights } from "@/lib/desk/lights";
import { createPaints, show } from "@/lib/desk/parts";
import { CHAIR_TURN, createFloorShadows, createRoom, type Room } from "@/lib/desk/room";
import { createDesk, createShadows, createStudio, type Desk } from "@/lib/desk/studio";
import { between, createWall, facing, isNarrow, look as aim, opening, type Pose, type Stage } from "@/lib/desk/view";
import {
  CanvasTexture,
  ImageBitmapLoader,
  LinearFilter,
  LinearMipmapLinearFilter,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Raycaster,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector2,
  Vector3,
  type Object3D,
} from "three";
import type { Muezza } from "@/lib/desk/muezza";
import type { Zuhayr } from "@/lib/desk/zuhayr";

const smooth = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);

/** The view takes this long from one place to the next, in seconds. */
const FLIGHT = 1.15;

/** A page takes this long to scroll from its top to its bottom on a screen, in seconds, and rests this long at each end. */
const READING = 9;
const REST = 2.2;

const pageAt = (seconds: number) => {
  const loop = 2 * (READING + REST);
  const t = seconds % loop;
  if (t < REST) return 0;
  if (t < REST + READING) return smooth((t - REST) / READING);
  if (t < 2 * REST + READING) return 1;
  return 1 - smooth((t - 2 * REST - READING) / READING);
};

export const loadPicture = async (src: string, narrow = false) => {
  // Next resizes and compresses the pictures; a phone gets smaller ones.
  const url = `/_next/image?url=${encodeURIComponent(src)}&w=${narrow ? 828 : 1280}&q=75`;
  const bitmap = await new ImageBitmapLoader().setOptions({ imageOrientation: "flipY", premultiplyAlpha: "none" }).loadAsync(url);
  const texture = new Texture(bitmap);
  texture.flipY = false;
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
};

/** The screens go dark and come back when the Mac mini is pressed. Each number is a time in seconds, or how long something takes. */
const RESTART = { off: 0.3, light: 0.9, hello: 1.25, stays: 3.1, apart: 0.22, on: 0.35 };
/** The order the products come back in: the two monitors, then the laptops from the nearest to the furthest. */
const WAKES = [0, 1, 3, 2, 4];

/** What the two monitors say while the desk starts: a greeting, by name for somebody who came by a link written for them. */
const createGreeting = (visitor?: string) => {
  const sides = [0, 1].map(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 575;
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return { pen: canvas.getContext("2d")!, texture };
  });
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-poster") || "serif";
  const write = () => {
    const words = visitor ? [["Hello,"], [visitor]] : [["Hello"], [`It’s ${timeThere()}`, "in Karachi"]];
    sides.forEach(({ pen, texture }, side) => {
      const lines = words[side];
      pen.fillStyle = "#14213d";
      pen.fillRect(0, 0, 1024, 575);
      pen.fillStyle = "#fbf6ea";
      pen.textAlign = "center";
      pen.textBaseline = "middle";
      const size = lines.length > 1 ? 190 : 300;
      pen.font = `${size}px ${family}`;
      // A long name is set smaller, until it fits.
      const widest = Math.max(...lines.map((line) => pen.measureText(line).width));
      const fitted = Math.min(size, (size * 880) / widest);
      pen.font = `${fitted}px ${family}`;
      lines.forEach((line, row) => pen.fillText(line, 512, 287 + (row - (lines.length - 1) / 2) * fitted * 1.02 + fitted * 0.04));
      texture.needsUpdate = true;
    });
  };
  return { write, textures: sides.map(({ texture }) => texture) };
};

/** Something in the room that answers when it is pressed: a screen, by its number, or one of the other things. */
export type Thing = number | "photo" | "cat" | "me" | keyof Desk["things"] | keyof Room["things"];

/** Where the suitcase stands. */
const SUITCASE = { x: -8.8 };

/** How something moves after a touch, `t` seconds later. It is still again once that is over. */
const MOVES: Partial<Record<Thing, { lasts: number; to: (part: Object3D, t: number) => void }>> = {
  plant: {
    lasts: 2.6,
    to: (part, t) => {
      const sway = Math.exp(-2 * t) * Math.sin(t * 11);
      part.rotation.z = sway * 0.11;
      part.rotation.x = sway * 0.05;
    },
  },
  medal: {
    lasts: 5,
    to: (part, t) => {
      part.rotation.z = Math.exp(-0.9 * t) * Math.sin(t * 5.2) * 0.5;
    },
  },
  mug: {
    lasts: 0.62,
    to: (part, t) => {
      const turn = Math.min(1, t / 0.5);
      part.position.y = Math.sin(Math.PI * turn) * 0.75;
      part.rotation.y = -0.7 + smooth(turn) * Math.PI * 2;
    },
  },
  chair: {
    lasts: 3.4,
    to: (part, t) => {
      // Twice round from where it stood, so that it ends up as it was.
      const turn = 1 - (1 - Math.min(1, t / 3.4)) ** 3;
      part.getObjectByName("seat")!.rotation.y = ((part.userData.from as number | undefined) ?? CHAIR_TURN) + turn * Math.PI * 4;
    },
  },
  suitcase: {
    lasts: 1.1,
    to: (part, t) => {
      // It rolls off a little and comes back.
      const roll = Math.exp(-3 * t) * Math.sin(t * 6);
      part.position.x = SUITCASE.x + roll * 1.6;
      part.rotation.z = -roll * 0.09;
    },
  },
};

/** The lamp on the desk, and the one that stands on the floor. */
export type Lamp = "lamp" | "standard";

export interface DeskScene {
  /** Flies to a place to look from. 0 is the whole desk, 1 the first screen. */
  goTo: (stop: number, now?: boolean) => void;
  lean: (x: number, y: number) => void;
  /** Walks around the room, in degrees. */
  turn: (across: number, up: number) => void;
  /** Comes back to where nothing in the room stands behind the words. */
  comeBack: () => void;
  /** What is under a point of the window, if it does something. */
  thingAt: (x: number, y: number) => Thing | undefined;
  /** Sets something moving, if it can. Pressing the Mac mini starts the screens again, with a greeting on the monitors. */
  touch: (thing: Thing) => void;
  isOn: (lamp: Lamp) => boolean;
  switchLamp: (lamp: Lamp) => void;
  /** Turns the lights in the room off, and the lamps on, or the other way around. */
  setNight: (night: boolean) => void;
  resize: () => void;
  setActive: (active: boolean) => void;
  dispose: () => void;
}

/**
 * Zuhayr's room: the desk with a picture on each screen, and what stands around it, drawn on `canvas`.
 * `wall` is a piece of the page that hangs behind it all.
 */
export const createDeskScene = async (
  canvas: HTMLCanvasElement,
  pictures: string[],
  { still = false, unit, wall, visitor }: { still?: boolean; unit?: number; wall?: HTMLElement; visitor?: string } = {}
): Promise<DeskScene> => {
  const studio = createStudio(canvas);
  const { renderer, scene, sun, dispose } = studio;
  const camera = new PerspectiveCamera();
  const paints = createPaints();
  const desk = createDesk(paints);
  const room = createRoom(paints);
  const { screens, photo } = desk;
  const things = { ...desk.things, ...room.things };
  scene.add(desk.group, room.group);

  // The lamp on the desk is on when it is dark in Karachi, until somebody switches it.
  const goals = { lamp: !still && isDark() ? 1 : 0, standard: 0, night: 0 };
  const lit = { lamp: 0, standard: 0, night: 0 };

  const measure = (): Stage => ({ width: canvas.clientWidth, height: canvas.clientHeight, unit });
  let stage = measure();
  const [onDesk, onFloor, print, ...textures] = await Promise.all([
    new TextureLoader().loadAsync("/desk/shadows.webp"),
    new TextureLoader().loadAsync("/desk/floor.webp"),
    loadPicture("/images/zuhayr-paris.jpg", true),
    ...pictures.map((src) => loadPicture(src, isNarrow(stage))),
  ]);
  const shades = [createShadows(onDesk), createFloorShadows(onFloor)];
  scene.add(...shades);
  const { set: light, lamps } = createLights(studio, paints, things, shades);
  show(photo, print);
  textures.forEach((texture, index) => {
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    show(screens[index], texture);
  });

  /** When the Mac mini was pressed, while the screens are on their way back. */
  let restarting: number | undefined;
  const greeting = still ? undefined : createGreeting(visitor);
  const power = (things.mini.getObjectByName("light") as Mesh<never, MeshBasicMaterial>).material;
  const glasses = screens.map((screen) => screen.material as MeshBasicMaterial);

  let poses: Pose[] = [];
  let frame = 0;
  let last = 0;
  /** Seconds since each page started scrolling on its screen. */
  const clocks = pictures.map((_, index) => index * 1.7);
  let active = true;
  const now = { x: 0, y: 0, across: 0, up: 0 };
  const goal = { x: 0, y: 0, across: 0, up: 0 };
  /** Where the view is, or is on its way to. It flies from one pose to the other, and `flown` is how far it has come. */
  let at = 0;
  let from = opening(stage);
  let to = from;
  let flown = 1;
  /** How far into the desk the view was when it set off: 0 at the opening and 1 at a screen. */
  let wasIn = 0;
  const depth = () => MathUtils.lerp(wasIn, at ? 1 : 0, smooth(flown));
  const pose = () => (flown < 1 ? between(from, to, smooth(flown)) : to);
  let hang: ReturnType<typeof createWall> | undefined;

  /** Zuhayr, who comes in when everything else is there and sits down on the chair, and their cat, who follows. */
  let host: Zuhayr | undefined;
  let cat: Muezza | undefined;
  let gone = false;

  /** What is moving, and for how many seconds it has been. */
  const moving = new Map<Thing, number>();

  const draw = () => {
    // The further into the desk, the less is left of a walk around the room.
    const stay = 1 - depth();
    aim(camera, pose(), stage, {
      x: now.x * 5 + now.across * stay,
      y: now.y * 3 + now.up * stay,
    });
    renderer.render(scene, camera);
    if (wall && hang && stay > 0) wall.style.transform = hang(camera);
  };

  /** Where the screens are, `t` seconds after the Mac mini was pressed. True once they are all back. */
  const restart = (t: number) => {
    const { off, light, hello, stays, apart, on } = RESTART;
    const back = hello + stays;
    power.color.setScalar(t < off ? 1 - t / off : t < light ? 0 : 1);
    glasses.forEach((glass, index) => {
      const says = greeting!.textures[index] as CanvasTexture | undefined;
      const greets = hello + index * 0.3;
      const returns = back + 0.3 + WAKES.indexOf(index) * apart;
      let map: Texture = textures[index];
      let bright = 0;
      if (t < off) bright = 1 - t / off;
      else if (says && t >= greets && t < back) {
        map = says;
        bright = Math.min(1, (t - greets) / on, (back - t) / 0.2);
      } else if (t >= returns) {
        bright = Math.min(1, (t - returns) / on);
        // Every page starts again from its top.
        if (glass.userData.dark) clocks[index] = 0;
      }
      glass.userData.dark = t >= off && t < returns;
      if (glass.map !== map) glass.map = map;
      glass.color.setScalar(bright);
    });
    return t > back + 0.3 + (WAKES.length - 1) * apart + on;
  };

  const letHostIn = async () => {
    const { Zuhayr } = await import("@/lib/desk/zuhayr");
    const made = await Zuhayr.load(studio, camera, things.chair, lamps);
    if (gone) return;
    scene.add(made.group);
    await renderer.compileAsync(made.group, camera, scene);
    if (gone) return;
    host = made;
    void host.live().catch(() => {});
  };

  const letCatIn = async () => {
    const { Muezza } = await import("@/lib/desk/muezza");
    const made = await Muezza.load(studio, camera, things.chair, lamps, stage);
    if (gone) return;
    scene.add(made.group);
    await renderer.compileAsync(made.group, camera, scene);
    if (gone) return;
    // She follows Zuhayr in.
    await host?.arrived;
    if (gone) return;
    cat = made;
    cat.host = host ?? null;
    void cat.live();
  };

  const tick = (time: number) => {
    const passed = last ? Math.min(time - last, 60) : 16;
    last = time;
    const step = 1 - Math.exp(-passed / 110);
    for (const key of ["x", "y", "across", "up"] as const) {
      const left = goal[key] - now[key];
      now[key] = Math.abs(left) < 0.0004 ? goal[key] : now[key] + left * step;
    }
    if (flown < 1) flown = Math.min(1, flown + passed / 1000 / FLIGHT);
    let changed = false;
    for (const key of ["lamp", "standard", "night"] as const) {
      const left = goals[key] - lit[key];
      if (!left) continue;
      lit[key] = Math.abs(left) < 0.002 ? goals[key] : lit[key] + left * (1 - Math.exp(-passed / (key === "night" ? 160 : 90)));
      changed = true;
    }
    if (changed) light(lit);
    // The chair looks where the mouse goes, unless the cat is about to jump. Once Zuhayr comes in, it is theirs to turn.
    if (!moving.has("chair") && !cat?.holdsChair && !host?.holdsChair && !host?.seated) {
      const seat = things.chair.getObjectByName("seat")!;
      const left = MathUtils.euclideanModulo(CHAIR_TURN + now.x * 0.5 - seat.rotation.y + Math.PI, 2 * Math.PI) - Math.PI;
      seat.rotation.y += left * Math.min(1, step * 2.5);
    }
    for (const [thing, since] of moving) {
      const { lasts, to } = MOVES[thing]!;
      const t = since + passed / 1000;
      const over = t >= lasts;
      to(things[thing as keyof typeof things], over ? lasts * 100 : t);
      if (over) moving.delete(thing);
      else moving.set(thing, t);
      sun.shadow.needsUpdate = true;
    }
    // By the clock, so that it takes as long on a slow device as on a fast one.
    if (restarting !== undefined && restart((time - restarting) / 1000)) restarting = undefined;
    textures.forEach((texture, index) => {
      clocks[index] += passed / 1000;
      const room = 1 - texture.repeat.y;
      if (room > 0) texture.offset.y = room * (1 - pageAt(clocks[index]));
    });
    if (host) {
      host.spinning = moving.has("chair");
      host.kept = Boolean(cat?.holdsChair);
      host.step(passed / 1000);
    }
    // From the second screen on, the floor is out of sight. On Zuhayr's lap she goes where it goes.
    if (at < 2 || flown < 1 || host?.seated) cat?.step(passed / 1000);
    draw();
    frame = requestAnimationFrame(tick);
  };

  const resize = () => {
    stage = measure();
    renderer.setSize(stage.width, stage.height, false);
    hang = createWall(stage);
    cat?.resize(stage);
    poses = [opening(stage), ...screens.slice(0, pictures.length).map((screen) => facing(screen, stage))];
    from = to = poses[at];
    flown = 1;
    draw();
  };

  // The shadows are only drawn again when something moves.
  sun.shadow.autoUpdate = false;
  sun.shadow.needsUpdate = true;
  light(lit);
  aim(camera, opening(stage), stage);
  await renderer.compileAsync(scene, camera);
  resize();
  if (!still) {
    frame = requestAnimationFrame(tick);
    // The room is complete without them, so nothing waits for them and nothing breaks if they do not come. Zuhayr comes first.
    void letHostIn()
      .catch(() => {})
      .then(letCatIn)
      .catch(() => {});
  }

  const ray = new Raycaster();
  return {
    goTo: (stop, straightAway) => {
      if (stop !== at) {
        wasIn = depth();
        from = pose();
        to = poses[stop];
        at = stop;
        flown = 0;
        // A page starts again from its top when the view comes to its screen, and a walk around the room is over.
        if (stop) clocks[stop - 1] = goal.across = goal.up = 0;
      }
      if (straightAway) flown = 1;
      if (still) draw();
    },
    lean: (x, y) => {
      goal.x = x;
      goal.y = y;
      cat?.follow(x * 2, -y * 2);
      host?.follow(x * 2, -y * 2);
    },
    turn: (across, up) => {
      goal.across = MathUtils.clamp(goal.across + across, -48, 66);
      goal.up = MathUtils.clamp(goal.up + up, -13, 26);
    },
    comeBack: () => {
      if (isNarrow(stage)) return;
      goal.across = MathUtils.clamp(goal.across, -14, 34);
      goal.up = MathUtils.clamp(goal.up, -6, 10);
    },
    thingAt: (x, y) => {
      ray.setFromCamera(new Vector2((x / stage.width) * 2 - 1, 1 - (y / stage.height) * 2), camera);
      const hit = ray.intersectObjects(scene.children, true).find(({ object }) => !(object instanceof Mesh && object.material instanceof MeshBasicMaterial && object.material.alphaMap));
      const nearest = hit?.distance ?? Infinity;
      const [toCat, toHost] = [cat?.hitBy(ray.ray) ?? Infinity, host?.hitBy(ray.ray) ?? Infinity];
      if (toCat < nearest && toCat <= toHost) return "cat";
      if (toHost < nearest) return "me";
      if (!hit) return undefined;
      if (hit.object === photo) return "photo";
      const index = screens.indexOf(hit.object as Mesh);
      if (index >= 0) return index;
      const named = Object.entries(things) as [keyof typeof things, Object3D][];
      for (let part: Object3D | null = hit.object; part; part = part.parent) {
        const found = named.find(([, thing]) => thing === part);
        if (found) return found[0];
      }
      return undefined;
    },
    touch: (thing) => {
      if (thing === "cat") return cat?.stroke();
      if (thing === "me") return host?.greet();
      if (thing === "mini") {
        if (restarting !== undefined) return;
        greeting?.write();
        restarting = performance.now();
        cat?.notice(things.mini.getWorldPosition(new Vector3()));
        host?.notice(screens[0].getWorldPosition(new Vector3()));
        return;
      }
      if (!MOVES[thing] || moving.has(thing) || (thing === "chair" && (cat?.holdsChair || host?.holdsChair))) return;
      if (thing === "chair") things.chair.userData.from = things.chair.getObjectByName("seat")!.rotation.y;
      moving.set(thing, 0);
      const where = things[thing as keyof typeof things].getWorldPosition(new Vector3());
      cat?.notice(where);
      if (thing !== "chair") host?.notice(where);
    },
    isOn: (lamp) => goals[lamp] === 1,
    switchLamp: (lamp) => {
      goals[lamp] = 1 - goals[lamp];
    },
    setNight: (night) => {
      goals.night = Number(night);
      goals.lamp = night || isDark() ? 1 : 0;
      goals.standard = Number(night);
    },
    resize,
    setActive: (next) => {
      if (still || next === active) return;
      active = next;
      last = 0;
      if (active) frame = requestAnimationFrame(tick);
      else cancelAnimationFrame(frame);
    },
    dispose: () => {
      active = false;
      gone = true;
      cancelAnimationFrame(frame);
      dispose();
    },
  };
};
