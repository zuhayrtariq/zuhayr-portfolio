import { AdditiveBlending, BufferAttribute, Color, DoubleSide, FrontSide, ShaderMaterial, Vector3, type BufferGeometry, type IUniform, type Texture } from "three";
import { common, nearby, shine, sunlight } from "./glsl";
import type { RoomAbout } from "./types";

/** How a material glows, in the order of scripts/room/finish.py. */
const GLOW = { bulb: 1, shade: 2, deskBulb: 3, letters: 4, halo: 5, led: 6, cut: 7, leaf: 8, inside: 9, glass: 10, tea: 11 } as const;

const vertex = /* glsl */ `
  attribute vec3 tint;
  attribute vec4 stuff;
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec3 vTint;
  varying vec4 vStuff;
  uniform float uTime;
  uniform float uFlip;
  #ifdef PATTERN
    varying vec2 vUv;
  #endif
  #if defined(LIT_BY_MAP)
    attribute vec2 light;
    varying vec2 vLightAt;
    uniform vec2 uMapSize;
  #elif defined(LIT_AT_POINTS)
    attribute vec2 texel;
    varying vec3 vLight;
    uniform highp sampler2D uLight;
  #else
    attribute float shade;
    varying float vShade;
  #endif
  #ifdef FLOOR
    attribute float ground;
    varying float vGround;
  #endif

  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    #if defined(LIT_BY_MAP)
      vLightAt = vec2(light.x, light.y * 1024.0 / uMapSize.y);
    #elif defined(LIT_AT_POINTS)
      vLight = texelFetch(uLight, ivec2(texel + 0.5), 0).rgb;
      if (stuff.w > 7.5 && stuff.w < 8.5) {
        // Leaves move in the air from the window.
        float loose = smoothstep(0.25, 1.5, position.y);
        world.x += sin(uTime * 0.9 + position.z * 3.1 + position.y * 2.0) * 0.011 * loose;
        world.z += sin(uTime * 0.7 + position.x * 4.3 + position.y * 1.4) * 0.009 * loose;
        world.y += sin(uTime * 1.1 + position.x * 5.0 + position.z * 4.0) * 0.005 * loose;
      }
    #else
      vShade = shade;
    #endif
    #ifdef PATTERN
      vUv = uv;
    #endif
    #ifdef FLOOR
      vGround = ground;
    #endif
    vPlace = world.xyz * vec3(1.0, uFlip, 1.0);
    vNormal = mat3(modelMatrix) * normal * vec3(1.0, uFlip, 1.0);
    vTint = tint;
    vStuff = stuff;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragment = /* glsl */ `
  precision highp sampler2DArray;
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec3 vTint;
  varying vec4 vStuff;
  uniform vec4 uGlow;
  uniform vec3 uCut;
  #ifdef BEHIND
    uniform vec4 uDoorway;
  #endif
  uniform float uTime;
  #ifdef PATTERN
    varying vec2 vUv;
    uniform sampler2DArray uSheets;
  #endif
  #ifdef PRINT
    uniform sampler2D uPrints;
  #endif
  #if defined(LIT_BY_MAP)
    varying vec2 vLightAt;
    uniform highp sampler2D uLight;
  #elif defined(LIT_AT_POINTS)
    varying vec3 vLight;
  #else
    varying float vShade;
    uniform vec3 uCube[6];
  #endif
  ${common}
  ${sunlight}
  ${shine}
  ${nearby}
  #ifdef FLOOR
    varying float vGround;
    uniform sampler2D uChips;
    uniform sampler2D uRug;
    uniform vec3 uRound;
    #ifdef MIRROR
      uniform sampler2D uMirror;
      uniform vec2 uView;
    #endif

    /** A braided round rug: rings of cord, a few of them dyed. */
    vec3 braid(vec2 at, out float bump) {
      float r = length(at);
      float turn = atan(at.y, at.x);
      float ring = r / 0.034;
      float n = floor(ring);
      float across = fract(ring) - 0.5;
      float cord = turn * (n + 0.5) * 2.1;
      float twist = abs(fract(cord + sign(mod(n, 2.0) - 0.5) * across * 0.9) - 0.5);
      bump = (1.0 - across * across * 3.2) * (0.72 + 0.5 * smoothstep(0.02, 0.3, twist));
      vec3 c = vec3(0.80, 0.60, 0.33);
      if (n == 23.0 || n == 24.0 || n == 9.0) c = vec3(0.196, 0.018, 0.035);
      if (n == 20.0 || n == 6.0) c = vec3(0.005, 0.116, 0.065);
      if (n == 14.0 || n == 15.0) c = vec3(0.89, 0.37, 0.48);
      return c * (0.93 + 0.12 * hash(vec2(n, floor(cord))));
    }
  #endif

  void main() {
    #ifdef BEHIND
      // The landing is only seen through the door.
      vec3 eye = EYE;
      if (eye.z > uDoorway.w) {
        vec3 at = mix(eye, vPlace, (eye.z - uDoorway.w) / max(eye.z - vPlace.z, 1e-4));
        if (abs(at.x - uDoorway.x) > uDoorway.y || at.y > uDoorway.z) discard;
      }
    #endif
    vec3 n = normalize(vNormal);
    if (!gl_FrontFacing) n = -n;
    vec3 v = normalize(EYE - vPlace);
    float rough = vStuff.x;
    float metal = vStuff.y;
    float glow = vStuff.w;
    vec3 base = vTint;
    float bump = 1.0;

    #if defined(PRINT)
      base = texture2D(uPrints, vUv).rgb;
      rough = 0.35;
    #elif defined(FLOOR)
      if (vGround < 0.5) {
        base = texture2D(uChips, vPlace.xz / 1.7).rgb;
        // Slabs with a thin line of brass between them.
        vec2 slab = abs(fract(vPlace.xz / vec2(1.2, 1.25) + vec2(0.5, 0.0)) - 0.5) * vec2(1.2, 1.25);
        float line = min(0.6 - slab.x, 0.625 - slab.y);
        float w = fwidth(line);
        float brass = 1.0 - smoothstep(0.0022 - w, 0.0022 + w, line);
        base = mix(base, vec3(0.62, 0.4, 0.13), brass * 0.85);
        rough = 0.24;
      } else if (vGround < 1.5) {
        base = texture2D(uRug, vUv).rgb;
        bump = 0.9 + 0.2 * texture(uSheets, vec3(vUv * vec2(15.0, 9.6), 3.0)).r;
        rough = 0.95;
      } else if (vGround < 2.5) {
        base = braid(vPlace.xz - uRound.xy, bump);
        rough = 0.95;
      }
    #elif defined(PATTERN)
      vec3 sheet = texture(uSheets, vec3(vUv, vStuff.z)).rgb * 2.0;
      base *= sheet * sheet;
    #endif

    #if defined(LIT_BY_MAP)
      vec3 light = texture2D(uLight, vLightAt).rgb;
    #elif defined(LIT_AT_POINTS)
      vec3 light = vLight;
    #else
      vec3 s = n * n;
      vec3 light = s.x * (n.x > 0.0 ? uCube[0] : uCube[1]) + s.y * (n.y > 0.0 ? uCube[2] : uCube[3]) + s.z * (n.z > 0.0 ? uCube[4] : uCube[5]);
      light *= vShade;
    #endif

    #ifdef PEOPLE_NEAR
      light *= nearPeople(vPlace, n);
    #endif
    vec3 sun = sunOn(vPlace, n, 0.0);
    vec3 color = base * (1.0 - metal) * (light * bump + sun * mix(1.0, bump, 0.6));
    vec3 gloss = shineOn(vPlace, n, v, base, rough, metal, light);

    #if defined(FLOOR) && defined(MIRROR)
      if (vGround < 0.5 && uView.x > 0.0) {
        vec2 at = gl_FragCoord.xy / uView;
        // What stands far from the floor is seen less sharply in it.
        vec3 seen = textureLod(uMirror, vec2(at.x, at.y), 2.2).rgb * 0.5 + textureLod(uMirror, at, 3.6).rgb * 0.5;
        float f = 0.045 + 0.6 * pow(1.0 - max(dot(n, v), 0.0), 4.0);
        gloss = seen * f;
      }
    #endif
    if (rough < 0.9) color += gloss * (rough < 0.5 ? 1.0 : 0.6);

    if (glow > 0.5) {
      if (glow < 1.5) color = mix(vec3(0.9, 0.85, 0.75) * (light + 0.05), vec3(1.0, 0.72, 0.42) * 9.0, uGlow.x);
      else if (glow < 2.5) color += base * vec3(1.0, 0.66, 0.44) * uGlow.y * (0.75 + 1.1 * smoothstep(1.62, 1.38, vPlace.y)) * (0.75 + 0.25 * abs(dot(n, v)));
      else if (glow < 3.5) color = mix(base * light, vec3(1.0, 0.78, 0.5) * 9.0, uGlow.z);
      else if (glow < 4.5) color += vec3(1.0, 0.055, 0.05) * uGlow.w * 0.5;
      else if (glow < 5.5) color += vec3(1.0, 0.11, 0.07) * uGlow.w * 3.4;
      else if (glow < 6.5) color = vec3(0.1, 0.9, 0.35) * (0.8 + 0.4 * sin(uTime * 2.0));
      else if (glow < 7.5) color = uCut;
      else if (glow < 8.5) {
        // Leaves let some of the sun through.
        vec3 back = sunOn(vPlace, -n, 0.0);
        color += base * vec3(0.9, 1.25, 0.35) * back * 0.55;
      }
      else if (glow > 8.6 && glow < 9.5) color += base * vec3(1.0, 0.6, 0.38) * uGlow.x * 2.4;
    }
    gl_FragColor = vec4(color, 1.0);
  }
