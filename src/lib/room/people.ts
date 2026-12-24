import { BufferAttribute, Color, DoubleSide, Group, Mesh, ShaderMaterial, Vector3, type BufferGeometry, type IUniform } from "three";
import type { BoneNote } from "./figure";
import { common, shine, sunlight } from "./glsl";
import type { Cube, Lighting } from "./lighting";
import { keyLight, PAPER_SHADOWS, type KeyLight } from "./paper";
import type { Pack } from "./pack";
import type { Person } from "./person";

export interface PeopleAbout {
  colours: Record<string, string>;
  bones: BoneNote[];
}

/** What a part of a person is made of: how rough it is, how much it scatters light like skin, and how much it shines like cloth. */
const STUFF: Record<string, [rough: number, skin: number, cloth: number]> = {
  skin: [0.52, 1, 0],
  hair: [0.42, 0, 0.35],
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
  mouth: [0.5, 0, 0],
};

export const palette = (about: PeopleAbout) => Object.entries(about.colours);

/** How far in front of itself a garment is drawn, in metres, so that what is worn under it does not come through when somebody sits down or bends. */
const OVER: Record<string, number> = { jacket: 0.022, button: 0.028, knit: 0.006, zip: 0.009 };

const BONES = 64;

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
  #endif

  void main() {
    vec3 place = position;
    #ifdef FACE
      place += shut * uFace.x + smile * uFace.y + wide * uFace.z;
      if (part > 0.5 && part < 2.5) place.y += uFace.w * 0.006;
    #endif
    ivec4 b = ivec4(bone + 0.5) * 3;
    mat3x4 m = mat3x4(uBones[b.x], uBones[b.x + 1], uBones[b.x + 2]) * weight.x
      + mat3x4(uBones[b.y], uBones[b.y + 1], uBones[b.y + 2]) * weight.y
      + mat3x4(uBones[b.z], uBones[b.z + 1], uBones[b.z + 2]) * weight.z
      + mat3x4(uBones[b.w], uBones[b.w + 1], uBones[b.w + 2]) * weight.w;
    vec4 world = modelMatrix * vec4(vec4(place, 1.0) * m, 1.0);
    vPlace = world.xyz * vec3(1.0, uFlip, 1.0);
    vNormal = mat3(modelMatrix) * (vec4(normal, 0.0) * m) * vec3(1.0, uFlip, 1.0);
    vRest = position;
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
  uniform vec3 uCube[18];
  uniform vec3 uHeights;
  uniform float uFade;
  ${common}
  ${sunlight}
  ${shine}
  ${keyLight}
  uniform float uPaper;

  vec3 sides(vec3 n, int at) {
    vec3 s = n * n;
    return s.x * (n.x > 0.0 ? uCube[at] : uCube[at + 1]) + s.y * (n.y > 0.0 ? uCube[at + 2] : uCube[at + 3]) + s.z * (n.z > 0.0 ? uCube[at + 4] : uCube[at + 5]);
  }
  /** The light from one side, at the height of this point: from the feet, the waist and the head. */
  vec3 aroundHere(vec3 n) {
    float low = clamp((vPlace.y - uHeights.x) / max(uHeights.y - uHeights.x, 0.01), 0.0, 1.0);
    float high = clamp((vPlace.y - uHeights.y) / max(uHeights.z - uHeights.y, 0.01), 0.0, 1.0);
    return mix(mix(sides(n, 0), sides(n, 6), low), sides(n, 12), high);
  }

  void main() {
    if (uFade < 1.0 && dapple(gl_FragCoord.xy) > uFade) discard;
    vec3 n = normalize(vNormal);
    vec3 v = normalize(EYE - vPlace);
    float rough = vStuff.x;
    float skin = vStuff.y;
    float cloth = vStuff.z;
    vec3 base = vTint;
    #ifdef KNIT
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
    color += shineOn(vPlace, n, v, base, rough, 0.0, light) * mix(1.0, 0.35, cloth) * smoothstep(0.1, 0.6, vShade);
    // The fluff of cloth and the edge of skin catch the light from behind.
    float edge = pow(1.0 - max(dot(n, v), 0.0), 3.2);
    vec3 behind = aroundHere(normalize(n - v * 0.6));
    color += edge * behind * mix(vec3(0.16), base, cloth * 0.6) * (0.35 + 0.65 * cloth + 0.25 * skin) * vShade;
    gl_FragColor = vec4(color, 1.0);
  }
`;

export const peopleMaterial = (uniforms: Record<string, IUniform>, face: boolean, taps: number) =>
  new ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms, defines: { TAPS: taps, ...(face ? { FACE: 1 } : {}) } });

/** Draws only how far away a person is, for their shadow. */
const shadowMaterial = (uniforms: Record<string, IUniform>) =>
  new ShaderMaterial({ vertexShader: vertex, fragmentShader: "void main() { gl_FragColor = vec4(1.0); }", uniforms, defines: { DARK: 1 }, colorWrite: false, side: DoubleSide });

/** Turns the colour that each point names into a colour, and into what it is made of. */
const colour = (geometry: BufferGeometry, which: Uint8Array | Uint16Array, entries: [string, string][]) => {
  const colours = entries.map(([, value]) => new Color(value));
  const tint = new Float32Array(which.length * 3);
  const stuff = new Float32Array(which.length * 4);
  which.forEach((n, i) => {
    colours[n].toArray(tint, i * 3);
    const [name] = entries[n];
    stuff.set([...(STUFF[name] ?? [0.8, 0, 0]), OVER[name] ?? 0], i * 4);
  });
  geometry.setAttribute("tint", new BufferAttribute(tint, 3));
  geometry.setAttribute("stuff", new BufferAttribute(stuff, 4));
};

const [hipsAt, headAt, footAt, ballAt] = Array.from({ length: 4 }, () => new Vector3());

/** The layer of what throws the shadows that change with every picture. */
export const SHADOWS = 3;

/** The meshes of a person, which follow their bones. */
export class PersonView {
  readonly group = new Group();
  /** 0 is gone, 1 is there. */
  fade = 1;
  /** Whether they are inside the paper world, where its own lamp shines on them. */
  paper = 0;
  private readonly own: { uBones: { value: Float32Array }; uFace: { value: number[] }; uCube: { value: Vector3[] }; uHeights: { value: Vector3 }; uFade: { value: number }; uPaper: { value: number } };
  private readonly cube: Cube = new Float32Array(18);

  constructor(
    pack: Pack<PeopleAbout>,
    readonly person: Person,
    private readonly lighting: Lighting,
    key: KeyLight,
    taps: number,
  ) {
    this.own = {
      uBones: { value: person.figure.rows },
      uFace: { value: [0, 0, 0, 0] },
      uCube: { value: Array.from({ length: 18 }, () => new Vector3()) },
      uHeights: { value: new Vector3(0.15, 0.9, 1.5) },
      uFade: { value: 1 },
      uPaper: { value: 0 },
    };
    const uniforms = { ...lighting.uniforms, ...key.uniforms, ...this.own };
    const shadow = shadowMaterial(uniforms);
    for (const name of ["body", "face"]) {
      const geometry = pack.geometry(name);
      geometry.setAttribute("bone", pack.attribute(`${name}/bone`));
      geometry.setAttribute("weight", new BufferAttribute(pack.whole(`${name}/weight`), 4, true));
      geometry.setAttribute("shade", pack.attribute(`${name}/light`));
      colour(geometry, pack.whole(`${name}/color`), palette(pack.about));
      if (name === "face") {
        geometry.setAttribute("shut", pack.attribute("face/shut"));
        geometry.setAttribute("smile", pack.attribute("face/smile"));
        geometry.setAttribute("wide", pack.attribute("face/open"));
        geometry.setAttribute("part", pack.attribute("face/part"));
      }
      const mesh = new Mesh(geometry, peopleMaterial(uniforms, name === "face", taps));
      mesh.frustumCulled = false;
      this.group.add(mesh);
      if (name === "body") {
        const dark = new Mesh(geometry, shadow);
        dark.frustumCulled = false;
        dark.layers.set(SHADOWS);
        dark.layers.enable(PAPER_SHADOWS);
        this.group.add(dark);
      }
    }
  }

  /** Brings the light and the face up to date. */
  update() {
    const { person, own, lighting, cube } = this;
    const { shut, smile, open, brow } = person.face;
    own.uFace.value = [shut, smile.value, open, brow.value];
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
