import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector3, type IUniform, type PerspectiveCamera } from "three";
import type { BoneNote } from "./bones";
import type { Cat } from "./cat";
import { around, common, keyLight, openSun, shine, SPOTS, sunlight } from "./glsl";
import { PAPER_SHADOWS, SHADOWS } from "./layers";
import type { Cube } from "./lighting";
import { clamp, random } from "./numbers";
import type { Pack } from "./pack";
import type { Triple } from "./types";

/** What scripts/room/coat.py says about her. */
export interface CatAbout {
  colours: Record<string, string>;
  bones: BoneNote[];
  /** The middle of her head, from which the place of her left eye is counted, and how large that is. */
  head: Triple;
  eye: [x: number, y: number, z: number, size: number];
  /** How far her mouth was open when she was modelled. */
  gape: number;
}

const BONES = 48;

/** Bones, and how a hair lies: from its root in the skin it rises, bends over and hangs. It never goes through what she lies on. */
const moved = /* glsl */ `
  uniform float uFlip;
  uniform vec4 uBones[${BONES * 3}];
  uniform float uGround;
  uniform vec3 uDrag;
  uniform float uSize;
  attribute vec4 bone;
  attribute vec4 weight;
  mat3x4 carried() {
    ivec4 b = ivec4(bone + 0.5) * 3;
    return mat3x4(uBones[b.x], uBones[b.x + 1], uBones[b.x + 2]) * weight.x
      + mat3x4(uBones[b.y], uBones[b.y + 1], uBones[b.y + 2]) * weight.y
      + mat3x4(uBones[b.z], uBones[b.z + 1], uBones[b.z + 2]) * weight.z
      + mat3x4(uBones[b.w], uBones[b.w + 1], uBones[b.w + 2]) * weight.w;
  }
  /** Out of her own space and into the room, the right way up even for the floor that mirrors her. */
  vec3 inRoom(vec3 p) { return (modelMatrix * vec4(p, 1.0)).xyz * vec3(1.0, uFlip, 1.0); }
  vec3 wayInRoom(vec3 d) { return mat3(modelMatrix) * d * vec3(1.0, uFlip, 1.0); }
  vec4 onScreen(vec3 p) { return projectionMatrix * viewMatrix * vec4(p * vec3(1.0, uFlip, 1.0), 1.0); }

  vec3 hair(vec3 root, vec3 n, vec3 lie, float t, float soft) {
    float long_ = length(lie);
    vec3 way = lie / max(long_, 1e-6);
    float own = long_ / uSize;
    vec3 first = normalize(way + n * 0.5);
    vec3 last = normalize(way - n * 0.16 + (vec3(0.0, -13.0 * own, 0.0) + uDrag * own * 22.0) * soft);
    vec3 p = root + long_ * (first * (t - 0.5 * t * t) + last * 0.5 * t * t) * 1.1;
    float under = uGround + (0.0014 + 0.0035 * t) * uSize - p.y;
    if (under > 0.0) {
      vec2 out_ = way.xz + n.xz * 0.6;
      p.y += under;
      p.xz += out_ / max(length(out_), 0.05) * under * 0.6;
    }
    return p;
  }
`;

/** How light falls on fur and on bare skin. */
const lit = /* glsl */ `
  varying vec3 vPlace;
  uniform float uFade;
  uniform float uPaper;
  uniform vec3 uGain;
  ${common}
  #ifdef OPEN
    ${openSun}
  #else
    ${sunlight}
    ${keyLight}
  #endif
  ${shine}
  ${around}

  /** A lamp from close by would burn her light fur out. */
  vec3 onFur(vec3 light) { return light * uGain * min(1.0, 1.6 / max(dot(light, vec3(0.3, 0.59, 0.11)), 1e-4)); }

  /** The light along a hair, which shines across its length. */
  float gloss(vec3 along_, vec3 v, vec3 l, float sharp) {
    float c = dot(along_, normalize(l + v));
    return pow(max(1.0 - c * c, 0.0), sharp);
  }

  /**
   * What a point of her coat looks like: \`n\` is the skin under it, \`along_\` the way of the hair, \`tip\` how far out along
   * the hair the point is, and \`open_\` how much of the light around her reaches it.
   */
  vec3 coat(vec3 p, vec3 n, vec3 v, vec3 along_, vec3 tint_, float open_, float tip) {
    // On a triangle seen from its edge, a colour can run past its corners and below zero.
    vec3 base = max(tint_, 0.0);
    vec3 light = mix(aroundHere(n), aroundHere(normalize(n + vec3(0.0, 0.45, 0.0))), 0.4);
    // Between the hairs the light takes on their colour.
    vec3 deep_ = vec3(open_) / (open_ + (1.0 - open_) * (1.0 - base * 0.82) + 1e-4);
    vec3 color = base * light * mix(vec3(open_), deep_, 0.8);
    float edge = 1.0 - max(dot(n, v), 0.0);
    if (uSun.r > 0.001) {
      float window_ = throughWindow(p, 1.0);
      if (window_ > 0.002) {
        float reach = window_ * unshaded(p, n);
        vec3 fall = clamp((dot(n, -uWay) + vec3(0.42, 0.34, 0.25)) / vec3(1.42, 1.34, 1.25), 0.0, 1.0);
        // With the sun behind her, the ends of her fur light up.
        float behind = pow(max(dot(uWay, v), 0.0), 2.0) * edge * tip;
        // In bright light her colour stays as deep as it is in the shade.
        vec3 own = base * mix(vec3(1.0), base, 0.55);
        color += uSun * uGain * reach * (own * fall * 0.54 * mix(open_, 1.0, 0.25) + own * behind * 1.25 + 0.06 * gloss(along_, v, -uWay, 34.0) * tip * max(dot(n, -uWay) + 0.3, 0.0));
      }
    }
    if (uKey.r * uPaper > 0.001) {
      float facing = dot(n, -uKeyWay);
      vec3 fall = clamp((facing + vec3(0.42, 0.34, 0.25)) / vec3(1.42, 1.34, 1.25), 0.0, 1.0);
      color += uKey * uPaper * keyReaches(p, n) * (base * fall * mix(open_, 1.0, 0.35) + 0.07 * gloss(along_, v, -uKeyWay, 34.0) * tip * max(facing + 0.3, 0.0));
    }
    for (int i = 0; i < ${SPOTS}; i++) {
      if (uSpotLight[i].r < 0.001) continue;
      vec3 to = uSpot[i].xyz - p;
      float far2 = dot(to, to);
      vec3 l = to / sqrt(far2);
      float facing = dot(n, l);
      color += onFur(uSpotLight[i] / (far2 + 0.05)) * tip * (0.05 * gloss(along_, v, l, 26.0) * max(facing + 0.35, 0.0) + 0.16 * sqrt(base) * pow(max(-dot(l, v), 0.0), 2.0) * edge);
    }
    // The room behind her comes through the outermost hairs.
    color += base * aroundHere(normalize(n - v * 0.7)) * pow(edge, 2.6) * (0.25 + 0.6 * tip) * open_;
    return color;
  }

  /** Bare skin: the inside of an ear, the nose, the pads. */
  vec3 skin(vec3 p, vec3 n, vec3 v, vec3 tint_, float open_, float rough, float thin) {
    vec3 base = max(tint_, 0.0);
    vec3 light = aroundHere(n) * open_;
    vec3 color = base * mix(light, aroundHere(normalize(n + vec3(0.0, 0.35, 0.0))) * open_, vec3(0.55, 0.3, 0.2));
    if (uSun.r > 0.001) {
      float window_ = throughWindow(p, 1.0);
      float facing = dot(n, -uWay);
      if (window_ > 0.002) color += uSun * uGain * window_ * unshaded(p, n) * base * (clamp((facing + vec3(0.32, 0.13, 0.08)) / vec3(1.32, 1.13, 1.08), 0.0, 1.0) + thin * vec3(1.0, 0.42, 0.25) * max(-facing, 0.0));
    }
    if (uKey.r * uPaper > 0.001) color += uKey * uPaper * keyReaches(p, n) * base * clamp((dot(n, -uKeyWay) + vec3(0.32, 0.13, 0.08)) / vec3(1.32, 1.13, 1.08), 0.0, 1.0);
    return color + shineOn(p, n, v, base, rough, 0.0, light);
  }
`;