`;

export type SurfaceKind = "plain" | "floor" | "print";

export interface SurfaceOptions {
  /** Where its light comes from: the light map, its points, or the cube at its place. */
  lit: "map" | "points" | "cube";
  kind?: SurfaceKind;
  pattern?: boolean;
  /** Whether it darkens where people are close. */
  people?: boolean;
  mirror?: boolean;
  /** Whether it lies behind the door. */
  behind?: boolean;
  taps: number;
}

/** The material of everything that is not a person. */
export const surfaceMaterial = (uniforms: Record<string, IUniform>, { lit, kind = "plain", pattern, people, mirror, behind, taps }: SurfaceOptions) =>
  new ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms,
    // Leaves are seen from both sides.
    side: lit === "points" ? DoubleSide : FrontSide,
    defines: {
      TAPS: taps,
      ...(lit === "map" ? { LIT_BY_MAP: 1 } : lit === "points" ? { LIT_AT_POINTS: 1 } : {}),
      ...(kind === "floor" ? { FLOOR: 1 } : kind === "print" ? { PRINT: 1 } : {}),
      ...(pattern || kind !== "plain" ? { PATTERN: 1 } : {}),
      ...(people ? { PEOPLE_NEAR: 1 } : {}),
      ...(mirror ? { MIRROR: 1 } : {}),
      ...(behind ? { BEHIND: 1 } : {}),
    },
  });

/** Gives every point its colour and what it is made of, from the palette. */
export const paint = (geometry: BufferGeometry, tone: ArrayLike<number>, palette: RoomAbout["palette"], glowOf: (name: string) => number = () => 0) => {
  const colours = palette.map(({ color }) => new Color(color));
  const count = tone.length;
  const tint = new Float32Array(count * 3);
  const stuff = new Float32Array(count * 4);
  const uv = geometry.getAttribute("uv") as BufferAttribute | undefined;
  for (let i = 0; i < count; i++) {
    const entry = palette[tone[i]];
    colours[tone[i]].toArray(tint, i * 3);
    stuff.set([entry.rough, entry.metal, entry.sheet, entry.glow || glowOf(entry.name)], i * 4);
    if (uv && entry.scale !== 1) uv.setXY(i, uv.getX(i) * entry.scale, uv.getY(i) * entry.scale);
  }
  geometry.setAttribute("tint", new BufferAttribute(tint, 3));
  geometry.setAttribute("stuff", new BufferAttribute(stuff, 4));
};

/** Glass that only shines. */
export const glassMaterial = (uniforms: Record<string, IUniform>) =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms,
    defines: { TAPS: 1 },
    vertexShader: /* glsl */ `
      varying vec3 vPlace;
      varying vec3 vNormal;
      uniform float uFlip;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vPlace = world.xyz * vec3(1.0, uFlip, 1.0);
        vNormal = mat3(modelMatrix) * normal * vec3(1.0, uFlip, 1.0);
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vPlace;
      varying vec3 vNormal;
      ${common}
      ${sunlight}
      ${shine}
      void main() {
        vec3 n = normalize(vNormal);
        vec3 v = normalize(EYE - vPlace);
        if (dot(n, v) < 0.0) n = -n;
        gl_FragColor = vec4(shineOn(vPlace, n, v, vec3(0.04), 0.08, 0.0, roomTowards(n)) * 1.4 + roomTowards(n) * 0.03, 1.0);
      }
    `,
  });

export const cubeUniform = () => ({ value: Array.from({ length: 6 }, () => new Vector3()) });
export type { Texture };
export { GLOW };
