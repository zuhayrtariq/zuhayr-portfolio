import type { Look } from "@/constants/looks";
import { ROOM_COLOURS } from "@/lib/desk/colours";
import { createPaints, show } from "@/lib/desk/parts";
import { createDesk, createShadows, createStudio } from "@/lib/desk/studio";
import { facing, look, unitOf, type Pose, type Stage } from "@/lib/desk/view";
import { CanvasTexture, Color, PerspectiveCamera, SRGBColorSpace, TextureLoader, Vector3, type Texture } from "three";
import { VIEWS, type View } from "./views";

export interface ShotScene {
  setPicture: (source: ImageBitmap | string) => Promise<void>;
  setView: (view: View) => void;
  setLook: (look: Look) => void;
  /** Draws the view again at the size of a picture to keep, on a plain ground. */
  save: (ground: string) => Promise<Blob>;
  resize: () => void;
  dispose: () => void;
}

const SAVED = { width: 2400, height: 1500 };

/** The desk, with one picture on its screens. It is only drawn when something changes. */
export const createShotScene = async (canvas: HTMLCanvasElement): Promise<ShotScene> => {
  const { renderer, scene, sun, dress, dispose } = createStudio(canvas, { preserve: true });
  const paints = createPaints();
  const { group, screens, frame } = createDesk(paints);
  const camera = new PerspectiveCamera();
  // The picture is the visitor's to use, so Zuhayr's own photo stays out of it.
  frame.visible = false;
  scene.add(group, createShadows(await new TextureLoader().loadAsync("/desk/shadows.webp")));
  sun.shadow.autoUpdate = false;
  sun.shadow.needsUpdate = true;

  let view: View = "monitor";
  let texture: Texture | undefined;

  const poseFor = (stage: Stage): Pose => {
    const { screen } = VIEWS.find(({ value }) => value === view)!;
    if (screen < 0) {
      // The whole desk, with the same room around it however the picture is shaped.
      const distance = (53 * unitOf(stage)) / Math.min(stage.height, stage.width * 0.62);
      return { target: new Vector3(0, 1.2, 0), yaw: -24, pitch: 19, distance, x: 0.5, y: 0.45 };
    }
    const pose = facing(screens[screen], stage);
    return { ...pose, x: 0.5, y: screen === 1 ? 0.45 : 0.42, yaw: pose.yaw + 24, distance: pose.distance * 0.86 };
  };

  const draw = (stage: Stage = { width: canvas.clientWidth, height: canvas.clientHeight }) => {
    if (!stage.width) return;
    look(camera, poseFor(stage), stage);
    renderer.render(scene, camera);
  };

  const resize = () => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    draw();
  };

  return {
    setPicture: async (source) => {
      const next =
        typeof source === "string"
          ? await new TextureLoader().loadAsync(source)
          : // Drawn to a canvas first, so that a very large picture is brought down to a size every graphics card takes.
            (() => {
              const scale = Math.min(1, 2560 / source.width, 8192 / source.height);
              const sheet = document.createElement("canvas");
              sheet.width = Math.round(source.width * scale);
              sheet.height = Math.round(source.height * scale);
              sheet.getContext("2d")!.drawImage(source, 0, 0, sheet.width, sheet.height);
              return new CanvasTexture(sheet);
            })();
      next.colorSpace = SRGBColorSpace;
      next.anisotropy = renderer.capabilities.getMaxAnisotropy();
      texture?.dispose();
      texture = next;
      // Each screen has its own shape, so each needs its own crop of the picture.
      for (const screen of screens) show(screen, next.clone());
      draw();
    },
    setView: (next) => {
      view = next;
      draw();
    },
    setLook: (next) => {
      dress(paints, ROOM_COLOURS[next]);
      draw();
    },
    save: async (ground) => {
      const ratio = renderer.getPixelRatio();
      renderer.setPixelRatio(1);
      renderer.setSize(SAVED.width, SAVED.height, false);
      scene.background = new Color(ground);
      draw(SAVED);
      const blob = await new Promise<Blob>((done, fail) => canvas.toBlob((result) => (result ? done(result) : fail(new Error("No picture"))), "image/png"));
      scene.background = null;
      renderer.setPixelRatio(ratio);
      resize();
      return blob;
    },
    resize,
    dispose,
  };
};
