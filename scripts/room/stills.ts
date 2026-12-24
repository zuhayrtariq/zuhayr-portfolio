// The browser's part of stills.mjs: it sets up the room, lets a scene run, and takes the picture.
import { STOP_IDS, tourFor, type StopId } from "@/constants/tour";
import { WHOLE } from "@/lib/room/acts";
import { Director } from "@/lib/room/director";
import type { CatAbout } from "@/lib/room/fur";
import { LIGHTS, type LampName } from "@/lib/room/hours";
import { loadFiles } from "@/lib/room/interior";
import { Pack } from "@/lib/room/pack";
import { loadFonts, siteFonts } from "@/lib/room/pen";
import type { PeopleAbout } from "@/lib/room/people";
import type { PerchName } from "@/lib/room/prowl";
import { TIERS } from "@/lib/room/stage";
import { lightFor } from "@/lib/room/tones";
import type { RoomPack } from "@/lib/room/types";
import { World } from "@/lib/room/world";
import { Vector3, WebGLRenderer } from "three";

type Place = [number, number, number];

declare global {
  interface Window {
    /** Shows the room as it stands before the tour, or a scene of the tour after it has run for some seconds. */
    scene: (stop?: StopId, beat?: number, seconds?: number) => Promise<void>;
    /** Puts the visitor somewhere, at a time of day. */
    stand: (light: Partial<Record<"hour" | LampName, number>>, guest: { x: number; z: number; looks: Place }) => Promise<void>;
    /** Lets Muezza sit somewhere off the floor and look at something. */
    seat: (cat: { x: number; z: number; ground: number; looks: Place; perch: PerchName }) => Promise<void>;
    /** Takes the picture from another place than the scene does. */
    look: (camera: { eye: Place; at: Place; fov: number; haze?: number }) => Promise<void>;
    /** Draws it, on another ground if there is one, and gives the picture as a PNG in base64. */
    picture: (wide: number, high: number, ratio: number, ground?: string) => Promise<string>;
  }
}

const canvas = document.querySelector("canvas")!;
const renderer = new WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
const fonts = siteFonts();

const open = async () => {
  const [files, guest, host, cat] = await Promise.all([
    loadFiles("/room", (href) => Pack.load(href) as Promise<RoomPack>, LIGHTS, () => {}),
    Pack.load<PeopleAbout>("/room/guest.bin"),
    Pack.load<PeopleAbout>("/room/host.bin"),
    Pack.load<CatAbout>("/room/muezza.bin"),
    loadFonts(fonts),
  ]);
  // The view is the one that experience.ts opens with on a wide window.
  const world = new World(renderer, { files, guest, host, cat }, TIERS.high, fonts, { ...WHOLE, fov: 33.5, hand: 0 });
  world.hostDoes("work");
  world.catDoes("sun");
  return new Director(world, tourFor("direct"));
};
const opened = open();

const run = async (seconds: number) => {
  const director = await opened;
  for (let time = 0; time < seconds; time += 1 / 30) {
    director.step(1 / 30);
    // What a scene does next, it does as soon as nothing else is running.
    await new Promise((done) => setTimeout(done));
  }
};

window.scene = async (stop, beat = 0, seconds = 0.5) => {
  if (stop) (await opened).show(STOP_IDS.indexOf(stop), beat);
  await run(seconds);
};

window.stand = async (light, { x, z, looks }) => {
  const director = await opened;
  const { world } = director;
  const goal = new Vector3(...looks);
  director.explore();
  // The visitor first comes in by the door.
  await run(7);
  world.guest.stand({ x, z, facing: Math.atan2(goal.x - x, goal.z - z) });
  world.guest.look(goal);
  await run(2.5);
  world.setMood(light);
  await run(0.1);
};

window.seat = async ({ x, z, ground, looks, perch }) => {
  const { world } = await opened;
  const goal = new Vector3(...looks);
  world.catDoes("scene");
  world.perch = perch;
  world.cat.put({ x, z, ground, facing: Math.atan2(goal.x - x, goal.z - z) }, "sit");
  world.cat.look(goal);
  // Only the world goes on, because the director would send her somewhere else.
  for (let time = 0; time < 1.2; time += 1 / 30) world.step(1 / 30);
};

window.look = async ({ eye, at, fov, haze }) => {
  const { rig } = (await opened).world;
  rig.give();
  rig.cut({ eye: new Vector3(...eye), at: new Vector3(...at), fov, haze, hand: 0 });
};

window.picture = async (wide, high, ratio, ground) => {
  const { world } = await opened;
  const { film, lighting } = world.stage;
  film.clean = Boolean(ground);
  if (ground) lightFor(lighting.sky.ground.set(ground), lighting.uniforms.uPage.value).multiplyScalar(1 / lighting.sky.exposure);
  world.stage.size(wide, high, ratio);
  world.rig.step(0, world.time);
  world.stage.draw();
  return canvas.toDataURL("image/png").split(",")[1];
};
