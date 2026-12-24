import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DataArrayTexture,
  DataTexture,
  DoubleSide,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  NoColorSpace,
  PlaneGeometry,
  RepeatWrapping,
  ShaderMaterial,
  SRGBColorSpace,
  Texture,
  Vector3,
  Vector4,
  type IUniform,
  type WebGLRenderer,
} from "three";
import { air } from "./air";
import { common } from "./glsl";
import type { Cube, Lighting } from "./lighting";
import { outside } from "./outside";
import { SHADOWS } from "./layers";
import { cubeUniform, glassMaterial, paint, surfaceMaterial } from "./surface";
import type { RoomPack, Triple } from "./types";

/** The groups that can be hidden, so that one can look into the room from outside. */
export const WALLS = ["left", "back", "right", "front", "ceiling"] as const;
export type Wall = (typeof WALLS)[number];

export interface Files {
  pack: RoomPack;
  lights: Record<string, Texture>;
  lattice: Texture;
  sheets: DataArrayTexture;
  floor: Texture;
  rug: Texture;
}

const image = async (href: string, signal?: AbortSignal) => {
  const reply = await fetch(href, { signal });
  if (!reply.ok) throw new Error(`${href}: ${reply.status}`);
  return createImageBitmap(await reply.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
};

/** A picture as a texture. The first row of the picture is the first row of the texture. */
const texture = (source: ImageBitmap, options: { colour?: boolean; mips?: boolean; repeat?: boolean } = {}) => {
  const out = new Texture(source);
  out.flipY = false;
  out.colorSpace = options.colour ? SRGBColorSpace : NoColorSpace;
  out.generateMipmaps = Boolean(options.mips);
  out.minFilter = options.mips ? LinearMipmapLinearFilter : LinearFilter;
  out.magFilter = LinearFilter;
  if (options.repeat) out.wrapS = out.wrapT = RepeatWrapping;
  if (options.mips) out.anisotropy = 8;
  out.needsUpdate = true;
  return out;
};

const LAYERS = 12;

/** Cuts a tall picture into the layers of one texture. */
const layers = (source: ImageBitmap) => {
  const size = source.width;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = source.height;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (!pen) throw new Error("no canvas");
  pen.drawImage(source, 0, 0);
  const data = new Uint8Array(pen.getImageData(0, 0, size, source.height).data.buffer);
  const out = new DataArrayTexture(data, size, size, LAYERS);
  out.minFilter = LinearMipmapLinearFilter;
  out.magFilter = LinearFilter;
  out.wrapS = out.wrapT = RepeatWrapping;
  out.generateMipmaps = true;
  out.anisotropy = 4;
  out.colorSpace = NoColorSpace;
  out.needsUpdate = true;
  return out;
};

/** Loads what the room is made of. `load` reads the pack. */
export const loadFiles = async (base: string, load: (href: string) => Promise<RoomPack>, names: readonly string[], done: () => void, signal?: AbortSignal): Promise<Files> => {
  const step = <T>(work: Promise<T>) => work.then((value) => (done(), value));
  const [pack, lattice, sheets, floor, rug, ...lights] = await Promise.all([
    step(load(`${base}/room.bin`)),
    step(image(`${base}/window.webp`, signal)),
    step(image(`${base}/sheets.webp`, signal)),
    step(image(`${base}/floor.webp`, signal)),
    step(image(`${base}/rug.webp`, signal)),
    ...names.map((name) => step(image(`${base}/light-${name}.webp`, signal))),
  ]);
  return {
    pack,
    lattice: texture(lattice, { mips: true }),
    sheets: layers(sheets),
    floor: texture(floor, { colour: true, mips: true, repeat: true }),
    rug: texture(rug, { colour: true, mips: true }),
    lights: Object.fromEntries(names.map((name, i) => [name, texture(lights[i])])),
  };
};

/** The place on the light map where the light of a point is kept. scripts/room/finish.py put it there. */
const spotOf = (index: number, wide: number): [number, number] => {
  const size = 64;
  const block = Math.floor(index / (size * size));
  let t = index % (size * size);
  let [x, y] = [0, 0];
  for (let s = 1; s < size; s *= 2) {
    const rx = 1 & (t >> 1);
    const ry = 1 & (t ^ rx);
    if (ry === 0) {
      if (rx === 1) [x, y] = [s - 1 - x, s - 1 - y];
      [x, y] = [y, x];
    }
    x += s * rx;
    y += s * ry;
    t >>= 2;
  }
  const across = wide / size;
  return [x + (block % across) * size, y + wide + Math.floor(block / across) * size];
};

const run = (from: BufferGeometry, first: number, count: number) => {
  const out = new BufferGeometry();
  for (const [name, attribute] of Object.entries(from.attributes)) out.setAttribute(name, attribute);
  out.setIndex(from.index);
  out.setDrawRange(first, count);
  return out;
};

export interface Look {
  taps: number;
  mirror: boolean;
}

/** A screen or a picture: a rounded sheet with something drawn on it, which can shine by itself. */
export class Panel {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  readonly wide: number;
  readonly high: number;

  constructor({ corner, right, up, front }: { corner: Triple; right: Triple; up: Triple; front: Triple }, uniforms: Record<string, IUniform>, round = 0.02) {
    const [r, u, f] = [new Vector3(...right), new Vector3(...up), new Vector3(...front)];
    this.wide = r.length();
    this.high = u.length();
    const geometry = new BufferGeometry();
    const p = [new Vector3(...corner), new Vector3(...corner).add(r), new Vector3(...corner).add(r).add(u), new Vector3(...corner).add(u)];
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(p.flatMap((v) => v.addScaledVector(f, 0.0004).toArray())), 3));
    // The corner is the one at the top left, and "up" goes down from it, as the screens of the home page have it.
    geometry.setAttribute("uv", new BufferAttribute(new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]), 2));
    const facing = new Vector3().crossVectors(r, u).dot(f) > 0;
    geometry.setIndex(facing ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]);
    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        uniforms: {
          ...uniforms,
          uFront: { value: f },
          uPicture: { value: null },
          uOn: { value: 1 },
          uShape: { value: [this.wide, this.high, Math.min(this.wide, this.high) * round] },
        },
        vertexShader: "varying vec2 vUv; varying vec3 vPlace; varying vec3 vNormal; uniform vec3 uFront; uniform float uFlip; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vPlace = w.xyz * vec3(1.0, uFlip, 1.0); vNormal = mat3(modelMatrix) * uFront * vec3(1.0, uFlip, 1.0); gl_Position = projectionMatrix * viewMatrix * w; }",
        fragmentShader: /* glsl */ `
          varying vec2 vUv;
          varying vec3 vPlace;
          varying vec3 vNormal;
          uniform sampler2D uPicture;
          uniform float uOn;
          uniform vec3 uShape;
          uniform vec3 uRoom[6];
          ${common}
          void main() {
            vec2 at = abs(vUv - 0.5) * uShape.xy;
            vec2 q = at - uShape.xy * 0.5 + uShape.z;
            if (length(max(q, 0.0)) - uShape.z > 0.0) discard;
            vec3 n = normalize(vNormal);
            vec3 v = normalize(EYE - vPlace);
            vec3 r = reflect(-v, n);
            vec3 s = r * r;
            vec3 room = s.x * (r.x > 0.0 ? uRoom[0] : uRoom[1]) + s.y * (r.y > 0.0 ? uRoom[2] : uRoom[3]) + s.z * (r.z > 0.0 ? uRoom[4] : uRoom[5]);
            float f = 0.02 + 0.3 * pow(1.0 - max(dot(n, v), 0.0), 4.0);
            vec3 picture = texture2D(uPicture, vUv).rgb;
            gl_FragColor = vec4(picture * uOn + room * f + 0.004, 1.0);
          }
        `,
      }),
    );
    this.mesh.frustumCulled = false;
  }

  show(picture: Texture | null, on = 1) {
    this.mesh.material.uniforms.uPicture.value = picture;
    this.mesh.material.uniforms.uOn.value = on;
  }
}