const hash3 = /* glsl */ `
  vec3 hash3(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
  }
`;

// ------------------------------------------------------------------------------------------------ the skin, and the short fur over it

const bodyVertex = /* glsl */ `
  ${moved}
  attribute float shade;
  attribute vec3 paint;
  attribute float bare;
  attribute vec3 fur;
  #ifdef SHELL
    attribute float layer;
    varying float vLayer;
  #endif
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec3 vRest;
  varying vec3 vAlong;
  varying vec3 vTint;
  varying vec3 vMore;
  void main() {
    mat3x4 m = carried();
    vec3 root = inRoom(vec4(position, 1.0) * m);
    vec3 n = normalize(wayInRoom(vec4(normal, 0.0) * m));
    vec3 lie = wayInRoom(vec4(fur, 0.0) * m);
    float long_ = length(fur);
    #ifdef SHELL
      lie *= min(1.0, ${(0.0115).toFixed(4)} / max(long_, 1e-5));
      vPlace = hair(root, n, lie, layer, 1.0);
      vLayer = layer;
    #elif defined(DARK)
      vPlace = hair(root, n, lie, 0.62, 1.0);
    #else
      vPlace = hair(root, n, lie, 0.0, 1.0);
    #endif
    vNormal = n;
    vAlong = lie;
    vRest = position;
    vTint = paint;
    vMore = vec3(shade, bare, long_);
    gl_Position = onScreen(vPlace);
  }
`;

const bodyFragment = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vRest;
  varying vec3 vAlong;
  varying vec3 vTint;
  varying vec3 vMore;
  #ifdef SHELL
    varying float vLayer;
  #endif
  ${lit}
  ${hash3}
  void main() {
    if (uFade < 1.0 && dapple(gl_FragCoord.xy) > uFade) discard;
    float alpha = 1.0;
    float grain = 1.0;
    #ifdef SHELL
      if (vMore.y > 0.5 || vMore.z < 0.001) discard;
      // Every hair is a small round spot in each layer. Its place comes from the skin, so the spots stand over each other.
      vec3 c = mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6) * vRest * 860.0;
      vec3 r = hash3(floor(c));
      float d = length(fract(c) - 0.5 - (r - 0.5) * 0.6);
      vec3 c2 = c.yzx * 0.93 + 7.31;
      vec3 r2 = hash3(floor(c2) + 19.0);
      float d2 = length(fract(c2) - 0.5 - (r2 - 0.5) * 0.6);
      if (d2 < d) { d = d2; r = r2; }
      float high = vLayer / (0.55 + 0.45 * r.x);
      float wide = 0.44 * (1.0 - high * high);
      float blur = max(fwidth(c.x) + fwidth(c.y) + fwidth(c.z), 1e-3) * 0.5;
      // Far away the hairs are smaller than the points of the picture, and only their number counts.
      float each = clamp((wide - d) / blur + 0.5, 0.0, 1.0);
      alpha = mix(each, clamp(1.05 - high * 1.15, 0.0, 1.0), smoothstep(0.7, 1.6, blur)) * step(high, 1.0);
      alpha *= 1.0 - smoothstep(0.35, 0.5, vMore.y);
      #ifdef SOFT
        if (alpha < 0.12) discard;
      #else
        if (alpha < 0.5) discard;
        alpha = 1.0;
      #endif
      grain = 0.86 + 0.28 * r.y;
    #endif
    vec3 n = normalize(vNormal);
    vec3 v = normalize(EYE - vPlace);
    vec3 color;
    if (vMore.y > 0.5) color = skin(vPlace, n, v, vTint, vMore.x, 0.5, 0.75);
    else {
      vec3 along_ = normalize(vAlong + n * 1e-5);
      #ifdef SHELL
        color = coat(vPlace, n, v, along_, vTint * grain * mix(vec3(0.8, 0.74, 0.66), vec3(1.08), vLayer), vMore.x * mix(0.5, 1.0, vLayer), vLayer * 0.7);
      #else
        // Short fur is nearly closed. Under long fur the skin is dark.
        color = coat(vPlace, n, v, along_, vTint * 0.94, vMore.x * mix(0.9, 0.54, smoothstep(0.003, 0.02, vMore.z)), 0.0);
      #endif
    }
    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
  }
