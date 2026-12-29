import { BufferAttribute, Color, DoubleSide, Group, Mesh, ShaderMaterial, SRGBColorSpace, Vector3, type BufferGeometry, type IUniform } from "three";
import type { BoneNote } from "./bones";
import { around, common, keyLight, openSun, shine, sunlight } from "./glsl";
import { PAPER_SHADOWS, SHADOWS } from "./layers";
import type { Cube } from "./lighting";
import type { KeyLight } from "./paper";
import type { Pack } from "./pack";
import type { Person } from "./person";

export interface PeopleAbout {
  colours: Record<string, string>;
  bones: BoneNote[];
}

/** What a part of a person is made of: how rough it is, how much it scatters light like skin, and how much it shines like cloth. */
const STUFF: Record<string, [rough: number, skin: number, cloth: number]> = {
  skin: [0.78, 1, 0],
  hair: [0.6, 0, 0.3],
  knit: [0.95, 0, 1],
  under: [0.95, 0, 0.8],
  cloth: [0.92, 0, 0.7],
  jacket: [0.9, 0, 0.85],
  leather: [0.42, 0, 0],
  sole: [0.6, 0, 0],
  lace: [0.9, 0, 0.5],
  tie: [0.8, 0, 0.5],
  zip: [0.3, 0, 0],
  frame: [0.25, 0, 0],
  button: [0.35, 0, 0],
  eye: [0.06, 0, 0],
  brow: [0.8, 0, 0.3],
  lash: [0.7, 0, 0.2],
  mouth: [0.95, 0, 0],
};

export const palette = (about: PeopleAbout) => Object.entries(about.colours);

/** How far in front of itself a garment is drawn, in metres, so that what is worn under it does not come through when somebody sits down or bends. */
const OVER: Record<string, number> = { jacket: 0.022, button: 0.028, knit: 0.006, zip: 0.009 };

/**
 * Trousers go on under what is worn over them, up to the waist. From this height on they are taken in by this share,
 * so that they stay under it when somebody sits down and the lap comes up. Below `full`, a jumper is drawn less far
 * in front of itself, down to nothing at its hem, which then lies on the lap and does not come through it.
 */
const TUCKED = { from: 0.835, to: 0.875, by: 0.12, hem: 0.832, full: 0.872, wide: 0.2 };
const eased = (low: number, high: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - low) / (high - low)));
  return t * t * (3 - 2 * t);
};

const BONES = 64;

/** How far apart the corners are in which each lock of hair keeps its numbers: the same as in scripts/room/hair.py. */
const CORNERS = 0.05;

const vertex = /* glsl */ `
  uniform float uFlip;
  uniform vec4 uBones[${BONES * 3}];
  attribute vec4 bone;
  attribute vec4 weight;
  attribute float shade;
  attribute vec3 tint;
  attribute vec4 stuff;
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec3 vRest;
  varying vec3 vTint;
  varying vec3 vStuff;
  varying float vShade;
  #ifdef FACE
    attribute vec3 shut;
    attribute vec3 smile;
    attribute vec3 wide;
    attribute float part;
    uniform vec4 uFace;
    uniform vec2 uLook;
  #endif
  #ifdef HAIR
    attribute vec3 flow;
    attribute vec3 strand;
    varying vec3 vFlow;
    varying vec3 vStrand;
  #endif

  void main() {
    vec3 place = position;
    vec3 away = normal;
    #ifdef FACE
      place += shut * uFace.x + smile * uFace.y + wide * uFace.z;
      // The brows go up by the nose more than at the temples, as they do when a face softens.
      if (part > 0.5 && part < 2.5) place.y += uFace.w * (0.006 - 0.0045 * smoothstep(0.012, 0.05, abs(position.x)));
      // The eyes turn to what they look at. The edge of each ball stays where it is, so that no gap opens beside it, and so does the light it mirrors.
      if (part < 0.5 && tint.b < 0.98) {
        vec3 eye = vec3(sign(position.x) * 0.039, 1.528, 0.0625);
        vec3 q = position - eye;
        vec2 turn = uLook * smoothstep(0.0035, 0.0195, q.z);
        vec2 c = cos(turn), s = sin(turn);
        q.yz = vec2(c.y * q.y - s.y * q.z, s.y * q.y + c.y * q.z);
        q.xz = vec2(c.x * q.x + s.x * q.z, c.x * q.z - s.x * q.x);
        place = eye + q;
        away = normalize(q);
      }
    #endif
    ivec4 b = ivec4(bone + 0.5) * 3;
    mat3x4 m = mat3x4(uBones[b.x], uBones[b.x + 1], uBones[b.x + 2]) * weight.x
      + mat3x4(uBones[b.y], uBones[b.y + 1], uBones[b.y + 2]) * weight.y
      + mat3x4(uBones[b.z], uBones[b.z + 1], uBones[b.z + 2]) * weight.z
      + mat3x4(uBones[b.w], uBones[b.w + 1], uBones[b.w + 2]) * weight.w;
    vec4 world = modelMatrix * vec4(vec4(place, 1.0) * m, 1.0);
    vPlace = world.xyz * vec3(1.0, uFlip, 1.0);
    vNormal = mat3(modelMatrix) * (vec4(away, 0.0) * m) * vec3(1.0, uFlip, 1.0);
    vRest = position;
    #ifdef HAIR
      vStrand = strand;
      vFlow = mat3(modelMatrix) * (vec4(flow, 0.0) * m) * vec3(1.0, uFlip, 1.0);
    #endif
    vTint = tint;
    vStuff = stuff.xyz;
    vShade = shade;
    gl_Position = projectionMatrix * viewMatrix * world;
    #ifndef DARK
      if (stuff.w > 0.0) {
        vec4 front = projectionMatrix * viewMatrix * vec4(world.xyz + normalize(cameraPosition - world.xyz) * stuff.w * length(modelMatrix[0].xyz), 1.0);
        gl_Position.z = front.z / front.w * gl_Position.w;
      }
    #endif
  }
`;

