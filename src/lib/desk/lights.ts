import { Color, MathUtils, PointLight, SpotLight, type Mesh, type MeshBasicMaterial, type Object3D, type SphereGeometry } from "three";
import { DESK_COLOURS } from "./colours";
import type { Paints } from "./parts";
import { createPool, FLOOR } from "./room";
import type { createStudio } from "./studio";

const BULB = { off: new Color("#ffffff"), on: new Color("#fff0b8") };
/** The sun, and what the room gives back, by day, by day with the lamp on the desk lit, and with the lights off. */
const LIGHT = {
  sun: [1.7, 0.78, 0.1],
  room: [0.5, 0.34, 0.055],
  sky: [0.3, 0.3, 0.05],
};

/** How far each lamp is on, and how far the lights in the room are off, from 0 to 1. */
export interface Lit {
  lamp: number;
  standard: number;
  night: number;
}

/** What gives light in Zuhayr's room. `set` changes all of it at once. */
export const createLights = (
  { scene, sun, sky }: Pick<ReturnType<typeof createStudio>, "scene" | "sun" | "sky">,
  paints: Paints,
  things: { lamp: Object3D; standard: Object3D },
  /** The shadows drawn ahead of time, which nearly go when the sun does. */
  shades: Mesh[]
) => {
  const bulb = (things.lamp.getObjectByName("bulb") as Mesh<SphereGeometry, MeshBasicMaterial>).material;
  const glow = new SpotLight("#ffcf7d", 0, 0, 0.82, 0.75, 1.1);
  glow.target.position.set(-0.7, -5, 1.6);
  things.lamp.getObjectByName("head")!.add(glow, glow.target);
  const warmth = new PointLight("#ffb765", 0, 0, 1.15);
  things.standard.getObjectByName("head")!.add(warmth);
  const pool = createPool(13);
  pool.position.set(things.standard.position.x, FLOOR + 0.05, things.standard.position.z);
  /** What the screens give off, which only shows in the dark. */
  const gleam = new PointLight("#cfd6ff", 0, 16, 1.2);
  gleam.position.set(0, 3.2, 2.6);
  scene.add(pool, gleam);
  paints.shade.emissive.set(DESK_COLOURS.lit);

  const set = ({ lamp, standard, night }: Lit) => {
    const level = ([day, evening, dark]: number[]) => MathUtils.lerp(MathUtils.lerp(day, evening, lamp), dark, night);
    glow.intensity = lamp * MathUtils.lerp(64, 90, night);
    warmth.intensity = standard * MathUtils.lerp(16, 62, night);
    gleam.intensity = night * 9;
    pool.material.opacity = standard * MathUtils.lerp(0, 0.5, night);
    sun.intensity = level(LIGHT.sun);
    scene.environmentIntensity = level(LIGHT.room);
    sky.intensity = level(LIGHT.sky);
    bulb.color.lerpColors(BULB.off, BULB.on, lamp);
    paints.shade.emissiveIntensity = standard * MathUtils.lerp(0.42, 0.72, night);
    for (const { material } of shades) (material as MeshBasicMaterial).opacity = MathUtils.lerp(1, 0.55, night);
  };
  /** The lamps that light the floor in front of the desk. */
  return { set, lamps: [warmth, gleam] };
};