/** A canvas that is drawn on and shown on a panel. */
export const canvasTexture = (canvas: HTMLCanvasElement) => {
  const out = new CanvasTexture(canvas);
  out.colorSpace = SRGBColorSpace;
  out.generateMipmaps = true;
  out.minFilter = LinearMipmapLinearFilter;
  out.anisotropy = 8;
  return out;
};

/** Something in the room that moves as one piece: it turns about its own point. */
export interface Mover {
  /** Turns and moves about the point where it is fixed. */
  pivot: Group;
  mesh: Mesh<BufferGeometry, ShaderMaterial>;
  cube: { value: Vector3[] };
}

/** The room and everything in it that does not think. */
export class Interior {
  readonly root = new Group();
  readonly groups = new Map<string, Group>();
  readonly movers: Record<string, Mover> = {};
  readonly panels: Record<string, Panel> = {};
  readonly view: ReturnType<typeof outside>;
  /** What is not seen in the floor, because it is the floor. */
  readonly floors: Mesh[] = [];
  readonly ground: Mesh;
  private readonly shadow = new MeshBasicMaterial({ colorWrite: false, side: DoubleSide });
  private readonly cube: Cube = new Float32Array(18);
  readonly own;

  constructor(
    readonly files: Files,
    private readonly lighting: Lighting,
    prints: Texture,
    private readonly look: Look,
  ) {
    const { pack } = files;
    const { about } = pack;
    this.own = {
      uSheets: { value: files.sheets },
      uChips: { value: files.floor },
      uRug: { value: files.rug },
      uPrints: { value: prints },
      uRound: { value: new Vector3(about.places.table.x, about.places.table.z, 0) },
      uMirror: { value: null as Texture | null },
      uView: { value: [1, 1] },
      uDoorway: { value: new Vector4(about.places.door.x, about.places.door.width / 2, about.places.door.height, -2.5) },
    };
    const uniforms = { ...lighting.uniforms, ...this.own };
    const { taps, mirror } = look;

    // ------------------------------------------------ the big surfaces, which are lit by the map
    const big = pack.geometry("big");
    big.setAttribute("uv", pack.attribute("big/uv"));
    big.setAttribute("light", pack.attribute("big/light"));
    big.setAttribute("ground", new BufferAttribute(Float32Array.from(pack.whole("big/ground")), 1));
    paint(big, pack.whole("big/tone"), about.palette);
    const flat = {
      plain: surfaceMaterial(uniforms, { lit: "map", pattern: true, people: true, taps }),
      floor: surfaceMaterial(uniforms, { lit: "map", kind: "floor", people: true, mirror, taps }),
      print: surfaceMaterial(uniforms, { lit: "map", kind: "print", taps }),
    };
    const behind = {
      plain: surfaceMaterial(uniforms, { lit: "map", pattern: true, behind: true, taps: 1 }),
      small: surfaceMaterial(uniforms, { lit: "points", pattern: true, behind: true, taps: 1 }),
    };
    for (const [group, kind, first, count] of about.big) {
      const mesh = new Mesh(run(big, first, count), group === "landing" ? behind.plain : flat[kind]);
      mesh.frustumCulled = false;
      if (kind === "floor") this.floors.push(mesh);
      this.group(group).add(mesh);
      this.castsStill(mesh, group);
    }

    // ------------------------------------------------ the small things, which are lit at their points
    const small = surfaceMaterial(uniforms, { lit: "points", pattern: true, people: true, taps });
    const glass = glassMaterial(uniforms);
    about.smallParts.forEach(({ first, count }, part) => {
      const geometry = takeDown(pack.geometry(`small${part}`));
      geometry.setAttribute("uv", pack.attribute(`small${part}/uv`));
      geometry.setAttribute("texel", texels(first, count, about.map[0]));
      paint(geometry, pack.whole(`small${part}/tone`), about.palette);
      for (const [group, kind, start, length, of] of about.small) {
        if (of !== part) continue;
        const mesh = new Mesh(run(geometry, start, length), kind === "glass" ? glass : group === "landing" ? behind.small : small);
        mesh.frustumCulled = false;
        if (kind === "glass") mesh.renderOrder = 2;
        this.group(group).add(mesh);
        if (kind !== "glass") this.castsStill(mesh, group);
      }
    });

    // ------------------------------------------------ the ceiling
    const top = pack.geometry("ceiling");
    top.setAttribute("texel", texels(about.ceiling.first, about.ceiling.count, about.map[0]));
    const ceiling = about.palette.findIndex(({ name }) => name === "ceiling");
    paint(top, new Uint8Array(about.ceiling.count).fill(Math.max(0, ceiling)), about.palette);
    const cover = new Mesh(top, surfaceMaterial(uniforms, { lit: "points", taps: 1 }));
    cover.frustumCulled = false;
    this.group("ceiling").add(cover);

    // ------------------------------------------------ what moves
    for (const [name, { at }] of Object.entries(about.moves)) {
      if (!pack.has(`${name}/place`)) continue;
      const geometry = pack.geometry(name);
      geometry.setAttribute("uv", pack.attribute(`${name}/uv`));
      geometry.setAttribute("shade", pack.attribute(`${name}/shade`));
      paint(geometry, pack.whole(`${name}/tone`), about.palette);
      geometry.applyMatrix4(new Matrix4().makeTranslation(-at[0], -at[1], -at[2]));
      // The globe stands on a shelf, and goes with its wall.
      this.mover(name, geometry, at, { door: "door", pendant: "pendant", globe: "right" }[name] ?? "core");
    }

    // ------------------------------------------------ screens
    for (const [name, sheet] of Object.entries(about.screens)) {
      const panel = new Panel(sheet, uniforms);
      this.panels[name] = panel;
      const mover = this.movers[name];
      if (mover) {
        panel.mesh.position.set(...about.moves[name].at).negate();
        mover.pivot.add(panel.mesh);
      } else this.group("core").add(panel.mesh);
    }

    // The shadow of the whole room on the ground of the page.
    const ground = new Mesh(new PlaneGeometry(26, 26).rotateX(-Math.PI / 2), groundMaterial(uniforms));
    ground.position.set(0, -0.16, 0);
    ground.renderOrder = -1;
    this.ground = ground;
    this.root.add(ground);

    this.root.add(air(uniforms));

    this.view = outside(about, lighting);
    this.group("left").add(this.view.mesh);
  }