`;

// ------------------------------------------------------------------------------------------------ locks of long fur, and whiskers

const lockVertex = /* glsl */ `
  ${moved}
  uniform float uPixel;
  uniform float uWider;
  attribute vec3 root;
  attribute vec3 facing;
  attribute vec3 lie;
  attribute vec3 tint;
  /** How wide it is, a number of its own, how open its place is, and how soft it is. */
  attribute vec4 more;
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec3 vAlong;
  varying vec3 vTint;
  varying vec4 vMore;
  varying vec2 vOn;
  varying float vFine;
  /** A lock is not straight: it leans to one side as it grows, and it waves a little. Each does so in its own way, or she would look combed. */
  vec3 lockAt(vec3 from, vec3 n, vec3 way, float t) {
    vec3 p = hair(from, n, way, t, more.w);
    if (more.w < 0.5) return p;
    float long_ = length(way);
    vec3 beside = normalize(cross(n, way) + 1e-6);
    float own = fract(more.y * 13.71);
    p += beside * long_ * ((own - 0.5) * 0.7 * t * t + 0.05 * sin(t * (3.0 + 4.0 * fract(more.y * 5.37)) + more.y * 40.0) * t);
    return p + n * long_ * 0.045 * sin(t * (2.5 + 3.0 * own) + more.y * 23.0) * t;
  }
  void main() {
    mat3x4 m = carried();
    vec3 from = inRoom(vec4(root, 1.0) * m);
    vec3 n = normalize(wayInRoom(vec4(facing, 0.0) * m));
    vec3 way = wayInRoom(vec4(lie, 0.0) * m);
    float t = position.y;
    vec3 p = lockAt(from, n, way, t);
    vec3 along_ = normalize(lockAt(from, n, way, min(t + 0.08, 1.08)) - p + way * 1e-4);
    float turn = (more.y - 0.5) * 1.5;
    vec3 across = normalize(cross(along_, n) + 1e-5);
    vec3 up = cross(across, along_);
    across = across * cos(turn) + up * sin(turn);
    // A lock is narrow at its root and opens towards its end. A single hair narrows all the way.
    float wide = more.x * uSize * (more.w > 0.5 ? (0.55 + 0.9 * t - 0.35 * t * t) * uWider : 1.0 - 0.85 * t);
    float pixel = uPixel * length(cameraPosition - p * vec3(1.0, uFlip, 1.0));
    // Nothing is narrower than what the picture can show. A page that smooths only the edges of shapes shows less of a whisker.
    vFine = 1.0;
    #ifdef ENDS
      // Where a whisker is drawn see-through, it is one point wide and as faint as it is fine.
      if (more.w < 0.5) vFine = clamp(wide / (pixel * 0.8), 0.55, 1.0);
      wide = max(wide, pixel * (more.w > 0.5 ? 0.7 : 0.8));
    #elif defined(OPEN)
      wide = max(wide, pixel * (more.w > 0.5 ? 0.7 : 0.28));
    #else
      wide = max(wide, pixel * (more.w > 0.5 ? 0.7 : 0.36));
    #endif
    p += across * position.x * wide + up * (1.0 - abs(position.x)) * wide * 0.42;
    vPlace = p;
    vNormal = normalize(n + (across * position.x * 0.75 + up * 0.25) * 0.42);
    vAlong = along_;
    vTint = tint;
    vMore = more;
    vOn = position.xy;
    gl_Position = onScreen(p);
  }