const fragment = /* glsl */ `
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec3 vRest;
  varying vec3 vTint;
  varying vec3 vStuff;
  varying float vShade;
  uniform float uFade;
  #ifdef HAIR
    varying vec3 vFlow;
    varying vec3 vStrand;
  #endif
  ${common}
  #ifdef OPEN
    ${openSun}
  #else
    ${sunlight}
    ${keyLight}
  #endif
  ${shine}
  uniform float uPaper;
  ${around}

  float lump(vec3 p) {
    return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
  }

  /** Soft noise between 0 and 1. */
  float grain(vec3 p) {
    vec3 cell = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(lump(cell), lump(cell + vec3(1, 0, 0)), f.x), mix(lump(cell + vec3(0, 1, 0)), lump(cell + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(lump(cell + vec3(0, 0, 1)), lump(cell + vec3(1, 0, 1)), f.x), mix(lump(cell + vec3(0, 1, 1)), lump(cell + vec3(1, 1, 1)), f.x), f.y),
      f.z
    );
  }

  #ifdef HAIR
    /** How much a strand shines towards whoever looks: brightest where the light and the eye are at the same angle to it. The shift moves the band along the strand. */
    float band(vec3 along, vec3 n, vec3 v, vec3 l, float shift, float sharp) {
      vec3 t = normalize(along + n * shift);
      float th = dot(t, normalize(l + v));
      return pow(max(1.0 - th * th, 0.0), sharp * 0.5);
    }
  #endif

  void main() {
    if (uFade < 1.0 && dapple(gl_FragCoord.xy) > uFade) discard;
    vec3 n = normalize(vNormal);
    vec3 v = normalize(EYE - vPlace);
    float rough = vStuff.x;
    float skin = vStuff.y;
    float cloth = vStuff.z;
    vec3 base = vTint;
    #ifdef HAIR
      // Single hairs: lines that keep their place across a lock and change slowly along it. Every lock is a little lighter or darker than the next.
      // A triangle that lies between two locks has numbers from both, which run wild across it, and where a lock comes out of the head it is seen from its end: both show the middle shade instead.
      float wild = length(fwidth(vStrand.xy)) / max(length(fwidth(vRest)), 1e-6);
      float onward = length(fwidth(vStrand.z)) / max(length(fwidth(vRest)), 1e-6);
      float calm = (1.0 - smoothstep(1.2, 1.8, wild)) * smoothstep(0.25, 0.6, onward);
      float fine = mix(0.5, grain(vec3(vStrand.xy * 1500.0, vStrand.z * 30.0)), clamp(1.8 - length(fwidth(vStrand.xy * 1500.0)), 0.0, 1.0) * calm);
      float lock_ = mix(0.5, grain(vec3(vStrand.xy * 420.0, vStrand.z * 12.0)), clamp(1.8 - length(fwidth(vStrand.xy * 420.0)), 0.0, 1.0) * calm);
      float streak = mix(0.5, grain(vec3(vStrand.xy * 150.0, vStrand.z * 5.0)), clamp(1.8 - length(fwidth(vStrand.xy * 150.0)), 0.0, 1.0) * calm);
      float tone = mix(0.5, lump(floor(vec3(vStrand.xy / ${CORNERS} + 0.5, 0.0))), calm);
      base *= 0.6 + 0.24 * lock_ + 0.24 * (fine - 0.5) + 0.12 * streak + 0.24 * tone;
      vec3 along = normalize(vFlow);
      vec3 flat_ = n;
      // Light falls on a hair from all around it, so it is shaded as if it were turned towards whoever looks.
      vec3 round_ = cross(cross(along, v), along);
      n = normalize(mix(n, normalize(round_ + along * ((lock_ - 0.5) * 0.22 + (fine - 0.5) * 0.14)), 0.62));
    #endif
    // Creases are dark, but what bounces between them has their own colour.
    vec3 deep_ = vec3(vShade) / (vShade + (1.0 - vShade) * (1.0 - base * 0.75) + 1e-4);
    vec3 light = aroundHere(n);
    // Light runs a little way under skin, the red furthest.
    vec3 soft = aroundHere(normalize(n + vec3(0.0, 0.35, 0.0)));
    light = mix(light, mix(light, soft, vec3(0.55, 0.3, 0.2)), skin);
    light *= mix(vec3(vShade), deep_, 0.7);
    vec3 sun = vec3(0.0);
    if (uSun.r > 0.001) {
      float open_ = throughWindow(vPlace, 1.0);
      if (open_ > 0.002) {
        float facing = dot(n, -uWay);
        float lit = unshaded(vPlace, n) * open_;
        vec3 fall = mix(vec3(max(facing, 0.0)), clamp((facing + vec3(0.32, 0.13, 0.08)) / vec3(1.32, 1.13, 1.08), 0.0, 1.0), skin);
        sun = uSun * fall * lit * mix(1.0, vShade, 0.35);
      }
    }
    if (uKey.r * uPaper > 0.001) {
      float facing = dot(n, -uKeyWay);
      vec3 fall = mix(vec3(max(facing, 0.0)), clamp((facing + vec3(0.32, 0.13, 0.08)) / vec3(1.32, 1.13, 1.08), 0.0, 1.0), skin);
      sun += uKey * uPaper * fall * keyReaches(vPlace, n) * mix(1.0, vShade, 0.4);
    }
    vec3 color = base * (light + sun);
    #ifdef HAIR
      // Hair shines in bands that lie across it. One is narrow and pale, the other is wide, has the colour of the hair, and sits a little further along. Both wander from lock to lock.
      vec3 above = normalize(vec3(0.0, 0.9, 0.0) + v * 0.45);
      vec3 glow = aroundHere(vec3(0.0, 1.0, 0.0)) * smoothstep(-0.25, 0.45, dot(flat_, above));
      vec3 sheen = glow * (band(along, flat_, v, above, -0.1 + (lock_ - 0.5) * 0.24, 50.0) * 0.1 * vec3(1.0, 0.94, 0.86) + band(along, flat_, v, above, 0.14 + (streak - 0.5) * 0.22 + (fine - 0.5) * 0.3, 12.0) * 0.28 * (base * 3.0 + vec3(0.04, 0.028, 0.02)));
      if (uSun.r > 0.001) sheen += sun * (band(along, flat_, v, -uWay, -0.1 + (lock_ - 0.5) * 0.24, 50.0) * 0.14 + band(along, flat_, v, -uWay, 0.14 + (streak - 0.5) * 0.22, 12.0) * 0.36 * (base * 3.0 + vec3(0.04, 0.028, 0.02)));
      color += sheen * smoothstep(0.05, 0.5, vShade) * (0.5 + lock_);
      color += shineOn(vPlace, flat_, v, base, 0.8, 0.0, light) * 0.25 * smoothstep(0.05, 0.5, vShade);
    #else
      color += shineOn(vPlace, n, v, base, rough, 0.0, light) * mix(1.0, 0.35, cloth) * smoothstep(0.1, 0.6, vShade);
    #endif
    // The fluff of cloth and the edge of skin catch the light from behind.
    float edge = pow(1.0 - max(dot(n, v), 0.0), 3.2);
    vec3 behind = aroundHere(normalize(n - v * 0.6));
    color += edge * behind * mix(vec3(0.16), base, cloth * 0.6) * (0.35 + 0.65 * cloth + 0.25 * skin) * vShade;
    gl_FragColor = vec4(color, 1.0);
    #ifdef OPEN
      // Outside the tour nothing comes after this, so the colour is made ready for the screen here.
      #include <colorspace_fragment>
    #endif
  }
`;