  private get uniforms() {
    return { ...this.lighting.uniforms, ...this.own };
  }

  group(name: string) {
    let group = this.groups.get(name);
    if (!group) {
      group = new Group();
      this.groups.set(name, group);
      this.root.add(group);
    }
    return group;
  }

  /** Adds a piece that moves. Its shape is given around its own turning point. */
  mover(name: string, geometry: BufferGeometry, at: Triple, group = "core"): Mover {
    const cube = cubeUniform();
    const material = surfaceMaterial({ ...this.uniforms, uCube: cube }, { lit: "cube", pattern: true, people: false, taps: this.look.taps });
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    const pivot = new Group();
    pivot.position.set(...at);
    pivot.add(mesh);
    const dark = new Mesh(geometry, this.shadow);
    dark.frustumCulled = false;
    dark.layers.set(SHADOWS);
    pivot.add(dark);
    this.group(group).add(pivot);
    const mover = { pivot, mesh, cube };
    this.movers[name] = mover;
    return mover;
  }

  /** The furniture throws shadows that stay the same until the sun moves. The chair rolls, so its shadow is drawn every time. */
  private castsStill(mesh: Mesh, group: string) {
    if (group !== "core" && group !== "chair") return;
    const dark = new Mesh(mesh.geometry, this.shadow);
    dark.frustumCulled = false;
    dark.layers.set(group === "chair" ? SHADOWS : SHADOWS + 1);
    (group === "chair" ? this.group(group) : this.root).add(dark);
  }

