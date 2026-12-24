import {
  Color,
  DataTexture,
  DepthTexture,
  HalfFloatType,
  LessEqualCompare,
  LinearFilter,
  Mesh,
  Matrix4,
  NearestFilter,
  NoBlending,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type Texture,
  type WebGLRenderer,
} from "three";
import { BALLS, SPOTS } from "./glsl";
import { FIRST_LOOK, type Look } from "@/constants/looks";
import { LAMPS, lampColour, LIGHTS, skyAt, type LampName, type LightName, type Sky } from "./hours";
import { clamp } from "./numbers";
import { lightFor } from "./tones";
import type { RoomPack } from "./types";

/** Six colours: the light that arrives from the right, the left, above, below, the front and the back. */
export type Cube = Float32Array;

const cubeSize = 18;

/** Everything that light does in the room: the baked lights mixed for the hour, the sun, and the lamps. */
export class Lighting {
  hour = 0;
  readonly lamps: Record<LampName, number> = { pendant: 0, stand: 0, desk: 0, screens: 0.25, sign: 0, hall: 0 };
  sky: Sky;
  readonly map: WebGLRenderTarget;
  readonly shade: { still: WebGLRenderTarget; people: WebGLRenderTarget; camera: OrthographicCamera };
  private readonly mixer: { scene: Scene; camera: OrthographicCamera; material: ShaderMaterial };
  private readonly weights: Vector3[] = LIGHTS.map(() => new Vector3());
  private readonly cubes: Float32Array[];
  private readonly grid: RoomPack["about"]["grid"];
  private stale = true;
  /** Shared by every material. */
  readonly uniforms;