/** The three meshes of a person: what is skinned to the whole body, the head with its face, and the hair. */
const KINDS = ["body", "face", "hair"] as const;
type Kind = (typeof KINDS)[number];

export const peopleMaterial = (uniforms: Record<string, IUniform>, kind: Kind, taps: number, open = false) =>
  new ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms, defines: { TAPS: taps, ...(open ? { OPEN: 1 } : {}), ...(kind === "face" ? { FACE: 1 } : kind === "hair" ? { HAIR: 1 } : {}) } });

/** What gives a person light: the room of the tour, or the room on the home page. */
export interface LightOnThem {
  readonly uniforms: Record<string, IUniform>;
  /** The light at a place, from six sides. */
  cubeAt(x: number, y: number, z: number, out: Cube): Cube;
}

/** Draws only how far away a person is, for their shadow. */
const shadowMaterial = (uniforms: Record<string, IUniform>) =>
  new ShaderMaterial({ vertexShader: vertex, fragmentShader: "void main() { gl_FragColor = vec4(1.0); }", uniforms, defines: { DARK: 1 }, colorWrite: false, side: DoubleSide });

/** Turns the colour that each point names into a colour, and into what it is made of. Where a point has a colour of its own, as on a face, that one counts. */
const colour = (geometry: BufferGeometry, which: Uint8Array | Uint16Array, entries: [string, string][], own?: Float32Array) => {
  const colours = entries.map(([, value]) => new Color(value));
  const tint = new Float32Array(which.length * 3);
  const stuff = new Float32Array(which.length * 4);
  const dyed = new Color();
  const place = geometry.getAttribute("position");
  which.forEach((n, i) => {
    (own ? dyed.setRGB(own[i * 3], own[i * 3 + 1], own[i * 3 + 2], SRGBColorSpace) : colours[n]).toArray(tint, i * 3);
    const [name] = entries[n];
    let over = OVER[name] ?? 0;
    const [x, y] = [place.getX(i), place.getY(i)];
    if (name === "cloth" && y > TUCKED.from) {
      const keep = 1 - TUCKED.by * eased(TUCKED.from, TUCKED.to, y);
      place.setX(i, x * keep);
      place.setZ(i, place.getZ(i) * keep);
    }
    if (name === "knit" && Math.abs(x) < TUCKED.wide) over *= eased(TUCKED.hem, TUCKED.full, y);
    stuff.set([...(STUFF[name] ?? [0.8, 0, 0]), over], i * 4);
  });
  geometry.setAttribute("tint", new BufferAttribute(tint, 3));
  geometry.setAttribute("stuff", new BufferAttribute(stuff, 4));
};