  /** Gives what moves the light of the place where it is now. */
  light() {
    this.root.updateMatrixWorld();
    for (const [name, { mesh, cube }] of Object.entries(this.movers)) {
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      mesh.geometry.boundingBox!.getCenter(middle).applyMatrix4(mesh.matrixWorld);
      this.lighting.cubeAt(middle.x, middle.y, middle.z, this.cube, name === "pendant" ? "pendant" : undefined);
      cube.value.forEach((side, i) => side.fromArray(this.cube, i * 3));
    }
    this.view.update();
  }

  /** Hides the walls between the camera and the room. */
  open(eye: Vector3) {
    const hidden: Record<Wall, boolean> = { left: eye.x < -2.98, right: eye.x > 2.98, back: eye.z < -2.48, front: eye.z > 2.48, ceiling: eye.y > 2.88 };
    for (const wall of WALLS) this.group(wall).visible = !hidden[wall];
    this.ground.visible = eye.y > -0.1;
    this.group("door").visible = this.group("landing").visible = !hidden.back;
  }

  dispose(renderer: WebGLRenderer) {
    this.root.traverse((thing) => {
      if (!(thing instanceof Mesh)) return;
      thing.geometry.dispose();
      (thing.material as ShaderMaterial).dispose();
    });
    for (const file of [this.files.sheets, this.files.floor, this.files.rug, this.files.lattice, ...Object.values(this.files.lights)]) file.dispose();
    renderer.renderLists.dispose();
  }
}

