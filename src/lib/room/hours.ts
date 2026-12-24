import { Color, Vector3 } from "three";
import { FIRST_LOOK, type Look } from "@/constants/looks";
import { clamp, mix } from "./numbers";

/** The lights that scripts/room/bake.py works out, each on its own. */
export const LIGHTS = ["dome", "window", "noon", "dusk", "pendant", "stand", "desk", "screens", "sign", "hall"] as const;
export type LightName = (typeof LIGHTS)[number];

/** The lights that can be switched on and off. */
export const LAMPS = ["pendant", "stand", "desk", "screens", "sign", "hall"] as const;
export type LampName = (typeof LAMPS)[number];

/** What the sky does at one moment of the day. */
interface Moment {
  /** 0 is the afternoon, 1 is the night. */
  at: number;
  /** Strength and colour of the light from above, from the window, and of the sun. */
  dome: [number, string];
  window: [number, string];
  sun: [number, string];
  /** How low the sun stands: 0 as in the first bake of the sun, 1 as in the second. */
  low: number;
  /** The sky outside the window, from the top down to the horizon, and the colour of the hills. */
  sky: [string, string, string];
  hills: [string, string];
  /** How many of the lights of the city are on. */
  city: number;
  stars: number;
  /** The colour behind the room, in the casual and in the professional look. */
  ground: Record<Look, string>;
  exposure: number;
}

const MOMENTS: Moment[] = [
  {
    at: 0,
    dome: [1.12, "#fff1e0"],
    window: [3.4, "#e6efff"],
    sun: [9.5, "#ffe0b4"],
    low: 0,
    sky: ["#5fa6dc", "#a9d3ec", "#f6e9cf"],
    hills: ["#7f9fae", "#3f6e58"],
    city: 0,
    stars: 0,
    ground: { casual: "#f4a0b7", professional: "#e3e7e4" },
    exposure: 1.0,
  },
  {
    at: 0.36,
    dome: [0.6, "#ffd2ac"],
    window: [2.3, "#ffc58f"],
    sun: [10.5, "#ff9c52"],
    low: 0.96,
    sky: ["#6d7fb8", "#f0a277", "#ffd27a"],
    hills: ["#a86f78", "#5a4a52"],
    city: 0.1,
    stars: 0,
    ground: { casual: "#ef8f7c", professional: "#ecd3bf" },
    exposure: 1.05,
  },
  {
    at: 0.52,
    dome: [0.26, "#eaa9b6"],
    window: [1.35, "#cc92b6"],
    sun: [0, "#ff8a50"],
    low: 1,
    sky: ["#3d4a8c", "#b06a92", "#f39a6b"],
    hills: ["#6c5079", "#3a3150"],
    city: 0.55,
    stars: 0.15,
    ground: { casual: "#a8506b", professional: "#a07a80" },
    exposure: 1.15,
  },
  {
    at: 0.7,
    dome: [0.085, "#8f9df0"],
    window: [0.7, "#5f7ff0"],
    sun: [0, "#ff8a50"],
    low: 1,
    sky: ["#1c2a62", "#3c4d94", "#7d6aa3"],
    hills: ["#2f3568", "#1b2146"],
    city: 1,
    stars: 0.7,
    ground: { casual: "#4a1a3c", professional: "#451c2e" },
    exposure: 1.2,
  },
  {
    at: 1,
    dome: [0.03, "#7d8cf5"],
    window: [0.24, "#4d68dd"],
    sun: [0, "#ff8a50"],
    low: 1,
    sky: ["#0a1030", "#141d4a", "#2c2f63"],
    hills: ["#121a3d", "#0b1029"],
    city: 1,
    stars: 1,
    ground: { casual: "#270812", professional: "#260a14" },
    exposure: 1.2,
  },
];

/** How strong each lamp is when it is on, and in what colour. */
const LAMP_LIGHT: Record<LampName, [number, string]> = {
  pendant: [1.7, "#ffcb8c"],
  stand: [1.3, "#ffc08a"],
  desk: [3.2, "#ffd3a0"],
  screens: [1.5, "#dfe6ff"],
  sign: [0.85, "#ff4a38"],
  hall: [1.2, "#ffdcae"],
};

const SUNS = { noon: new Vector3(1, -0.62, -0.28), dusk: new Vector3(1, -0.27, -0.33) };

export const lampColour = Object.fromEntries(LAMPS.map((name) => [name, new Color(LAMP_LIGHT[name][1]).multiplyScalar(LAMP_LIGHT[name][0])])) as Record<LampName, Color>;

export interface Sky {
  /** How strong each baked light is now. */
  weights: Record<LightName, Color>;
  /** The way that sunlight travels, and its strength. */
  way: Vector3;
  sun: Color;
  window: Color;
  sky: [Color, Color, Color];
  hills: [Color, Color];
  city: number;
  stars: number;
  ground: Color;
  exposure: number;
}

const tone = ([strength, color]: [number, string]) => new Color(color).multiplyScalar(strength);
const between = (a: Color, b: Color, t: number) => a.clone().lerp(b, t);

/** The light at one hour, with each lamp as bright as `lamps` says. */
export const skyAt = (hour: number, lamps: Record<LampName, number>, look: Look = FIRST_LOOK): Sky => {
  const h = clamp(hour);
  let i = 1;
  while (i < MOMENTS.length - 1 && MOMENTS[i].at < h) i++;
  const [a, b] = [MOMENTS[i - 1], MOMENTS[i]];
  const t = clamp((h - a.at) / (b.at - a.at));
  const low = mix(a.low, b.low, t);
  const sun = between(tone(a.sun), tone(b.sun), t);
  const window = between(tone(a.window), tone(b.window), t);
  const weights = Object.fromEntries(LAMPS.map((name) => [name, lampColour[name].clone().multiplyScalar(lamps[name])])) as Record<LightName, Color>;
  weights.dome = between(tone(a.dome), tone(b.dome), t);
  weights.window = window.clone();
  weights.noon = sun.clone().multiplyScalar(1 - low);
  weights.dusk = sun.clone().multiplyScalar(low);
  return {
    weights,
    way: SUNS.noon.clone().lerp(SUNS.dusk, low).normalize(),
    sun,
    window,
    sky: [0, 1, 2].map((k) => between(new Color(a.sky[k]), new Color(b.sky[k]), t)) as Sky["sky"],
    hills: [0, 1].map((k) => between(new Color(a.hills[k]), new Color(b.hills[k]), t)) as Sky["hills"],
    city: mix(a.city, b.city, t),
    stars: mix(a.stars, b.stars, t),
    ground: between(new Color(a.ground[look]), new Color(b.ground[look]), t),
    exposure: mix(a.exposure, b.exposure, t),
  };
};