const [hipsAt, headAt, footAt, ballAt] = Array.from({ length: 4 }, () => new Vector3());

/** The meshes of a person, which follow their bones. */
export class PersonView {
  readonly group = new Group();
  /** 0 is gone, 1 is there. */
  fade = 1;
  /** Whether they are inside the paper world, where its own lamp shines on them. */
  paper = 0;
  private readonly own: { uBones: { value: Float32Array }; uFace: { value: number[] }; uLook: { value: number[] }; uCube: { value: Vector3[] }; uHeights: { value: Vector3 }; uFade: { value: number }; uPaper: { value: number } };
  private readonly cube: Cube = new Float32Array(18);

  constructor(
    pack: Pack<PeopleAbout>,
    readonly person: Person,
    private readonly lighting: LightOnThem,
    /** The lamp over the paper world. Without one, the sun shines on them without a window around it and without shadows. */
    key: KeyLight | null,
    taps: number,
  ) {
    this.own = {
      uBones: { value: person.figure.rows },
      uFace: { value: [0, 0, 0, 0] },
      uLook: { value: [0, 0] },
      uCube: { value: Array.from({ length: 18 }, () => new Vector3()) },
      uHeights: { value: new Vector3(0.15, 0.9, 1.5) },
      uFade: { value: 1 },
      uPaper: { value: 0 },
    };
    const uniforms = { ...lighting.uniforms, ...key?.uniforms, ...this.own };
    const shadow = key && shadowMaterial(uniforms);
    for (const name of KINDS) {
      if (!pack.has(`${name}/place`)) continue;
      const geometry = pack.geometry(name);
      geometry.setAttribute("bone", pack.attribute(`${name}/bone`));
      geometry.setAttribute("weight", new BufferAttribute(pack.whole(`${name}/weight`), 4, true));
      geometry.setAttribute("shade", pack.attribute(`${name}/light`));
      colour(geometry, pack.whole(`${name}/color`), palette(pack.about), pack.has(`${name}/dye`) ? pack.numbers(`${name}/dye`) : undefined);
      if (name === "face") for (const [to, from] of [["shut", "shut"], ["smile", "smile"], ["wide", "open"], ["part", "part"]]) geometry.setAttribute(to, pack.attribute(`face/${from}`));
      if (name === "hair") for (const key of ["flow", "strand"]) geometry.setAttribute(key, pack.attribute(`hair/${key}`));
      const mesh = new Mesh(geometry, peopleMaterial(uniforms, name, taps, !key));
      mesh.frustumCulled = false;
      // Their bones move in the shader, where a line of sight does not find them.
      if (!key) mesh.raycast = () => {};
      this.group.add(mesh);
      if (!shadow) continue;
      const dark = new Mesh(geometry, shadow);
      dark.frustumCulled = false;
      dark.layers.set(SHADOWS);
      dark.layers.enable(PAPER_SHADOWS);
      this.group.add(dark);
    }
  }