`;

const lockFragment = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vAlong;
  varying vec3 vTint;
  varying vec4 vMore;
  varying vec2 vOn;
  varying float vFine;
  uniform vec3 uTip;
  uniform float uStrands;
  ${lit}
  /** Where no half hair can be drawn, a hair is solid down to this much of itself. What is finer is drawn over it afterwards, see-through. */
  const float SOLID = 0.7;
  void main() {
    if (uFade < 1.0 && dapple(gl_FragCoord.xy) > uFade) discard;
    float t = vOn.y;
    vec3 v = normalize(EYE - vPlace);
    float own = vMore.y;
    float alpha = 1.0;
    float shade = 1.0;
    if (vMore.w > 0.5) {
      // A lock parts into strands. Each has its own length and shade, and ends in a point.
      // A lock that stands for more hair, because fewer are drawn, parts into more strands, so that her hair is as fine from far away and on a slow device.
      float many = floor((4.0 + own * 3.99) * uStrands);
      float x = (vOn.x * 0.5 + 0.5) * many;
      float one = min(floor(x), many - 1.0);
      float number = fract(sin(one * 12.9898 + own * 78.233) * 43758.5453);
      float reach = t / (0.6 + 0.4 * number);
      float wide = pow(max(1.0 - reach * reach, 0.0), 0.7) * mix(1.04, 0.68, smoothstep(0.1, 0.6, t));
      float off = abs(x - one - 0.5) * 2.0;
      float blur = max(fwidth(vOn.x) * many, 1e-3);
      alpha = mix(clamp((wide - off) / blur + 0.5, 0.0, 1.0), wide, smoothstep(0.8, 2.0, blur)) * step(reach, 1.0);
      // The ends of her hairs are so fine that one sees through them, which gives her a soft outline.
      alpha *= 1.0 - 0.78 * smoothstep(0.45, 1.0, reach);
      #ifdef SOFT
        if (alpha < 0.08) discard;
      #elif defined(ENDS)
        if (alpha >= SOLID || alpha < 0.04) discard;
        alpha /= SOLID;
      #else
        if (alpha < SOLID) discard;
        alpha = 1.0;
      #endif
      shade = (0.93 + 0.12 * number) * (1.0 - 0.12 * off * off * (1.0 - smoothstep(1.0, 2.0, blur)));
    }
    // No two locks have quite the same colour: some are more golden, some paler.
    float hue = fract(own * 7.31);
    vec3 base = vTint * (0.9 + 0.2 * hue) * mix(vec3(1.0, 0.95, 0.86), vec3(1.0, 1.01, 1.03), fract(own * 3.17)) * shade;
    // Close to the skin her fur is deeper in colour, and its ends are pale.
    base = mix(base * mix(vec3(0.84, 0.76, 0.66), vec3(1.0), smoothstep(0.0, 0.55, t)), mix(base, uTip, 0.6), t * t * 0.85);
    float open_ = vMore.z * mix(0.4, 1.0, smoothstep(0.0, 0.62, t));
    if (vMore.w < 0.5) {
      base = uTip;
      open_ = vMore.z;
      #ifdef SOFT
        alpha = 0.9 - 0.5 * t;
      #elif defined(ENDS)
        alpha = (0.95 - 0.45 * t) * vFine * clamp(2.4 - 2.4 * abs(vOn.x), 0.0, 1.0);
      #else
        discard;
      #endif
    }
    gl_FragColor = vec4(coat(vPlace, normalize(vNormal), v, normalize(vAlong), base, open_, t), alpha);
    #include <colorspace_fragment>
  }
`;

// ------------------------------------------------------------------------------------------------ the nose, the tongue, and the eyes

const wetVertex = /* glsl */ `
  ${moved}
  attribute float shade;
  varying float vShade;
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec3 vRest;
  #ifdef EYES
    uniform vec4 uEye;
    varying vec3 vFace;
    varying vec3 vRight;
  #endif
  void main() {
    mat3x4 m = carried();
    vRest = position;
    vShade = shade;
    vPlace = inRoom(vec4(position, 1.0) * m);
    vNormal = normalize(wayInRoom(vec4(normal, 0.0) * m));
    #ifdef EYES
      vFace = wayInRoom(vec4(0.0, 0.0, 1.0, 0.0) * m);
      vRight = wayInRoom(vec4(1.0, 0.0, 0.0, 0.0) * m);
    #endif
    gl_Position = onScreen(vPlace);
  }
`;

const wetFragment = /* glsl */ `
  varying float vShade;
  varying vec3 vNormal;
  varying vec3 vRest;
  uniform vec3 uTint;
  ${lit}
  ${hash3}
  void main() {
    if (uFade < 1.0 && dapple(gl_FragCoord.xy) > uFade) discard;
    vec3 n = normalize(vNormal + (hash3(floor(vRest * 2600.0)) - 0.5) * 0.16);
    gl_FragColor = vec4(skin(vPlace, n, normalize(EYE - vPlace), uTint * mix(0.12, 1.0, vShade), vShade, 0.36, 0.2), 1.0);
    #include <colorspace_fragment>
  }
`;

