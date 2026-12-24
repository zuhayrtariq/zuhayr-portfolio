// The browser's part of trailer.mjs: it lets a scene of the tour run, and gives one picture after the other.
import { STOP_IDS, tourFor } from "@/constants/tour";
import { TRAILER, type Clip } from "@/constants/trailer";
import { WHOLE } from "@/lib/room/acts";
import { Director } from "@/lib/room/director";
import type { CatAbout } from "@/lib/room/fur";
import { LIGHTS } from "@/lib/room/hours";
import { loadFiles } from "@/lib/room/interior";
import { Pack } from "@/lib/room/pack";
import { loadFonts, siteFonts } from "@/lib/room/pen";
import type { PeopleAbout } from "@/lib/room/people";
import { TIERS } from "@/lib/room/stage";
import type { RoomPack } from "@/lib/room/types";
import { World } from "@/lib/room/world";
import { WebGLRenderer } from "three";

declare global {
  interface Window {
    clips: typeof TRAILER;
    /** Lets the scene of a clip run up to where the clip starts, without drawing it. */
    begin: (clip: Clip, wide: number, high: number) => Promise<void>;
    /** Lets it run on for a part of a second, and gives the picture as a JPEG in base64. */
    frame: (seconds: number) => Promise<string>;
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
  const world = new World(renderer, { files, guest, host, cat }, TIERS.high, fonts, { ...WHOLE, fov: 33.5, hand: 0 });
  world.hostDoes("work");
  // Grain and darker corners make a film two or three times as large.
  world.stage.film.clean = true;
  return new Director(world, tourFor("direct"));
};
const opened = open();

const step = async (seconds: number) => {
  (await opened).step(seconds);
  // What a scene does next, it does as soon as nothing else is running.
  await new Promise((done) => setTimeout(done));
};

window.clips = TRAILER;

window.begin = async ({ id, beat, from, aside }, wide, high) => {
  const director = await opened;
  const { stage, rig } = director.world;
  // How far away the camera stands depends on the size, and a new size would put the middle of the picture back.
  stage.size(wide, high, 1);
  rig.frame.x.set(aside);
  director.show(STOP_IDS.indexOf(id), beat);
  for (let time = 0; time < from; time += 1 / 30) await step(1 / 30);
};

window.frame = async (seconds) => {
  await step(seconds);
  (await opened).world.stage.draw();
  return canvas.toDataURL("image/jpeg", 0.95).split(",")[1];
};