  constructor(pack: RoomPack, lights: Record<string, Texture>, lattice: Texture, size: number) {
    const { about } = pack;
    const [wide, high] = about.map;
    this.map = new WebGLRenderTarget(wide, high, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, generateMipmaps: false });
    const most = LIGHTS.map((name) => about.lights[name] ?? 1);
    const dark = new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    dark.needsUpdate = true;
    const material = new ShaderMaterial({
      uniforms: {
        uWeight: { value: this.weights },
        uMost: { value: most },
        uFine: { value: about.fine },
        ...Object.fromEntries(LIGHTS.map((name, i) => [`uMap${i}`, { value: lights[name] ?? dark }])),
      },
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform vec3 uWeight[${LIGHTS.length}];
        uniform float uMost[${LIGHTS.length}];
        uniform float uFine;
        ${LIGHTS.map((_, i) => `uniform sampler2D uMap${i};`).join("\n")}
        // Light is stored by its number of doublings.
        vec3 open(vec3 kept, float most) { return (exp2(kept * log2(1.0 + uFine * most)) - 1.0) / uFine; }
        void main() {
          vec3 light = vec3(0.0);
          ${LIGHTS.map((_, i) => `if (uWeight[${i}].x + uWeight[${i}].y + uWeight[${i}].z > 0.0005) light += uWeight[${i}] * open(texture2D(uMap${i}, vUv).rgb, uMost[${i}]);`).join("\n")}
          gl_FragColor = vec4(light, 1.0);
        }
      `,
      depthTest: false,
      depthWrite: false,
      blending: NoBlending,
    });
    const scene = new Scene();
    const sheet = new Mesh(new PlaneGeometry(2, 2), material);
    sheet.frustumCulled = false;
    scene.add(sheet);
    this.mixer = { scene, camera: new OrthographicCamera(-1, 1, 1, -1, 0, 1), material };

    const { window: opening } = about;
    const target = () => {
      const depth = new DepthTexture(size, size);
      depth.compareFunction = LessEqualCompare;
      depth.minFilter = depth.magFilter = LinearFilter;
      return new WebGLRenderTarget(size, size, { depthTexture: depth, minFilter: NearestFilter, magFilter: NearestFilter });
    };
    this.shade = { still: target(), people: target(), camera: new OrthographicCamera(-1, 1, 1, -1, 0, 12) };
    this.sky = skyAt(0, this.lamps);

    // The cubes, from how they are stored to light.
    this.grid = about.grid;
    const kept = pack.whole("cubes");
    const each = this.grid.count[0] * this.grid.count[1] * this.grid.count[2] * cubeSize;
    this.cubes = LIGHTS.map((name) => {
      const at = this.grid.lights.indexOf(name);
      const out = new Float32Array(each);
      if (at < 0) return out;
      const scale = Math.log2(1 + about.fine * about.lights[name]);
      for (let i = 0; i < each; i++) out[i] = (2 ** ((kept[at * each + i] / 255) * scale) - 1) / about.fine;
      return out;
    });

    const { places } = about;
    this.uniforms = {
      uLight: { value: this.map.texture },
      uMapSize: { value: new Vector2(wide, high) },
      uWay: { value: new Vector3(1, -0.6, -0.3).normalize() },
      uSun: { value: new Vector3() },
      uLattice: { value: lattice },
      uOpening: { value: new Vector4(opening.middle, opening.sill, opening.wide, opening.high) },
      uPlanes: { value: new Vector2(-3, -3 - opening.deep + 0.055) },
      uShadeStill: { value: this.shade.still.depthTexture },
      uShadePeople: { value: this.shade.people.depthTexture },
      uShadeMatrix: { value: new Matrix4() },
      uShadeTexel: { value: 1 / size },
      uWindowLight: { value: new Vector3() },
      uSpot: {
        value: [
          new Vector4(places.pendant.x, places.pendant.y + 0.06, places.pendant.z, 0.045),
          new Vector4(0.93, 1.42, -2.1, 0.1),
          new Vector4(-1.3474, 1.262, -2.2097, 0.03),
          new Vector4(places.sign.x, places.sign.y, -2.4, 0.5),
        ].slice(0, SPOTS),
      },
      uSpotLight: { value: Array.from({ length: SPOTS }, () => new Vector3()) },
      uRoom: { value: Array.from({ length: 6 }, () => new Vector3()) },
      uBall: { value: Array.from({ length: BALLS }, () => new Vector4()) },
      uBalls: { value: 0 },
      /** How bright each lamp is, for what glows: pendant, standing lamp, desk lamp, sign. */
      uGlow: { value: new Vector4() },
      uTime: { value: 0 },
      uFlip: { value: 1 },
      uCut: { value: new Color(1, 1, 1) },
      uPage: { value: new Color() },
    };
    this.set({});
  }

  /** The look of the site, which decides the colour behind the room. */
  look: Look = FIRST_LOOK;

  /** Changes the hour or a lamp. */
  set({ hour, ...lamps }: { hour?: number } & Partial<Record<LampName, number>>) {
    if (hour !== undefined) this.hour = clamp(hour);
    for (const name of LAMPS) if (lamps[name] !== undefined) this.lamps[name] = lamps[name];
    const sky = skyAt(this.hour, this.lamps, this.look);
    this.sky = sky;
    LIGHTS.forEach((name, i) => this.weights[i].set(sky.weights[name].r, sky.weights[name].g, sky.weights[name].b));
    const u = this.uniforms;
    const vector = (target: Vector3, { r, g, b }: Color, by = 1) => target.set(r * by, g * by, b * by);
    u.uWay.value.copy(sky.way);
    vector(u.uSun.value, sky.sun);
    vector(u.uWindowLight.value, sky.window);
    const [pendant, stand, desk, sign] = u.uSpotLight.value;
    vector(pendant, lampColour.pendant, 2.5 * this.lamps.pendant);
    vector(stand, lampColour.stand, 2.5 * this.lamps.stand);
    vector(desk, lampColour.desk, 1.25 * this.lamps.desk);
    vector(sign, lampColour.sign, 0.25 * this.lamps.sign);
    u.uGlow.value.set(this.lamps.pendant, this.lamps.stand, this.lamps.desk, this.lamps.sign);
    const day = 1 - clamp((this.hour - 0.3) / 0.5);
    u.uCut.value.set("#fff0d2").multiplyScalar(0.09 + 0.7 * day);
    // The picture is exposed and printed at the end, so the colour of the page has to be put in the other way round.
    lightFor(sky.ground, u.uPage.value).multiplyScalar(1 / sky.exposure);
    this.cubeAt(0, 1.0, 0, room);
    u.uRoom.value.forEach((side, i) => side.fromArray(room, i * 3));
    this.stale = true;
  }

  get hasSun() {
    return this.sky.sun.r > 0.01;
  }

  /** Mixes the light map, if something has changed. */
  mix(renderer: WebGLRenderer) {
    if (!this.stale) return;
    this.stale = false;
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(this.map);
    renderer.render(this.mixer.scene, this.mixer.camera);
    renderer.setRenderTarget(before);
  }

  /** Points the camera of the sun's shadows through the window. Returns whether it has moved. */
  aimShade() {
    const { camera } = this.shade;
    const opening = this.uniforms.uOpening.value;
    const way = this.sky.way;
    const middle = spot.set(this.uniforms.uPlanes.value.x, opening.y + opening.w / 2, opening.x);
    camera.position.copy(middle).addScaledVector(way, -1);
    camera.lookAt(middle);
    camera.updateMatrixWorld();
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    // Just wide enough for the whole opening.
    let [w, h] = [0, 0];
    for (const z of [-1, 1])
      for (const y of [-1, 1]) {
        spot.set(this.uniforms.uPlanes.value.x, opening.y + opening.w / 2 + (y * opening.w) / 2, opening.x + (z * opening.z) / 2).applyMatrix4(camera.matrixWorldInverse);
        w = Math.max(w, Math.abs(spot.x));
        h = Math.max(h, Math.abs(spot.y));
      }
    Object.assign(camera, { left: -w * 1.02, right: w * 1.02, top: h * 1.02, bottom: -h * 1.02, near: 0.4, far: 9 });
    camera.updateProjectionMatrix();
    next.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const { value } = this.uniforms.uShadeMatrix;
    const moved = !next.equals(value);
    value.copy(next);
    return moved;
  }

  /** The light at a place, from six sides. A lamp can be left out for what it hangs in. */
  cubeAt(x: number, y: number, z: number, out: Cube, without?: LightName) {
    const { low, high, count } = this.grid;
    const place = [x, y, z].map((value, i) => clamp((value - low[i]) / (high[i] - low[i])) * (count[i] - 1));
    const base = place.map((value, i) => Math.min(Math.floor(value), count[i] - 2));
    const part = place.map((value, i) => value - base[i]);
    out.fill(0);
    for (let corner = 0; corner < 8; corner++) {
      const [i, j, k] = [corner & 1, (corner >> 1) & 1, corner >> 2];
      const share = (i ? part[0] : 1 - part[0]) * (j ? part[1] : 1 - part[1]) * (k ? part[2] : 1 - part[2]);
      if (share < 1e-4) continue;
      const at = (((base[0] + i) * count[1] + base[1] + j) * count[2] + base[2] + k) * cubeSize;
      this.cubes.forEach((cubes, light) => {
        const weight = this.weights[light];
        if (LIGHTS[light] === without) return;
        if (weight.x + weight.y + weight.z < 0.0005) return;
        for (let side = 0; side < cubeSize; side += 3) {
          out[side] += cubes[at + side] * weight.x * share;
          out[side + 1] += cubes[at + side + 1] * weight.y * share;
          out[side + 2] += cubes[at + side + 2] * weight.z * share;
        }
      });
    }
    return out;
  }

  dispose() {
    this.map.dispose();
    this.shade.still.dispose();
    this.shade.people.dispose();
    this.mixer.material.dispose();
  }
}

const spot = new Vector3();
const next = new Matrix4();
const room: Cube = new Float32Array(cubeSize);

export type LightingUniforms = Lighting["uniforms"];
export type { LightName };