const eyeFragment = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vRest;
  varying vec3 vFace;
  varying vec3 vRight;
  uniform vec4 uEye;
  /** How far each lid is shut, how wide the pupils are, and where they point: to her left, and up. */
  uniform vec2 uShut;
  uniform float uSmile;
  uniform float uPupil;
  uniform vec2 uGaze;
  uniform vec3 uLid;
  uniform vec3 uRim;
  uniform vec3 uIris[3];
  ${lit}
  ${hash3}
  void main() {
    if (uFade < 1.0 && dapple(gl_FragCoord.xy) > uFade) discard;
    float side = sign(vRest.x);
    vec3 d = normalize(vRest - vec3(side * uEye.x, uEye.yz));
    d.x *= side;
    // Her eyes look a little outwards. Their outer corners are not higher than the inner ones, or she would frown.
    vec3 e = vec3(d.x * 0.951 - d.z * 0.309, d.y, d.x * 0.309 + d.z * 0.951);
    e.xy = vec2(e.x * 0.999 - e.y * 0.05, e.y * 0.999 + e.x * 0.05);
    vec2 a = vec2(atan(e.x, e.z), asin(clamp(e.y, -1.0, 1.0)));
    float u = a.x / 1.08;
    float bow = max(1.0 - u * u, 0.0);
    float shut = side > 0.0 ? uShut.x : uShut.y;
    float line = mix(-0.26, 0.24, uSmile) * bow;
    float upper = mix(0.7 * pow(max(1.0 - pow(abs(u), 2.4), 0.0), 0.75) * (0.99 - 0.05 * u), line + 0.02, shut);
    float lower = mix(-0.64 * pow(bow, 0.75), line - 0.02, shut);
    // When she is pleased, her lower lids come up.
    lower = mix(lower, upper - 0.05 - 0.2 * (1.0 - shut) * bow, uSmile);
    float out_ = max(max(a.y - upper, lower - a.y), abs(u) - 1.0);
    vec3 n = normalize(vNormal);
    vec3 v = normalize(EYE - vPlace);
    float blur = max(fwidth(out_), 1e-3);
    float lid = clamp(out_ / blur + 0.5, 0.0, 1.0);
    vec3 color = vec3(0.0);
    if (lid < 1.0) {
      // The iris lies behind the clear front of the eye, so it moves a little as one goes around her.
      vec3 front = normalize(vFace);
      vec3 right = normalize(vRight);
      vec3 up = cross(front, right);
      vec2 seen = vec2(dot(v, right) * side, dot(v, up));
      vec2 q = a - vec2(uGaze.x * side, uGaze.y) * 0.34 - (seen - vec2(0.309, 0.0)) * 0.16;
      float r = length(q);
      float narrow = mix(0.1, 0.64, uPupil);
      float pupil = length(q / vec2(narrow, mix(0.38, 0.65, uPupil)));
      float soft = max(fwidth(pupil), 0.02);
      float lines = 0.5 + 0.5 * sin(atan(q.y, q.x) * 41.0 + sin(atan(q.y, q.x) * 17.0) * 2.0);
      vec3 iris = mix(uIris[0], uIris[1], smoothstep(0.24, 0.6, r));
      iris *= 0.86 + 0.24 * lines * smoothstep(0.18, 0.4, r);
      iris = mix(iris, uIris[2], smoothstep(0.62, 0.84, r));
      iris = mix(vec3(0.004, 0.003, 0.003), iris, clamp((pupil - 1.0) / soft + 0.5, 0.0, 1.0));
      // The upper lid shades the eye under it, and light that comes from above gathers at the lower side of the iris.
      float cover = 1.0 - 0.72 * exp(-max(upper - a.y, 0.0) * 7.0);
      float gather = 0.75 + 0.75 * smoothstep(0.15, -0.4, q.y);
      vec3 light = aroundHere(normalize(front + vec3(0.0, 0.3, 0.0)));
      if (uSun.r > 0.001) light += uSun * 0.3 * throughWindow(vPlace, 1.0) * unshaded(vPlace, n) * max(dot(front, -uWay), 0.0);
      light += uKey * uPaper * max(dot(front, -uKeyWay), 0.0);
      color = iris * light * cover * gather + shineOn(vPlace, n, v, vec3(0.04), 0.07, 0.0, light) * mix(0.5, 1.0, cover);
      // The spark that makes an eye look alive.
      vec3 spark = normalize(front * 0.8 + up * 0.62 - right * 0.34 + v * 0.55);
      color += light * smoothstep(0.984, 0.9925, dot(n, spark)) * 2.4;
    }
    if (lid > 0.0) {
      float edge = smoothstep(0.1, 0.055, out_) * (1.0 - 0.35 * smoothstep(0.0, 1.0, shut));
      // Very short fur, which lies away from the middle of the lid.
      vec2 fine = vec2(a.x * 118.0 + a.y * 31.0, a.y * 34.0);
      float hairs = mix(hash3(floor(vec3(fine, side + 3.0))).x, hash3(floor(vec3(fine * 0.41 + 7.0, side + 5.0))).x, 0.4);
      vec3 base = mix(uLid * (0.88 + 0.24 * hairs), uRim, edge);
      vec3 cover = coat(vPlace, n, v, normalize(cross(n, vec3(0.0, 1.0, 0.0)) + 1e-4), base, 0.8, 0.1);
      color = mix(color, cover, lid);
    }
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

// ------------------------------------------------------------------------------------------------

/** A strip that becomes a lock: three points across, from its root at 0 to its end at 1. */
const strip = (rows: number) => {
  const geometry = new BufferGeometry();
  const place: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= rows; i++) for (const side of [-1, 0, 1]) place.push(side, i / rows, 0);
  for (let i = 0; i < rows; i++)
    for (const k of [0, 1]) {
      const a = i * 3 + k;
      index.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
    }
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(place), 3));
  geometry.setIndex(index);
  return geometry;
};

/** How wide a lock of this length is at its widest, in metres. */
const wideFor = (long: number) => 0.0007 + 0.044 * long;

interface Skin {
  place: Float32Array;
  normal: Float32Array;
  face: ArrayLike<number>;
  fur: Float32Array;
  bone: ArrayLike<number>;
  weight: ArrayLike<number>;
  shade: Float32Array;
  bare: Float32Array;
  paint: Float32Array;
}

/** The light around her by day: its colour, and how bright it is. */
const DAY = { x: 1.38, y: 0.88, z: 0.62, bright: 0.62 };

/** The number of locks that they are this wide for. With fewer of them, each is wider. */
const FULL = 26_000;

