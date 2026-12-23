import { createPaints, show } from "@/lib/desk/parts";
import { createDesk, createShadows, createStudio } from "@/lib/desk/studio";
import { between, facing, isNarrow, look, opening, type Pose, type Stage } from "@/lib/desk/view";
import {
  ImageBitmapLoader,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Raycaster,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector2,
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

export interface DeskScene {
  /** Sets which stop to look from. 0 is the whole desk, 1 the first screen. */
  goTo: (progress: number, now?: boolean) => void;
  lean: (x: number, y: number) => void;
  /** What is under a point of the window, if it does something: a screen, by its number, or the photo. */
  thingAt: (x: number, y: number) => number | "photo" | undefined;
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
  const { group, screens, photo } = createDesk(createPaints());
  scene.add(group);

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

  // Nothing on the desk moves, so the shadows are only drawn once.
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
      if (hit?.object === photo) return "photo";
      const index = hit ? screens.indexOf(hit.object as Mesh) : -1;
      return index < 0 ? undefined : index;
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