const middle = new Vector3();

/** Where the brass medal hangs that was baked with the room, with its two ribbons. */
const OLD_MEDAL = { low: [-1.6, 1.2, 2.476], high: [-1.44, 1.5215, 2.4895] };

/**
 * The medal that was baked with the room stays in its file, for the shade it left on the wall. Here it is folded into one
 * point, which draws nothing: keepsakes.ts hangs a finer one in its place.
 */
const takeDown = (geometry: BufferGeometry) => {
  const place = geometry.getAttribute("position") as BufferAttribute;
  const { low, high } = OLD_MEDAL;
  for (let i = 0; i < place.count; i++) {
    const at = [place.getX(i), place.getY(i), place.getZ(i)];
    if (at.every((value, axis) => value > low[axis] && value < high[axis])) place.setXYZ(i, low[0], low[1], high[2]);
  }
  return geometry;
};

/** The ground of the page around the room: its colour, and the soft shadow under the walls. */
const groundMaterial = (uniforms: Record<string, IUniform>) =>
  new ShaderMaterial({
    uniforms: { ...uniforms },
    depthWrite: false,
    vertexShader: "varying vec3 vPlace; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vPlace = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: /* glsl */ `
      varying vec3 vPlace;
      uniform vec3 uPage;
      void main() {
        vec2 q = abs(vPlace.xz) - vec2(2.95, 2.45);
        float far = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
        float shade = 0.42 * exp(-max(far, 0.0) * 2.4) + 0.16 * exp(-max(far, 0.0) * 0.75);
        gl_FragColor = vec4(uPage * (1.0 - shade), 1.0);
      }
    `,
  });

const texels = (first: number, count: number, wide: number) => {
  const out = new Uint16Array(count * 2);
  for (let i = 0; i < count; i++) out.set(spotOf(first + i, wide), i * 2);
  return new BufferAttribute(out, 2);
};

export { DataTexture };