/** Plants locks all over the skin: more of them where the fur is short, and none where the skin is bare. They stand in no order, so that any part of them covers all of her. */
const grow = (skin: Skin, hairs: Float32Array, thick: Float32Array, count: number, head: Triple, bones: Record<string, number>, ivory: Color) => {
  const { place, normal, face, fur, bone, weight, shade, bare, paint } = skin;
  const next = random(7);
  const wider = Math.sqrt(FULL / count);
  const triangles = face.length / 3;
  const upTo = new Float64Array(triangles);
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  let all = 0;
  for (let i = 0; i < triangles; i++) {
    const [i0, i1, i2] = [face[i * 3], face[i * 3 + 1], face[i * 3 + 2]];
    a.fromArray(place, i0 * 3);
    b.fromArray(place, i1 * 3).sub(a);
    c.fromArray(place, i2 * 3).sub(a);
    const area = b.cross(c).length() / 2;
    let long = 0;
    let skinless = 0;
    let far = 0;
    for (const k of [i0, i1, i2]) {
      long += Math.hypot(fur[k * 3], fur[k * 3 + 1], fur[k * 3 + 2]) / 3;
      skinless += bare[k] / 3;
      // The tail is thin, and its fur has to fill a lot of air. The face is what people look at.
      far += (clamp((-0.22 - place[k * 3 + 2]) / 0.05) * 3.2 + clamp((place[k * 3 + 2] - head[2]) / 0.02) * clamp((place[k * 3 + 1] - head[1] + 0.07) / 0.02) * 0.9) / 3;
    }
    if (long > 0.0018 && skinless < 0.4) all += (area / (wideFor(long) * long ** 0.8)) * (1 + far) * clamp(long / 0.006, 0.35, 1);
    upTo[i] = all;
  }
  const singles = hairs.length / 6;
  const total = count + singles;
  const out = {
    root: new Float32Array(total * 3),
    facing: new Float32Array(total * 3),
    lie: new Float32Array(total * 3),
    tint: new Float32Array(total * 3),
    more: new Float32Array(total * 4),
    bone: new Uint8Array(total * 4),
    weight: new Uint8Array(total * 4),
  };
  const lay = new Vector3();
  const out_ = new Vector3();
  const share = new Map<number, number>();
  for (let n = 0; n < count; n++) {
    // Even steps through all of the skin, in a mixed order, leave no holes.
    const at = (((n * 0.6180339887498949) % 1) + next() / count) * all;
    let low = 0;
    let high = triangles - 1;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (upTo[middle] < at) low = middle + 1;
      else high = middle;
    }
    let [u, v] = [next(), next()];
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    const parts = [1 - u - v, u, v];
    const row = n + singles;
    lay.set(0, 0, 0);
    out_.set(0, 0, 0);
    share.clear();
    let open = 0;
    parts.forEach((part, k) => {
      const i = face[low * 3 + k];
      for (let axis = 0; axis < 3; axis++) {
        out.root[row * 3 + axis] += place[i * 3 + axis] * part;
        out.tint[row * 3 + axis] += paint[i * 3 + axis] * part;
      }
      lay.x += fur[i * 3] * part;
      lay.y += fur[i * 3 + 1] * part;
      lay.z += fur[i * 3 + 2] * part;
      out_.x += normal[i * 3] * part;
      out_.y += normal[i * 3 + 1] * part;
      out_.z += normal[i * 3 + 2] * part;
      open += shade[i] * part;
      for (let j = 0; j < 4; j++) share.set(bone[i * 4 + j], (share.get(bone[i * 4 + j]) ?? 0) + weight[i * 4 + j] * part);
    });
    out_.normalize();
    const long = lay.length();
    // No two locks lie quite the same way, and neighbours lean together.
    const p = out.root;
    const [x, y, z] = [p[row * 3], p[row * 3 + 1], p[row * 3 + 2]];
    const together = Math.sin(x * 210 + Math.sin(z * 130) * 2) * 0.5 + Math.sin(z * 170 + y * 190 + Math.sin(x * 90) * 1.7) * 0.5;
    a.crossVectors(lay, out_).normalize();
    lay.addScaledVector(a, long * (0.26 * together + 0.3 * (next() - 0.5))).addScaledVector(out_, long * 0.26 * (next() - 0.4));
    lay.setLength(long * (0.72 + 0.5 * next()));
    lay.toArray(out.lie, row * 3);
    out_.toArray(out.facing, row * 3);
    out.more.set([wideFor(long) * wider * (0.75 + 0.5 * next()), next(), open, 1], row * 4);
    const best = [...share].sort((one, two) => two[1] - one[1]).slice(0, 4);
    const sum = best.reduce((value, [, w]) => value + w, 0) || 1;
    let left = 255;
    best.forEach(([i, w], j) => {
      const whole = j === best.length - 1 ? left : Math.min(left, Math.round((w / sum) * 255));
      left -= whole;
      out.bone[row * 4 + j] = i;
      out.weight[row * 4 + j] = whole;
    });
  }
  for (let i = 0; i < singles; i++) {
    const tuft = thick[i * 2 + 1] > 0.5;
    const from = hairs.subarray(i * 6, i * 6 + 6);
    for (let axis = 0; axis < 3; axis++) out.root[i * 3 + axis] = from[axis] + head[axis];
    out.lie.set(from.subarray(3), i * 3);
    out.facing.set(tuft ? [Math.sign(from[0]) * 0.42, 0, 0.9] : [Math.sign(from[0]) * 0.55, 0.45, 0.7], i * 3);
    ivory.toArray(out.tint, i * 3);
    out.more.set([thick[i * 2], next(), 1, tuft ? 0.6 : 0], i * 4);
    out.bone[i * 4] = tuft ? bones[from[0] > 0 ? "earL" : "earR"] : bones.head;
    out.weight[i * 4] = 255;
  }
  return out;
};

export interface CoatLook {
  taps: number;
  /** How many layers of short fur, and how many locks of long fur. */
  layers: number;
  locks: number;
  /** How many points of the picture her body is long when all of the locks are drawn. When she is further away, fewer are. */
  near: number;
  /** Whether the edges of the picture are smoothed, so that half a hair can be drawn. Where they are not, the fine ends of her hairs are drawn a second time, see-through. */
  smooth: boolean;
  /** Whether the sun shines on her without a window around it, and without shadows. */
  open?: boolean;
}

/** What gives her light. */
export interface LightOnHer {
  readonly uniforms: Record<string, IUniform>;
  /** The light at a place, from six sides. */
  cubeAt(x: number, y: number, z: number, out: Cube): Cube;
}

const [headAt, middleAt, ballAt] = Array.from({ length: 3 }, () => new Vector3());

/** Muezza's coat, eyes and whiskers, which follow her bones. */
export class CatView {
  readonly group = new Group();
  /** 0 is gone, 1 is there. */
  fade = 1;
  /** How far she is seen as if she stood in daylight, or her light fur would be orange under one lamp and white under the next. */
  calm = 0;
  /** Whether the lamp over the paper world shines on her. */
  paper = 0;
  private readonly own;
  private readonly cube: Cube = new Float32Array(18);
  private readonly locks: InstancedBufferGeometry;
  /** How many whiskers there are, which come before the locks and are always drawn. */
  private readonly singles: number;
  /** How many locks are drawn. */
  private shown = 0;

