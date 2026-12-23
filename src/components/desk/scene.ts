import { isDark } from "@/lib/islamabad";
import { createPaints, show } from "@/lib/desk/parts";
import { createDesk, createShadows, createStudio, type Desk } from "@/lib/desk/studio";
import { between, facing, isNarrow, look, opening, type Pose, type Stage } from "@/lib/desk/view";
import {
  Color,
  ImageBitmapLoader,
  LinearFilter,
  LinearMipmapLinearFilter,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Raycaster,
  SpotLight,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector2,
  type Object3D,
  type SphereGeometry,
} from "three";

const smooth = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);
/** Rests at each stop, and eases between them. */
const settle = (t: number) => smooth(Math.min(1, Math.max(0, (t - 0.2) / 0.6)));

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

/** Something on the desk that answers when it is pressed: a screen, by its number, or one of the other things. */
export type Thing = number | "photo" | keyof Desk["things"];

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
};

const DAY = { sun: 1.7, room: 0.5, bulb: new Color("#ffffff") };
const LAMPLIT = { sun: 0.78, room: 0.34, bulb: new Color("#fff0b8") };

export interface DeskScene {
  /** Sets which stop to look from. 0 is the whole desk, 1 the first screen. */
  goTo: (progress: number, now?: boolean) => void;
  lean: (x: number, y: number) => void;
  /** What is under a point of the window, if it does something. */
  thingAt: (x: number, y: number) => Thing | undefined;
  /** Sets something moving, if it can. */
  touch: (thing: Thing) => void;
  lampIsOn: () => boolean;
  switchLamp: () => void;
  resize: () => void;
  setActive: (active: boolean) => void;
  dispose: () => void;
}

/** Zuhayr's desk with a picture on each screen, drawn on `canvas`. */
export const createDeskScene = async (
  canvas: HTMLCanvasElement,
  pictures: string[],
  { still = false, unit }: { still?: boolean; unit?: number } = {}
): Promise<DeskScene> => {
  const { renderer, scene, sun, dispose } = createStudio(canvas);
  const camera = new PerspectiveCamera();
  const { group, screens, photo, things } = createDesk(createPaints());
  scene.add(group);

  // The lamp is on when it is dark in Islamabad, until somebody switches it.
  const head = things.lamp.getObjectByName("head")!;
  const bulb = (things.lamp.getObjectByName("bulb") as Mesh<SphereGeometry, MeshBasicMaterial>).material;
  const glow = new SpotLight("#ffcf7d", 0, 0, 0.82, 0.75, 1.1);
  glow.target.position.set(-0.7, -5, 1.6);
  head.add(glow, glow.target);
  const lamp = { on: isDark(), now: 0 };
  const light = () => {
    glow.intensity = lamp.now * 64;
    sun.intensity = MathUtils.lerp(DAY.sun, LAMPLIT.sun, lamp.now);
    scene.environmentIntensity = MathUtils.lerp(DAY.room, LAMPLIT.room, lamp.now);
    bulb.color.lerpColors(DAY.bulb, LAMPLIT.bulb, lamp.now);
  };

  const measure = (): Stage => ({ width: canvas.clientWidth, height: canvas.clientHeight, unit });
  let stage = measure();
  const [shadows, print, ...textures] = await Promise.all([
    new TextureLoader().loadAsync("/desk/shadows.webp"),
    loadPicture("/images/zuhayr-paris.jpg", true),
    ...pictures.map((src) => loadPicture(src, isNarrow(stage))),
  ]);
  scene.add(createShadows(shadows));
  show(photo, print);
  textures.forEach((texture, index) => {
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    show(screens[index], texture);
  });

  let poses: Pose[] = [];
  let frame = 0;
  let last = 0;
  /** Seconds since each page started scrolling on its screen. */
  const clocks = pictures.map((_, index) => index * 1.7);
  let visiting = 0;
  let active = true;
  const now = { progress: 0, x: 0, y: 0 };
  const goal = { progress: 0, x: 0, y: 0 };

  /** What is moving, and for how many seconds it has been. */
  const moving = new Map<Thing, number>();

  const draw = () => {
    const stop = Math.min(Math.floor(now.progress), poses.length - 2);
    look(camera, between(poses[stop], poses[stop + 1], settle(now.progress - stop)), stage, { x: now.x * 5, y: now.y * 3 });
    renderer.render(scene, camera);
  };

  const tick = (time: number) => {
    const passed = last ? Math.min(time - last, 60) : 16;
    last = time;
    const step = 1 - Math.exp(-passed / 110);
    for (const key of ["progress", "x", "y"] as const) {
      const left = goal[key] - now[key];
      now[key] = Math.abs(left) < 0.0004 ? goal[key] : now[key] + left * step;
    }
    if (Math.abs(Number(lamp.on) - lamp.now) > 0.002) {
      lamp.now += (Number(lamp.on) - lamp.now) * (1 - Math.exp(-passed / 90));
      light();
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
    // A page starts again from its top when the view comes to its screen.
    const nearest = Math.round(now.progress);
    if (nearest !== visiting && nearest > 0) clocks[nearest - 1] = 0;
    visiting = nearest;
    textures.forEach((texture, index) => {
      clocks[index] += passed / 1000;
      const room = 1 - texture.repeat.y;
      if (room > 0) texture.offset.y = room * (1 - pageAt(clocks[index]));
    });
    draw();
    frame = requestAnimationFrame(tick);
  };

  const resize = () => {
    stage = measure();
    renderer.setSize(stage.width, stage.height, false);
    poses = [opening(stage), ...screens.slice(0, pictures.length).map((screen) => facing(screen, stage))];
    draw();
  };

  // The shadows are only drawn again when something moves.
  sun.shadow.autoUpdate = false;
  sun.shadow.needsUpdate = true;
  look(camera, opening(stage), stage);
  await renderer.compileAsync(scene, camera);
  resize();
  if (!still) frame = requestAnimationFrame(tick);

  const ray = new Raycaster();
  return {
    goTo: (progress, straightAway) => {
      goal.progress = progress;
      if (straightAway) now.progress = progress;
      if (still) draw();
    },
    lean: (x, y) => {
      goal.x = x;
      goal.y = y;
    },
    thingAt: (x, y) => {
      ray.setFromCamera(new Vector2((x / stage.width) * 2 - 1, 1 - (y / stage.height) * 2), camera);
      const hit = ray.intersectObjects(scene.children, true).find(({ object }) => !(object instanceof Mesh && object.material instanceof MeshBasicMaterial && object.material.alphaMap));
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
      if (MOVES[thing] && !moving.has(thing)) moving.set(thing, 0);
    },
    lampIsOn: () => lamp.on,
    switchLamp: () => {
      lamp.on = !lamp.on;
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
      cancelAnimationFrame(frame);
      dispose();
    },
  };
};
