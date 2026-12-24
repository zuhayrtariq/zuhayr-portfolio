import { loadPicture } from "../src/components/desk/scene";
import { createLights } from "../src/lib/desk/lights";
import { createPaints, show } from "../src/lib/desk/parts";
import { CHAIR_TURN, createFloorShadows, createRoom } from "../src/lib/desk/room";
import { createDesk, createShadows, createStudio } from "../src/lib/desk/studio";
import { between, createWall, facing, look, opening, unitOf, type Pose, type Stage } from "../src/lib/desk/view";
import { Color, PerspectiveCamera, TextureLoader } from "three";

const smooth = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);
const clamp = (x: number) => Math.min(1, Math.max(0, x));

/** Seconds spent at the desk at the start, at each screen, moving between two of them, and at the desk at the end. */
const TIMES = { open: 2.8, rest: 1.9, move: 1.35, close: 5 };
/** The lights go off this long after the view is back at the desk, and take this long about it. */
const DARK = { after: 1.5, takes: 0.7 };
const GROUND = { day: new Color("#f7b027"), night: new Color("#270812") };
const WORDS = { day: new Color("#3d0a1c"), night: new Color("#ffffff") };

const film = async (pictures: string[], names: { title: string; kind: string }[]) => {
  const canvas = document.querySelector("canvas")!;
  const studio = createStudio(canvas, { pixelRatio: 1 });
  const { renderer, scene, sun } = studio;
  const paints = createPaints();
  const desk = createDesk(paints);
  const room = createRoom(paints);
  const { screens, photo } = desk;
  const loader = new TextureLoader();
  const shades = [createShadows(await loader.loadAsync("/desk/shadows.webp")), createFloorShadows(await loader.loadAsync("/desk/floor.webp"))];
  scene.add(desk.group, room.group, ...shades);
  const { set: light } = createLights(studio, paints, { ...desk.things, ...room.things }, shades);
  const seat = room.things.chair.getObjectByName("seat")!;
  show(photo, await loadPicture("/images/zuhayr-paris.jpg", true));
  const textures = await Promise.all(pictures.map((src) => loadPicture(src)));
  textures.forEach((texture, index) => {
    texture.anisotropy = 16;
    show(screens[index], texture);
  });
  const stage: Stage = { width: innerWidth, height: innerHeight };
  renderer.setSize(stage.width, stage.height, false);
  sun.shadow.autoUpdate = false;
  sun.shadow.needsUpdate = true;
  const camera = new PerspectiveCamera();

  const home = opening(stage);
  const middle: Pose = { ...home, x: 0.5, y: 0.6, yaw: -14, pitch: 20, distance: 54 };
  const poses = [home, ...screens.map((screen) => facing(screen, stage)), middle];
  /** When the view arrives at each pose and when it leaves. */
  const stops: { from: number; to: number }[] = [];
  let at = 0;
  poses.forEach((_, index) => {
    const stay = index === 0 ? TIMES.open : index === poses.length - 1 ? TIMES.close : TIMES.rest;
    stops.push({ from: at, to: at + stay });
    at += stay + TIMES.move;
  });
  const length = at - TIMES.move;

  const [wall, sign, start, card, end] = ["#wall", "#sign", "#start", "#card", "#end"].map((id) => document.querySelector<HTMLElement>(id)!);
  // The name hangs where desk.module.css puts it on the home page.
  const unit = unitOf(stage);
  const hang = createWall(stage);
  sign.style.left = `${home.x * stage.width - 0.475 * unit}px`;
  sign.style.top = `${home.y * stage.height - 0.57 * unit}px`;
  sign.style.width = `${0.785 * unit}px`;

  const draw = (seconds: number) => {
    let index = stops.findLastIndex(({ from }) => seconds >= from);
    const { to } = stops[index];
    const moved = clamp((seconds - to) / TIMES.move);
    if (index === poses.length - 1) index -= 1;
    const t = seconds >= stops[poses.length - 1].from ? 1 : smooth(moved);
    const pose = between(poses[index], poses[index + 1], t);
    // The view never stands quite still.
    look(camera, pose, stage, { x: Math.sin(seconds * 0.55) * 1.1, y: Math.cos(seconds * 0.4) * 0.5 });
    textures.forEach((texture, screen) => {
      const room = 1 - texture.repeat.y;
      const since = seconds - stops[screen + 1].from - 0.45;
      texture.offset.y = room * (1 - smooth(clamp(since / 5)) * 0.9);
    });
    // The chair turns once as the view comes back to the desk, and then the lights go off.
    const back = seconds - stops[poses.length - 1].from;
    seat.rotation.y = CHAIR_TURN + (1 - (1 - clamp((back + 0.9) / 3.2)) ** 3) * Math.PI * 2;
    const night = smooth(clamp((back - DARK.after) / DARK.takes));
    light({ lamp: night, standard: night, night });
    document.body.style.background = GROUND.day.clone().lerp(GROUND.night, night).getStyle();
    end.style.color = WORDS.day.clone().lerp(WORDS.night, night).getStyle();
    sun.shadow.needsUpdate = back > -1 && back < 3;
    renderer.render(scene, camera);
    wall.style.transform = hang(camera);

    /** How much of the words of one stop shows, from 0 to 1. The first are there from the start and the last stay. */
    const shown = (stop: number) =>
      Math.min(
        stop === 0 ? 1 : clamp((seconds - stops[stop].from + 0.25) / 0.35),
        stop === poses.length - 1 ? 1 : clamp((stops[stop].to + 0.1 - seconds) / 0.25)
      );
    // The name is on the wall behind the desk, so it goes as the view comes closer.
    sign.style.opacity = String(shown(0));
    start.style.opacity = String(shown(0));
    end.style.opacity = String(shown(poses.length - 1));
    const screen = names.findIndex((_, i) => shown(i + 1) > 0);
    card.style.opacity = screen < 0 ? "0" : String(shown(screen + 1));
    if (screen < 0) return;
    card.querySelector("h2")!.textContent = names[screen].title;
    card.querySelector("p")!.textContent = names[screen].kind;
  };
  Object.assign(window, { draw });
  draw(0);
  return length;
};

Object.assign(window, { film });