  constructor(
    pack: Pack<CatAbout>,
    readonly cat: Cat,
    private readonly light: LightOnHer,
    private readonly look: CoatLook,
  ) {
    const { about } = pack;
    const { colours } = about;
    const colour = (name: string) => new Color(colours[name]);
    this.own = {
      uBones: { value: cat.bones.rows },
      uGround: { value: 0 },
      uDrag: { value: new Vector3() },
      uSize: { value: 1 },
      uPixel: { value: 0.001 },
      uWider: { value: 1 },
      uStrands: { value: 1 },
      uCube: { value: Array.from({ length: 18 }, () => new Vector3()) },
      uHeights: { value: new Vector3(0.05, 0.2, 0.35) },
      uFade: { value: 1 },
      uPaper: { value: 0 },
      uGain: { value: new Vector3(1, 1, 1) },
      uTip: { value: colour("ivory") },
      uEye: { value: [about.eye[0], about.head[1] + about.eye[1], about.head[2] + about.eye[2], about.eye[3]] },
      uShut: { value: [0, 0] },
      uSmile: { value: 0 },
      uPupil: { value: 0.6 },
      uGaze: { value: [0, 0] },
      uLid: { value: new Color() },
      uRim: { value: colour("rim") },
      uIris: { value: [new Color("#e0a23c"), new Color("#ad6520"), new Color("#2e1507")] },
    };
    const soft: Record<string, number> = look.smooth ? { SOFT: 1 } : {};
    const uniforms: Record<string, IUniform> = { ...light.uniforms, ...this.own };
    const { taps, layers, locks, smooth, open } = look;
    const always: Record<string, number> = { TAPS: taps, ...(open ? { OPEN: 1 } : {}) };
    const add = <T extends BufferGeometry>(geometry: T, vertexShader: string, fragmentShader: string, defines: Record<string, number>, more: Partial<ConstructorParameters<typeof ShaderMaterial>[0]> = {}, own: Record<string, IUniform> = {}) => {
      const mesh = new Mesh(geometry, new ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...uniforms, ...own }, defines: { ...always, ...defines }, ...more }));
      mesh.frustumCulled = false;
      // Her bones move in the shader, where a line of sight does not find them.
      mesh.raycast = () => {};
      this.group.add(mesh);
      return mesh;
    };

    // ------------------------------------------------ the skin
    const skin = pack.geometry("skin");
    const rgb = pack.numbers("skin/paint");
    const one = new Color();
    for (let i = 0; i < rgb.length; i += 3) one.setRGB(rgb[i], rgb[i + 1], rgb[i + 2], "srgb").toArray(rgb, i);
    this.lidsFrom(skin.getAttribute("position").array, rgb);
    const more = {
      bone: pack.attribute("skin/bone"),
      weight: new BufferAttribute(pack.whole("skin/weight"), 4, true),
      shade: pack.attribute("skin/light"),
      paint: new BufferAttribute(rgb, 3),
      bare: pack.attribute("skin/bare"),
      fur: pack.attribute("skin/fur"),
    };
    for (const [name, attribute] of Object.entries(more)) skin.setAttribute(name, attribute);

    // ------------------------------------------------ the long fur, which is drawn first because it hides most of the rest
    const place = skin.getAttribute("position").array as Float32Array;
    const grown = grow(
      { place, normal: skin.getAttribute("normal").array as Float32Array, face: skin.index!.array, fur: more.fur.array as Float32Array, bone: more.bone.array, weight: more.weight.array, shade: more.shade.array as Float32Array, bare: more.bare.array as Float32Array, paint: rgb },
      pack.numbers("hairs"),
      pack.numbers("thick"),
      locks,
      about.head,
      cat.bones.at,
      colour("ivory"),
    );
    const coat = new InstancedBufferGeometry();
    const leaf = strip(3);
    coat.setAttribute("position", leaf.getAttribute("position"));
    coat.setIndex(leaf.index);
    for (const [name, values] of Object.entries(grown)) coat.setAttribute(name, new InstancedBufferAttribute(values, name === "root" || name === "facing" || name === "lie" || name === "tint" ? 3 : 4, name === "weight"));
    this.singles = pack.numbers("thick").length / 2;
    this.locks = coat;
    add(coat, lockVertex, lockFragment, soft, { side: DoubleSide, alphaToCoverage: smooth });
    // After everything that is solid, so that they lie over it, and they hide nothing from each other.
    if (!smooth) add(coat, lockVertex, lockFragment, { ENDS: 1 }, { side: DoubleSide, transparent: true, depthWrite: false }).renderOrder = 4;

    // ------------------------------------------------ the short fur, from the outermost layer to the innermost
    const short = new InstancedBufferGeometry();
    for (const [name, attribute] of Object.entries(skin.attributes)) short.setAttribute(name, attribute as BufferAttribute);
    short.setIndex(skin.index);
    short.setAttribute("layer", new InstancedBufferAttribute(new Float32Array(Array.from({ length: layers }, (_, i) => (layers - i) / layers)), 1));
    short.instanceCount = layers;
    add(short, bodyVertex, bodyFragment, { SHELL: 1, ...soft }, { alphaToCoverage: smooth });
    add(skin, bodyVertex, bodyFragment, {});

    // ------------------------------------------------ the shadow she throws
    if (!open) {
      const dark = add(skin, bodyVertex, "void main() { gl_FragColor = vec4(1.0); }", { DARK: 1 }, { colorWrite: false, side: DoubleSide });
      dark.layers.set(SHADOWS);
      dark.layers.enable(PAPER_SHADOWS);
    }

    // ------------------------------------------------ what is wet
    const oneBone = (geometry: BufferGeometry, which: number) => {
      const { count } = geometry.getAttribute("position");
      const bone = new Uint8Array(count * 4);
      const weight = new Uint8Array(count * 4);
      for (let i = 0; i < count; i++) [bone[i * 4], weight[i * 4]] = [which, 255];
      geometry.setAttribute("bone", new BufferAttribute(bone, 4));
      geometry.setAttribute("weight", new BufferAttribute(weight, 4, true));
      return geometry;
    };
    for (const [name, bone] of [["nose", "head"], ["tongue", "tongue"]] as const) {
      const geometry = oneBone(pack.geometry(name), cat.bones.at[bone]);
      geometry.setAttribute("shade", pack.attribute(`${name}/light`));
      add(geometry, wetVertex, wetFragment, {}, {}, { uTint: { value: colour(name) } });
    }
    add(oneBone(pack.geometry("eyes"), cat.bones.at.head), wetVertex, eyeFragment, { EYES: 1 });
  }

  /** Her lids have the colour of the fur around her eyes. */
  private lidsFrom(place: ArrayLike<number>, paint: Float32Array) {
    const [x, y, z, size] = this.own.uEye.value;
    const lid = this.own.uLid.value.setRGB(0, 0, 0);
    let count = 0;
    for (let i = 0; i < paint.length; i += 3) {
      const far = Math.hypot(Math.abs(place[i]) - x, place[i + 1] - y, place[i + 2] - z);
      if (far > size * 1.7 || far < size * 1.1) continue;
      lid.r += paint[i];
      lid.g += paint[i + 1];
      lid.b += paint[i + 2];
      count++;
    }
    // The light ends of the hairs around them make that fur look paler than its roots.
    lid.multiplyScalar(1 / Math.max(count, 1)).lerp(this.own.uTip.value, 0.07);
  }

  /** Counts how much fur can be told apart from where the camera is. With fewer locks, each is wider, and they still cover all of her. */
  seenFrom(camera: PerspectiveCamera, high: number) {
    const { own, cat, look, group } = this;
    const tall = 2 * Math.tan((camera.fov * Math.PI) / 360);
    own.uPixel.value = tall / high;
    const far = middleAt.copy(cat.bones.place[cat.bones.at.back]).applyMatrix4(group.matrixWorld).distanceTo(camera.position);
    const points = (0.36 * group.matrixWorld.getMaxScaleOnAxis() * high) / Math.max(far * tall, 1e-3);
    this.shown = Math.round(look.locks * clamp((points / look.near) ** 1.4, 0.14, 1));
    this.draws(this.shown);
  }

  mirrored(on: boolean) {
    this.draws(on ? Math.round(this.shown * 0.35) : this.shown);
  }

  private draws(locks: number) {
    this.locks.instanceCount = this.singles + locks;
    this.own.uWider.value = Math.sqrt(this.look.locks / Math.max(locks, 1));
    this.own.uStrands.value = Math.sqrt(FULL / Math.max(locks, 1));
  }

  /** Brings the light and the eyes up to date. */
  update() {
    const { cat, own, light, cube } = this;
    this.group.visible = this.fade > 0.01;
    this.group.updateWorldMatrix(true, false);
    const { matrixWorld } = this.group;
    const size = matrixWorld.getMaxScaleOnAxis();
    const { place, at } = cat.bones;
    const head = headAt.copy(place[at.head]).applyMatrix4(matrixWorld);
    const middle = middleAt.copy(place[at.back]).applyMatrix4(matrixWorld);
    own.uSize.value = size;
    own.uGround.value = cat.ground * size + matrixWorld.elements[13];
    own.uDrag.value.copy(cat.drag);
    own.uFade.value = this.fade;
    own.uPaper.value = this.paper;
    const { eyes } = cat;
    own.uShut.value = [eyes.left, eyes.right];
    own.uSmile.value = eyes.smile;
    own.uPupil.value = eyes.pupil;
    own.uGaze.value = [eyes.x, eyes.y];
    const low = own.uGround.value + 0.03 * size;
    const heights = [low, Math.max(middle.y, low + 0.05), Math.max(head.y, middle.y, low + 0.1) + 0.03 * size];
    own.uHeights.value.fromArray(heights);
    heights.forEach((y, i) => {
      light.cubeAt(i === 2 ? head.x : middle.x, y, i === 2 ? head.z : middle.z, cube);
      for (let side = 0; side < 6; side++) own.uCube.value[i * 6 + side].fromArray(cube, side * 3);
    });
    this.settle();
  }

  /** Brings the light on her closer to daylight, as eyes do that get used to a lamp. */
  private settle() {
    const { calm, own } = this;
    const gain = own.uGain.value.set(1, 1, 1);
    const cube = own.uCube.value;
    const mean = middleAt.set(0, 0, 0);
    for (let i = 12; i < 18; i++) mean.addScaledVector(cube[i], 1 / 6);
    const bright = mean.x * 0.3 + mean.y * 0.59 + mean.z * 0.11;
    // By day only a place that is brighter than the middle of the room changes something.
    if (calm < 0.01) {
      if (bright > DAY.bright) for (const side of cube) side.multiplyScalar((DAY.bright / bright) ** 0.8);
      return;
    }
    const by = clamp((DAY.bright / bright) ** 0.45, 0.5, 1.6);
    for (const axis of ["x", "y", "z"] as const) gain[axis] = (by * ((DAY[axis] * bright) / Math.max(mean[axis], 1e-4)) ** 0.62) ** calm;
    for (const side of cube) side.multiply(gain);
  }

  /** The balls that stand in for her when she shades the floor and the furniture. */
  balls(out: { set(x: number, y: number, z: number, r: number): void }[], from: number) {
    const { place, at } = this.cat.bones;
    const size = this.group.matrixWorld.getMaxScaleOnAxis();
    let n = from;
    const put = (name: string, r: number) => {
      const p = ballAt.copy(place[at[name]]).applyMatrix4(this.group.matrixWorld);
      out[n++]?.set(p.x, p.y, p.z, r * size * this.fade);
    };
    put("chest", 0.085);
    put("hips", 0.085);
    put("loin", 0.085);
    put("head", 0.07);
    for (const side of ["L", "R"]) put(`paw${side}`, 0.028);
    return n;
  }
}
