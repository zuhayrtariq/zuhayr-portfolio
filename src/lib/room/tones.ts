import { Color } from "three";
import { mix, smooth } from "./numbers";

const luma = ({ r, g, b }: Color) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const CHANNELS = ["r", "g", "b"] as const;

/** The tones of a picture, as GLSL. `printed` below does the same to a single colour, and the two must agree. */
export const tones = /* glsl */ `
  /** Bright colours keep their hue until they are close to white. */
  vec3 film(vec3 c) {
    c = max(c, 0.0);
    float peak = max(c.r, max(c.g, c.b));
    const float start = 0.62;
    if (peak > start) {
      float d = 1.0 - start;
      float next = 1.0 - d * d / (peak + d - start);
      c *= next / peak;
      float g = 1.0 - 1.0 / (0.16 * (peak - next) + 1.0);
      c = mix(c, vec3(next), g);
    }
    return c;
  }
  /** A little more contrast in the middle, warmer lights and cooler darks. */
  vec3 tones(vec3 c) {
    c = film(c);
    float l = luma(c);
    c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);
    c = mix(vec3(luma(c)), c, 1.07);
    return c + vec3(0.012, 0.004, -0.010) * smoothstep(0.35, 0.9, l) + vec3(0.002, 0.0, 0.010) * (1.0 - smoothstep(0.0, 0.35, l));
  }
`;

const printed = (from: Color, out: Color) => {
  out.copy(from);
  const peak = Math.max(out.r, out.g, out.b);
  if (peak > 0.62) {
    const next = 1 - 0.38 ** 2 / (peak + 0.38 - 0.62);
    const white = 1 - 1 / (0.16 * (peak - next) + 1);
    for (const c of CHANNELS) out[c] = mix((out[c] * next) / peak, next, white);
  }
  const l = luma(out);
  for (const c of CHANNELS) out[c] = mix(out[c], out[c] ** 2 * (3 - 2 * out[c]), 0.22);
  const grey = luma(out);
  const [light, dark] = [smooth(0.35, 0.9, l), 1 - smooth(0, 0.35, l)];
  out.r = mix(grey, out.r, 1.07) + 0.012 * light + 0.002 * dark;
  out.g = mix(grey, out.g, 1.07) + 0.004 * light;
  out.b = mix(grey, out.b, 1.07) - 0.01 * light + 0.01 * dark;
  return out;
};

const test = new Color();

/** The light that is printed as this colour, so that what lies behind the room has the colour of the page around it. */
export const lightFor = (colour: Color, out: Color) => {
  out.copy(colour);
  for (let i = 0; i < 10; i++) {
    printed(out, test);
    for (const c of CHANNELS) out[c] = Math.max(0, out[c] + colour[c] - test[c]);
  }
  return out;
};