  /** Brings the light and the face up to date. */
  update() {
    const { person, own, lighting, cube } = this;
    const { shut, smile, open, brow, left, down } = person.face;
    own.uFace.value = [shut, smile.value, open, brow.value];
    own.uLook.value = [left, down];
    own.uFade.value = this.fade;
    own.uPaper.value = this.paper;
    this.group.visible = this.fade > 0.01;
    const { place, at } = person.figure;
    // They may be drawn somewhere else and much smaller than they think they are.
    const { matrixWorld } = this.group;
    this.group.updateWorldMatrix(true, false);
    const size = matrixWorld.getMaxScaleOnAxis();
    const hips = hipsAt.copy(place[at.hips]).applyMatrix4(matrixWorld);
    const head = headAt.copy(place[at.head]).applyMatrix4(matrixWorld);
    const foot = footAt.set(person.x, person.ground + person.lift, person.z).applyMatrix4(matrixWorld).y;
    const low = Math.min(hips.y - 0.3 * size, foot + 0.15 * size);
    const heights = [low, hips.y + 0.12 * size, head.y + 0.05 * size];
    own.uHeights.value.set(heights[0], heights[1], heights[2]);
    heights.forEach((y, i) => {
      lighting.cubeAt(i === 2 ? head.x : hips.x, y, i === 2 ? head.z : hips.z, cube);
      for (let side = 0; side < 6; side++) own.uCube.value[i * 6 + side].fromArray(cube, side * 3);
    });
  }

  /** The balls that stand in for them when they shade the floor and the furniture. */
  balls(out: { set(x: number, y: number, z: number, r: number): void }[], from: number) {
    const { place, at } = this.person.figure;
    const size = this.group.matrixWorld.getMaxScaleOnAxis();
    let n = from;
    const put = (name: string, r: number, up = 0) => {
      const p = ballAt.copy(place[at[name]]);
      p.y += up;
      p.applyMatrix4(this.group.matrixWorld);
      out[n++]?.set(p.x, p.y, p.z, r * size * this.fade);
    };
    for (const side of ["L", "R"]) {
      put(`toe${side}`, 0.062, 0.02);
      put(`foot${side}`, 0.062);
      put(`shin${side}`, 0.075);
      put(`hand${side}`, 0.045);
    }
    put("hips", 0.155);
    return n;
  }
}
