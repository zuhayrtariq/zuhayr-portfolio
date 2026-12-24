import { BoxGeometry, BufferAttribute, BufferGeometry, CapsuleGeometry, CircleGeometry, Color, DataTexture, DoubleSide, Group, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, PlaneGeometry, RGBAFormat, ShaderMaterial, TorusGeometry, Vector3, type IUniform, type Texture } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { steam } from "./air";
import { common, shine, SPOTS, sunlight } from "./glsl";
import type { Interior } from "./interior";
import type { Cube, Lighting } from "./lighting";
import { drift } from "./numbers";
import { pictureOf } from "./paper";
import { grain, INK, inside, sheet, type Fonts, type Pen } from "./pen";
import { galataTower, hills, ottomanMosque } from "./scenery";
import { cubeUniform, glassMaterial, surfaceMaterial } from "./surface";
import type { RoomAbout } from "./types";

/**
 * Two things that are made on the page and not baked with the room: the gold medal under the degree, and what stands
 * on the shelf for the semester in Istanbul.
 */

// ------------------------------------------------------------ shapes

interface Stuff {
  colour: string;
  rough: number;
  metal?: number;
}

/** Tells the room's material what a shape is made of. */
const made = (geometry: BufferGeometry, { colour, rough, metal = 0 }: Stuff) => {
  const count = geometry.getAttribute("position").count;
  const { r, g, b } = new Color(colour);
  const [tint, stuff] = [new Float32Array(count * 3), new Float32Array(count * 4)];
  for (let i = 0; i < count; i++) {
    tint.set([r, g, b], i * 3);
    stuff.set([rough, metal, 0, 0], i * 4);
  }
  geometry.setAttribute("tint", new BufferAttribute(tint, 3));
  geometry.setAttribute("stuff", new BufferAttribute(stuff, 4));
  geometry.setAttribute("shade", new BufferAttribute(new Float32Array(count).fill(1), 1));
  return geometry;
};

/**
 * A shape turned on a lathe. Its outline goes from the axis outwards along the bottom, up the side and back to the axis:
 * each point is how far it is from the axis and how high. Two points at the same place make an edge.
 */
const turned = (outline: [r: number, y: number][], steps: number) => {
  const rings = outline.length;
  const [place, normal, uv, index]: number[][] = [[], [], [], []];
  for (let i = 0; i < rings; i++) {
    const [r, y] = outline[i];
    const [before, after] = [outline[Math.max(0, i - 1)], outline[Math.min(rings - 1, i + 1)]];
    const [out, up] = [after[1] - before[1], before[0] - after[0]];
    const long = Math.hypot(out, up) || 1;
    for (let j = 0; j <= steps; j++) {
      const angle = (j / steps) * Math.PI * 2;
      const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
      place.push(r * sin, y, r * cos);
      normal.push((out / long) * sin, up / long, (out / long) * cos);
      uv.push(j / steps, i / (rings - 1));
      if (i === rings - 1 || j === steps) continue;
      const k = i * (steps + 1) + j;
      index.push(k, k + 1, k + steps + 1, k + 1, k + steps + 2, k + steps + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(place), 3));
  geometry.setAttribute("normal", new BufferAttribute(new Float32Array(normal), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  geometry.setIndex(index);
  return geometry;
};

/** Part of a circle as points of an outline: around a middle, from one angle to another. */
const bend = (r: number, y: number, size: number, from: number, to: number, steps = 6): [number, number][] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const angle = from + ((to - from) * i) / steps;
    return [r + Math.cos(angle) * size, y + Math.sin(angle) * size];
  });

// ------------------------------------------------------------ the medal

/** The medal is drawn as if on a sheet of this size, whatever size its picture has. */
const SHEET = 2048;

/** How far every point inside a shape is from its edge, in points (Felzenszwalb and Huttenlocher). */
const depths = (inside: Float32Array, size: number) => {
  const field = new Float64Array(size * size);
  for (let i = 0; i < field.length; i++) field[i] = inside[i] > 0.5 ? 1e12 : 0;
  const [line, out, cuts] = [new Float64Array(size), new Float64Array(size), new Float64Array(size + 1)];
  const at = new Int32Array(size);
  const pass = (start: number, step: number) => {
    for (let q = 0; q < size; q++) line[q] = field[start + q * step];
    let k = 0;
    at[0] = 0;
    cuts[0] = -Infinity;
    cuts[1] = Infinity;
    for (let q = 1; q < size; q++) {
      let s: number;
      do {
        const p = at[k];
        s = (line[q] + q * q - (line[p] + p * p)) / (2 * q - 2 * p);
      } while (s <= cuts[k] && --k > -1);
      k++;
      at[k] = q;
      cuts[k] = s;
      cuts[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < size; q++) {
      while (cuts[k + 1] < q) k++;
      out[q] = (q - at[k]) ** 2 + line[at[k]];
    }
    for (let q = 0; q < size; q++) field[start + q * step] = out[q];
  };
  for (let x = 0; x < size; x++) pass(x, size);
  for (let y = 0; y < size; y++) pass(y * size, 1);
  // A point on the edge is as deep as it is covered.
  const deep = new Float32Array(field.length);
  for (let i = 0; i < deep.length; i++) deep[i] = Math.max(0, Math.sqrt(field[i]) - 1 + inside[i]);
  return deep;
};

/** The mean of what lies within `reach` of each point, along the rows and then along the columns. */
const meanAround = (from: Float32Array, size: number, reach: number) => {
  const last = size - 1;
  const pass = (source: Float32Array, step: number, other: number) => {
    const out = new Float32Array(source.length);
    for (let line = 0; line < size; line++) {
      const start = line * other;
      let sum = 0;
      for (let k = -reach; k <= reach; k++) sum += source[start + Math.min(last, Math.max(0, k)) * step];
      for (let q = 0; q < size; q++) {
        out[start + q * step] = sum / (2 * reach + 1);
        sum += source[start + Math.min(last, q + 1 + reach) * step] - source[start + Math.max(0, q - reach) * step];
      }
    }
    return out;
  };
  return pass(pass(from, 1, size), size, 1);
};

/**
 * Shapes as they stand out of the metal: round towards their edges, and flat from `soft` on. Each ring of the medal has
 * its own `soft` and its own height, and `rings` says how far from the middle each of them ends. Sizes are those of the sheet.
 */
const raised = (size: number, draw: (pen: Pen) => void, rings: readonly (readonly [ends: number, soft: number, high: number])[]) => {
  const by = size / SHEET;
  const { pen } = sheet(size, size);
  pen.fillStyle = pen.strokeStyle = "#fff";
  pen.translate(size / 2, size / 2);
  pen.scale(by, by);
  draw(pen);
  const { data } = pen.getImageData(0, 0, size, size);
  const inside = new Float32Array(size * size);
  for (let i = 0; i < inside.length; i++) inside[i] = data[i * 4 + 3] / 255;
  // The shapes do not touch each other, so one pass finds how deep a point lies inside its own.
  const deep = depths(inside, size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      if (deep[i] <= 0) continue;
      const far = Math.hypot(x - size / 2, y - size / 2) / by;
      const [, soft, high] = rings.find(([ends]) => far < ends) ?? rings[rings.length - 1];
      deep[i] = high * by * Math.sqrt(1 - (1 - Math.min(1, deep[i] / (soft * by))) ** 2);
    }
  return deep;
};

/** A leaf from its stem to its point, with a vein left open in the middle. */
const leaf = (pen: Pen, x: number, y: number, angle: number, long: number, wide: number) => {
  pen.save();
  pen.translate(x, y);
  pen.rotate(angle);
  for (const side of [-1, 1]) {
    pen.beginPath();
    pen.moveTo(0, side * 2.5);
    pen.bezierCurveTo(long * 0.2, side * wide, long * 0.65, side * wide * 0.9, long, side * 1.5);
    pen.closePath();
    pen.fill();
  }
  pen.restore();
};

/** Two branches of laurel that meet at the bottom and stay open at the top. */
const laurel = (pen: Pen) => {
  const [radius, pairs] = [716, 13];
  for (const side of [-1, 1]) {
    const place = (share: number) => Math.PI / 2 + side * (0.1 + share * (Math.PI - 0.4));
    pen.lineWidth = 15;
    pen.beginPath();
    pen.arc(0, 0, radius, place(-0.02), place(0.97), side < 0);
    pen.stroke();
    for (let i = 0; i < pairs; i++) {
      const share = (i + 0.4) / pairs;
      const angle = place(share);
      const along = angle + (side * Math.PI) / 2;
      for (const lean of [0.56, -0.56]) leaf(pen, Math.cos(angle) * radius, Math.sin(angle) * radius, along + side * lean, 196 - share * 44, 50 - share * 9);
    }
    const end = place(0.965);
    leaf(pen, Math.cos(end) * radius, Math.sin(end) * radius, end + (side * Math.PI) / 2, 146, 40);
  }
};

/** A row of small beads inside the rim. */
const beads = (pen: Pen) => {
  for (let i = 0; i < 108; i++) {
    const angle = (i / 108) * Math.PI * 2;
    pen.beginPath();
    pen.arc(Math.cos(angle) * 930, Math.sin(angle) * 930, 19, 0, 7);
    pen.fill();
  }
};

/**
 * The front of the medal as one picture: which way every point faces, how dark the gold is in the low places, and how
 * polished it is. The year and the subject are those on the degree above it.
 */
const struck = (size: number, fonts: Fonts) => {
  const words = (pen: Pen) => {
    pen.textAlign = "center";
    pen.font = `${440}px ${fonts.poster}`;
    pen.fillText("2023", 0, -14);
    pen.font = `700 ${158}px ${fonts.text}`;
    pen.fillText("Computer", 0, 172);
    pen.fillText("Science", 0, 318);
  };
  // From the middle outwards: the words, the laurel, and the beads.
  const up = raised(size, (pen) => [words, laurel, beads].forEach((draw) => draw(pen)), [[600, 17, 25], [880, 22, 24], [SHEET, 19, 17]]);
  const by = size / SHEET;
  const [half, count] = [size / 2, size * size];
  const height = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    // The ground is a little hollow, as if the medal had been struck.
    const out = Math.hypot((i % size) - half, Math.floor(i / size) - half) / half;
    height[i] = up[i] + 150 * by * out * out;
  }
  // How high the metal around a point is, so that the corners beside a leaf or a letter are darker.
  const around = meanAround(height, size, Math.max(2, Math.round(9 * by)));
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
  const data = new Uint8Array(count * 4);
  const last = size - 1;
  for (let y = 0; y < size; y++) {
    const [row, above, below] = [y * size, Math.min(last, y + 1) * size, Math.max(0, y - 1) * size];
    for (let x = 0; x < size; x++) {
      const i = row + x;
      const dx = (height[row + Math.max(0, x - 1)] - height[row + Math.min(last, x + 1)]) * 0.62 + random() * 0.05;
      const dy = (height[above + x] - height[below + x]) * 0.62 + random() * 0.05;
      const long = Math.sqrt(dx * dx + dy * dy + 1);
      const low = Math.max(0, Math.min(1, (around[i] - height[i]) / (9 * by)));
      // A texture starts at the bottom.
      const to = ((last - y) * size + x) * 4;
      data[to] = (dx / long) * 127.5 + 127.5;
      data[to + 1] = (dy / long) * 127.5 + 127.5;
      data[to + 2] = 255 * (1 - 0.62 * low);
      data[to + 3] = 255 * Math.min(1, up[i] / (12 * by));
    }
  }
  const picture = new DataTexture(data, size, size, RGBAFormat);
  picture.minFilter = LinearMipmapLinearFilter;
  picture.magFilter = LinearFilter;
  picture.generateMipmaps = true;
  picture.anisotropy = 8;
  picture.needsUpdate = true;
  return picture;
};

/**
 * Gold. It shows the room around it: the window, the lamps, and walls that are much brighter on the side the light comes
 * from. That is what lets one read what is struck into it, and what makes it gleam when it turns.
 */
const gold = (uniforms: Record<string, IUniform>, taps: number, face?: Texture) =>
  new ShaderMaterial({
    uniforms: { ...uniforms, uStruck: { value: face ?? null } },
    defines: { TAPS: taps, ...(face ? { STRUCK: 1 } : {}) },
    vertexShader: /* glsl */ `
      varying vec3 vPlace;
      varying vec3 vNormal;
      varying vec2 vUv;
      #ifdef STRUCK
        varying vec3 vRight;
        varying vec3 vUp;
      #endif
      uniform float uFlip;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vec3 flip = vec3(1.0, uFlip, 1.0);
        vPlace = world.xyz * flip;
        vNormal = mat3(modelMatrix) * normal * flip;
        vUv = uv;
        #ifdef STRUCK
          vRight = mat3(modelMatrix) * vec3(1.0, 0.0, 0.0) * flip;
          vUp = mat3(modelMatrix) * vec3(0.0, 1.0, 0.0) * flip;
        #endif
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vPlace;
      varying vec3 vNormal;
      varying vec2 vUv;
      uniform vec3 uCube[6];
      uniform vec3 uBright;
      #ifdef STRUCK
        varying vec3 vRight;
        varying vec3 vUp;
        uniform sampler2D uStruck;
      #endif
      ${common}
      ${sunlight}
      ${shine}
      const vec3 GOLD = vec3(1.0, 0.74, 0.3);

      /** The light that comes from one side, at the place where the medal hangs. */
      vec3 from(vec3 d) {
        vec3 s = d * d;
        return s.x * (d.x > 0.0 ? uCube[0] : uCube[1]) + s.y * (d.y > 0.0 ? uCube[2] : uCube[3]) + s.z * (d.z > 0.0 ? uCube[4] : uCube[5]);
      }

      void main() {
        vec3 n = normalize(vNormal);
        if (!gl_FrontFacing) n = -n;
        float rough = 0.24;
        float open_ = 1.0;
        #ifdef STRUCK
          vec4 struck = texture2D(uStruck, vUv);
          vec2 lean = struck.rg * 2.0 - 1.0;
          n = normalize(normalize(vRight) * lean.x + normalize(vUp) * lean.y + n * sqrt(max(0.0, 1.0 - dot(lean, lean))));
          open_ = struck.b;
          // What stands out is polished, and the ground is not.
          rough = mix(0.44, 0.2, struck.a);
        #endif
        vec3 v = normalize(EYE - vPlace);
        vec3 r = reflect(-v, n);
        vec3 f = GOLD + (1.0 - GOLD) * pow(1.0 - max(dot(n, v), 0.0), 5.0);
        // A polished thing shows a room in strong contrasts: a bright band at the height of the windows and the lamps, the
        // floor dark below it and the ceiling dimmer above. The side that the light comes from is brighter, and the
        // light itself is paler than the walls.
        vec3 seen = from(r);
        seen = mix(seen, luma(seen) * vec3(1.0, 0.96, 0.88), 0.25);
        seen *= (0.32 + 1.7 * smoothstep(-0.26, 0.04, r.y) - 1.15 * smoothstep(0.3, 0.62, r.y)) * (0.72 + 0.56 * smoothstep(-0.7, 0.7, dot(r, uBright)));
        seen += windowIn(vPlace, r, rough) * mix(1.0, 0.35, rough);
        for (int i = 0; i < ${SPOTS}; i++) {
          if (uSpotLight[i].r < 0.001) continue;
          vec3 to = uSpot[i].xyz - vPlace;
          vec3 near = dot(to, r) * r - to;
          vec3 l = normalize(to + near * clamp(uSpot[i].w / max(length(near), 1e-4), 0.0, 1.0));
          seen += glint(n, v, l, max(rough, 0.09)) * uSpotLight[i] / (dot(to, to) + 0.05);
        }
        if (uSun.r > 0.001 && dot(n, -uWay) > 0.0) seen += glint(n, v, -uWay, max(rough, 0.12)) * uSun * throughWindow(vPlace, 1.0) * unshaded(vPlace, n);
        // In the low places the gold sees mostly itself, and is darker and redder.
        gl_FragColor = vec4(f * seen * mix(vec3(0.3, 0.17, 0.08), vec3(1.0), open_), 1.0);
      }
    `,
  });

/** A soft shade on the wall or the shelf behind something that was not there when the light of the room was worked out. */
const shadeBehind = (uniforms: Record<string, IUniform>, wide: number, high: number, dark: number) => {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0].map((value, i) => value * [wide, high, 0][i % 3] * 0.5)), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const mesh = new Mesh(
    geometry,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { ...uniforms, uDark: { value: dark } },
      // The dull mirror in the floor does without it.
      vertexShader: "varying vec2 vAt; uniform float uFlip; void main() { vAt = uv; gl_Position = uFlip < 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "varying vec2 vAt; uniform float uDark; void main() { float far = length(vAt); gl_FragColor = vec4(0.05, 0.015, 0.0, uDark * (1.0 - smoothstep(0.25, 1.0, far)) * (1.0 - smoothstep(0.25, 1.0, far))); }",
    }),
  );
  mesh.renderOrder = 1;
  return mesh;
};

/** The ribbon: crimson, with two stripes of marigold and a pale one in the middle, and fine ribs across. */
const cloth = () => {
  const [wide, high] = [128, 512];
  const { canvas, pen } = sheet(wide, high);
  pen.fillStyle = "#c3203f";
  pen.fillRect(0, 0, wide, high);
  pen.fillStyle = "#f7b027";
  pen.fillRect(wide * 0.13, 0, wide * 0.1, high);
  pen.fillRect(wide * 0.77, 0, wide * 0.1, high);
  pen.fillStyle = "#fff3d6";
  pen.fillRect(wide * 0.455, 0, wide * 0.09, high);
  pen.fillStyle = "rgba(40,0,10,0.16)";
  for (let y = 0; y < high; y += 4) pen.fillRect(0, y, wide, 1.5);
  return pictureOf(canvas);
};

/** One end of the ribbon: from the loop up and out to one side, to where the frame of the degree holds it. */
const strand = (side: number, from: number, to: number, deep: number) => {
  const [across, along, wide] = [8, 36, 0.027];
  const [place, uv, index]: number[][] = [[], [], []];
  for (let j = 0; j <= along; j++) {
    const t = j / along;
    // It lies on the upper bar of the loop, and hangs a little towards the wall on its way up.
    const out = deep + 0.0016 * Math.exp(-(((t - 0.012) / 0.02) ** 2)) - 0.004 * t + 0.0012 * Math.sin(t * Math.PI) + side * 0.0013 * (1 - t);
    for (let i = 0; i <= across; i++) {
      const s = i / across - 0.5;
      place.push(side * 0.05 * t ** 0.94 + s * wide, from + (to - from) * t, out + 0.0012 * Math.cos(s * Math.PI) + 0.0005 * Math.sin(t * 7 + s * 4 + side));
      uv.push(i / across, t * 1.3);
      if (i === across || j === along) continue;
      const k = j * (across + 1) + i;
      index.push(k, k + 1, k + across + 1, k + 1, k + across + 2, k + across + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(place), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
};

/** Where the wall with the frames is, and the one with the shelf. */
const FRONT = 2.5;
const RIGHT = 3;
/** How large the medal is: from its middle to its edge, in metres. */
const MEDAL = 0.047;
/** How far the middle of the medal hangs below the frame of the degree, and how far its back is from the wall. */
const BELOW = 0.25;
const OFF = 0.0035;

/** Something that swings about where it hangs, and comes to rest. */
class Swing {
  at = 0;
  speed = 0;
  constructor(
    private readonly quick: number,
    private readonly calm: number,
  ) {}

  step(dt: number) {
    // In small steps, so that a slow picture does not throw it out.
    for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 240) {
      const h = Math.min(left, 1 / 240);
      this.speed += (-this.quick * this.quick * this.at - 2 * this.calm * this.quick * this.speed) * h;
      this.at += this.speed * h;
    }
    return this.at;
  }
}

/** The gold medal. It hangs on its ribbon under the degree, turns a little in the air from the window, and swings out from the wall when somebody touches it. */
class Medal {
  readonly root = new Group();
  private readonly hung = new Group();
  /** How far it has swung out from the wall, and how fast it is going. */
  private readonly out = { at: 0, speed: 0 };
  private readonly swing = new Swing(9, 0.07);
  private readonly twist = new Swing(5.2, 0.09);
  private readonly cube = cubeUniform();
  /** The side that most of the light comes from. */
  private readonly bright = new Vector3(0, 1, 0);
  private readonly light: Cube = new Float32Array(18);
  /** Hears when it knocks against the wall, and how hard. */
  onKnock: (hard: number) => void = () => {};
  /** The middle of the medal, in the room. */
  readonly middle: [number, number, number];

  constructor(
    about: RoomAbout,
    interior: Interior,
    private readonly lighting: Lighting,
    fonts: Fonts,
    detail: number,
    taps: number,
  ) {
    const [along, y, , high] = about.places.frames.degree;
    this.middle = [-along, y - high / 2 - BELOW, FRONT - 0.01];
    // From the wall into the room, with the right of the medal on the right of whoever looks at it.
    this.root.position.set(-along, y - high / 2, FRONT);
    this.root.rotation.y = Math.PI;
    const uniforms = { ...lighting.uniforms, ...interior.own, uCube: this.cube, uBright: { value: this.bright } };
    const u = MEDAL / 0.97;
    const middle = OFF + 0.08 * u;

    // The front, and the rim and the edge around it.
    const front = new Mesh(new CircleGeometry(0.93 * u, 96), gold(uniforms, taps, struck(detail < 1 ? 512 : 1024, fonts)));
    front.position.set(0, -1.31 * u, 0.05 * u);
    const rim = turned([[0, -0.08], ...bend(0.97, -0.05, 0.03, -Math.PI / 2, 0), ...bend(0.962, 0.05, 0.036, 0, Math.PI, 10)].map(([r, z]) => [r * u, z * u] as [number, number]), 96).rotateX(Math.PI / 2);
    rim.translate(0, -1.31 * u, 0);
    // The eye it hangs from, and the loop that holds the ribbon.
    const eye = new TorusGeometry(0.088 * u, 0.03 * u, 10, 28).rotateY(Math.PI / 2.6).translate(0, (1.055 - 1.31) * u, 0);
    const bar = (long: number, x: number, up: number, turn: number) => new CapsuleGeometry(0.03 * u, long * u, 4, 10).rotateZ(turn).translate(x * u, (up - 1.31) * u, 0.045 * u);
    const loop = [bar(0.6, 0, 1.165, Math.PI / 2), bar(0.6, 0, 1.31, Math.PI / 2), bar(0.145, -0.3, 1.2375, 0), bar(0.145, 0.3, 1.2375, 0)];
    const plain = new Mesh(mergeGeometries([rim, eye, ...loop])!, gold(uniforms, taps));
    this.hung.add(front, plain);
    // It turns about the upper bar of the loop.
    this.hung.position.set(0, -BELOW + 1.31 * u, middle);

    const ribbon = made(mergeGeometries([strand(-1, -BELOW + 1.262 * u, 0.012, middle + 0.08 * u), strand(1, -BELOW + 1.262 * u, 0.012, middle + 0.11 * u)])!, { colour: "#ffffff", rough: 0.6 });
    const band = new Mesh(ribbon, surfaceMaterial({ ...uniforms, uPrints: { value: cloth() } }, { lit: "cube", kind: "print", taps }));
    band.material.side = DoubleSide;
    // It hangs a finger's width from the wall, and shades it a little, most of all below.
    const shade = shadeBehind(uniforms, 4.2 * MEDAL, 4.2 * MEDAL, 0.34);
    shade.position.set(0.004, -BELOW - 0.006, 0.0006);
    this.root.add(this.hung, band, shade);
    this.root.traverse((thing) => (thing.frustumCulled = false));
    interior.group("front").add(this.root);
  }

  /** Somebody lifts its edge with a finger: it swings out from the wall, and turns on its ribbon. */
  touch(strength = 1) {
    this.out.speed += 3.6 * strength;
    this.swing.speed += 0.7 * strength;
    this.twist.speed += 2.8 * strength;
  }

  update(dt: number, time: number) {
    const [x, y, z] = this.middle;
    this.lighting.cubeAt(x, y, z - 0.12, this.light);
    this.cube.value.forEach((side, i) => side.fromArray(this.light, i * 3));
    brightest(this.light, this.bright);
    // It cannot swing into the wall: it knocks against it, a little less each time, and comes to rest.
    const { out, twist } = this;
    for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 240) {
      const h = Math.min(left, 1 / 240);
      out.speed += (-81 * out.at - 0.9 * out.speed) * h;
      out.at += out.speed * h;
      if (out.at > 0) continue;
      if (out.speed < -0.35) this.onKnock(Math.min(1, -out.speed / 3));
      out.at = 0;
      out.speed = out.speed < -0.35 ? -0.42 * out.speed : 0;
    }
    // Close to the wall it has hardly any room to turn.
    const most = Math.asin(Math.min(1, (0.003 + 0.058 * Math.sin(out.at)) / MEDAL));
    twist.step(dt);
    if (Math.abs(twist.at) > most) {
      twist.at = Math.sign(twist.at) * most;
      twist.speed *= -0.3;
    }
    // The air from the window never leaves it quite still.
    this.hung.rotation.set(-out.at, twist.at + 0.04 * drift(time * 0.6, 11), this.swing.step(dt) + 0.008 * drift(time * 0.9, 5));
  }
}

// ------------------------------------------------------------ Istanbul, on the shelf

/** The picture in the small frame: the old town across the water at sunset, as it is drawn in the paper city of the CV. */
const istanbul = (fonts: Fonts) => {
  const [wide, high] = [560, 402];
  const { canvas, pen } = sheet(wide, high);
  pen.fillStyle = INK.paper;
  pen.fillRect(0, 0, wide, high);
  const [w, h] = [wide - 60, high - 104];
  inside(pen, 30, 28, w, h, () => {
    const sky = pen.createLinearGradient(0, 0, 0, h * 0.66);
    ["#ee7356", "#f8b061", "#ffe3ae"].forEach((colour, i) => sky.addColorStop(i / 2, colour));
    pen.fillStyle = sky;
    pen.fillRect(0, 0, w, h);
    pen.beginPath();
    pen.arc(w * 0.36, h * 0.6, w * 0.105, 0, 7);
    pen.fillStyle = "#fff6d8";
    pen.fill();
    // The far shore, the old town with its mosque, and the tower on the near side.
    pen.save();
    pen.translate(0, -h * 0.34);
    hills(pen, w, h, [h * 0.07, h * 0.12, h * 0.06, h * 0.1, h * 0.05, h * 0.09], "#e58a5c");
    pen.restore();
    ottomanMosque(pen, w * 0.66, h * 0.66, w * 0.5, "#8c2540", "#5b1023", INK.marigold);
    pen.fillStyle = "#8c2540";
    for (let i = 0; i < 22; i++) {
      const tall = h * (0.035 + ((i * 37) % 11) * 0.007);
      pen.fillRect(w * (i / 22), h * 0.66 - tall, w / 21, tall);
    }
    galataTower(pen, w * 0.12, h * 0.66, h * 0.44, "#6f1a30", INK.deep, INK.marigold);
    // The water, with the light of the sun in it.
    const water = pen.createLinearGradient(0, h * 0.66, 0, h);
    ["#3a5fc0", "#24409c"].forEach((colour, i) => water.addColorStop(i, colour));
    pen.fillStyle = water;
    pen.fillRect(0, h * 0.66, w, h * 0.34);
    for (let i = 0; i < 9; i++) {
      const y = h * (0.69 + i * 0.034);
      const long = w * (0.2 - i * 0.012) * (1 + 0.35 * Math.sin(i * 2.4));
      pen.fillStyle = i < 5 ? "rgba(255,238,196,0.9)" : "rgba(255,238,196,0.55)";
      pen.fillRect(w * 0.36 - long / 2 + w * 0.02 * Math.sin(i * 1.7), y, long, h * 0.012);
    }
    pen.fillStyle = "rgba(255,255,255,0.3)";
    for (let i = 0; i < 14; i++) pen.fillRect(w * ((i * 0.173 + 0.05) % 1), h * (0.7 + ((i * 7) % 9) * 0.031), w * 0.05, h * 0.008);
    // A ferry on its way across.
    const [x, y, long, tall] = [w * 0.62, h * 0.8, w * 0.2, h * 0.11];
    pen.beginPath();
    pen.moveTo(x, y + tall * 0.6);
    pen.lineTo(x + long, y + tall * 0.6);
    pen.lineTo(x + long * 0.9, y + tall);
    pen.lineTo(x + long * 0.08, y + tall);
    pen.fillStyle = INK.deep;
    pen.fill();
    pen.fillStyle = INK.paper;
    pen.fillRect(x + long * 0.12, y + tall * 0.34, long * 0.74, tall * 0.27);
    pen.fillRect(x + long * 0.26, y + tall * 0.14, long * 0.4, tall * 0.2);
    pen.fillStyle = INK.crimson;
    pen.fillRect(x + long * 0.5, y - tall * 0.04, long * 0.1, tall * 0.19);
    // Gulls.
    pen.strokeStyle = INK.deep;
    pen.lineWidth = 2.4;
    pen.lineCap = "round";
    for (const [gx, gy, size] of [[0.46, 0.2, 1], [0.56, 0.13, 0.7], [0.4, 0.3, 0.6]]) {
      pen.beginPath();
      pen.moveTo(w * gx - 11 * size, h * gy - 3 * size);
      pen.quadraticCurveTo(w * gx - 5 * size, h * gy - 8 * size, w * gx, h * gy);
      pen.quadraticCurveTo(w * gx + 5 * size, h * gy - 8 * size, w * gx + 11 * size, h * gy - 3 * size);
      pen.stroke();
    }
  });
  pen.fillStyle = INK.maroon;
  pen.textBaseline = "alphabetic";
  pen.font = `${50}px ${fonts.poster}`;
  pen.fillText("Istanbul", 30, high - 26);
  pen.textAlign = "right";
  pen.fillStyle = INK.crimson;
  pen.font = `700 ${25}px ${fonts.text}`;
  pen.fillText("Spring 2022", wide - 30, high - 30);
  grain(pen, wide, high, 0.035);
  return pictureOf(canvas);
};

/** Tea in a glass. Light goes through it: it is palest where the way through is short, at the sides and at the waist. */
const teaIn = (uniforms: Record<string, IUniform>) =>
  new ShaderMaterial({
    uniforms,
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
      uniform vec3 uCube[6];
      ${common}
      vec3 from(vec3 d) {
        vec3 s = d * d;
        return s.x * (d.x > 0.0 ? uCube[0] : uCube[1]) + s.y * (d.y > 0.0 ? uCube[2] : uCube[3]) + s.z * (d.z > 0.0 ? uCube[4] : uCube[5]);
      }
      void main() {
        vec3 n = normalize(vNormal);
        vec3 v = normalize(EYE - vPlace);
        float through = pow(max(dot(n, v), 0.0), 0.7);
        // What is behind the glass shines through it, and a little light comes from all around.
        vec3 light = from(-v) * 1.25 + from(n) * 0.45;
        gl_FragColor = vec4(mix(vec3(0.9, 0.2, 0.025), vec3(0.3, 0.018, 0.004), through) * light, 1.0);
      }
    `,
  });

/** How high the glass of tea is, and how high the tea stands in it. */
const GLASS = 0.084;
const TEA = 0.065;
/** The outline of a Turkish tea glass from its foot to its rim: wide below, narrow at the waist, and open like a tulip. */
const TULIP: [number, number][] = [[0.0205, 0], [0.0218, 0.003], [0.0246, 0.018], [0.0236, 0.03], [0.0176, 0.046], [0.0186, 0.058], [0.0236, 0.074], [0.0262, GLASS]];

/** The outline of the glass at one height. */
const tulipAt = (y: number) => {
  const i = Math.max(1, TULIP.findIndex(([, high]) => high >= y));
  const [[r0, y0], [r1, y1]] = [TULIP[i - 1], TULIP[i]];
  return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
};

/** What stands on the shelf beside the books for the semester in Istanbul: a small framed picture of the city, and a glass of tea. */
class Istanbul {
  private readonly cube = cubeUniform();
  private readonly bright = new Vector3(-1, 0, 0);
  private readonly light: Cube = new Float32Array(18);
  private readonly at: [number, number, number];

  constructor(
    about: RoomAbout,
    interior: Interior,
    private readonly lighting: Lighting,
    fonts: Fonts,
    taps: number,
  ) {
    const { y, z, long } = about.places.shelf;
    // From the wall into the room, with the books on the right.
    const root = new Group();
    // The board of the shelf is 32 millimetres thick, and `y` is its underside.
    this.at = [RIGHT, y + 0.032, z - long / 2 + 0.2];
    root.position.set(...this.at);
    root.rotation.y = -Math.PI / 2;
    const uniforms = { ...lighting.uniforms, ...interior.own, uCube: this.cube, uBright: { value: this.bright } };
    const { wine, white } = about.colours;

    // ---------------- the picture: it leans against the wall, and looks a little towards the middle of the room
    const [wide, high, edge, deep] = [0.208, 0.156, 0.011, 0.014];
    const lean = new Matrix4().makeTranslation(-0.02, 0, 0.046).multiply(new Matrix4().makeRotationY(0.12)).multiply(new Matrix4().makeRotationX(-0.16));
    const wood = [
      new BoxGeometry(wide, edge, deep).translate(0, edge / 2, deep / 2),
      new BoxGeometry(wide, edge, deep).translate(0, high - edge / 2, deep / 2),
      new BoxGeometry(edge, high - 2 * edge, deep).translate(-(wide - edge) / 2, high / 2, deep / 2),
      new BoxGeometry(edge, high - 2 * edge, deep).translate((wide - edge) / 2, high / 2, deep / 2),
      new BoxGeometry(wide - 0.004, high - 0.004, 0.003).translate(0, high / 2, 0.0015),
    ].map((bar) => made(bar.applyMatrix4(lean), { colour: wine, rough: 0.38 }));
    const print = made(new PlaneGeometry(wide - 2 * edge, high - 2 * edge).translate(0, high / 2, deep * 0.55).applyMatrix4(lean), { colour: "#ffffff", rough: 0.5 });

    // ---------------- the tea: a saucer with a red band, two lumps of sugar, the glass and what is in it
    const [tx, tz] = [0.132, 0.128];
    const saucer = made(turned([[0, 0], [0.024, 0], [0.029, 0.002], [0.05, 0.0092], [0.0515, 0.0106], [0.05, 0.0114], [0.029, 0.0052], [0.022, 0.0044], [0, 0.0044]], 48), { colour: white, rough: 0.22 });
    const band = made(turned([[0.041, 0.0096], [0.0475, 0.0108]], 48), { colour: INK.crimson, rough: 0.3 });
    const sugar = [0.5, 1.15].map((turn, i) =>
      made(new BoxGeometry(0.011, 0.009, 0.011).rotateY(turn * 1.7).translate(Math.sin(turn) * 0.036, 0.0118 + i * 0.0004, Math.cos(turn) * 0.036), { colour: "#fffdf8", rough: 0.7 }),
    );
    const china = [saucer, band, ...sugar].map((part) => part.translate(tx, 0, tz));
    const picture = new Mesh(print, surfaceMaterial({ ...uniforms, uPrints: { value: istanbul(fonts) } }, { lit: "cube", kind: "print", taps }));

    const foot = 0.0044;
    const inner = TULIP.filter(([, up]) => up >= 0.006 && up < TEA).map(([r, up]) => [r - 0.0013, up] as [number, number]);
    const tea = new Mesh(turned([[0, 0.006], [0.019, 0.006], ...inner, [tulipAt(TEA) - 0.0013, TEA], [tulipAt(TEA) - 0.0013, TEA], [0, TEA]], 40).translate(tx, foot, tz), teaIn(uniforms));
    const shell = new Mesh(turned([[0, 0], ...TULIP, [0.025, GLASS], ...[0.078, 0.07].map((up) => [tulipAt(up) - 0.0012, up] as [number, number])], 40).translate(tx, foot, tz), glassMaterial(uniforms));
    shell.renderOrder = 2;
    // A thin line of gold under the rim, as these glasses often have.
    const line = made(turned([[tulipAt(0.076) + 0.0002, 0.076], [tulipAt(0.0795) + 0.0002, 0.0795]], 40).translate(tx, foot, tz), { colour: "#e2ad3c", rough: 0.3 });

    // ---------------- the shade they throw, which the room does not know about
    const under = shadeBehind(uniforms, 0.15, 0.15, 0.5);
    under.rotation.x = -Math.PI / 2;
    under.position.set(tx, 0.0007, tz);
    const beside = shadeBehind(uniforms, wide * 1.25, 0.09, 0.45);
    beside.rotation.x = -Math.PI / 2;
    beside.position.set(-0.02, 0.0006, 0.04);
    const behind = shadeBehind(uniforms, wide * 1.3, high * 1.35, 0.3);
    behind.position.set(-0.02, high * 0.5, 0.0008);

    const plain = new Mesh(mergeGeometries([...wood, ...china, line])!, surfaceMaterial(uniforms, { lit: "cube", taps }));
    root.add(plain, picture, tea, shell, under, beside, behind);
    root.traverse((thing) => (thing.frustumCulled = false));
    // The tea is hot. Its steam is counted in the room and not on the shelf, because it turns to whoever looks.
    const mist = steam(uniforms, [[RIGHT - tz, this.at[1] + foot + TEA + 0.004, this.at[2] + tx, 0.036]]);
    interior.group("right").add(root, mist);
  }

  update() {
    const [x, y, z] = this.at;
    this.lighting.cubeAt(x - 0.16, y + 0.1, z, this.light);
    this.cube.value.forEach((side, i) => side.fromArray(this.light, i * 3));
    brightest(this.light, this.bright);
  }
}

/** The side that most of the light comes from. Light from above and from below says less about where the lamp or the window is. */
const brightest = (light: Cube, out: Vector3) => {
  const from = (side: number) => 0.3 * light[side * 3] + 0.6 * light[side * 3 + 1] + 0.1 * light[side * 3 + 2];
  out.set(from(0) - from(1), 0.4 * (from(2) - from(3)), from(4) - from(5));
  if (out.lengthSq() < 1e-8) out.set(-1, 0, 0);
  return out.normalize();
};

/** The medal, and what stands for the semester in Istanbul. */
export class Keepsakes {
  readonly medal: Medal;
  private readonly istanbul: Istanbul;

  constructor(about: RoomAbout, interior: Interior, lighting: Lighting, fonts: Fonts, detail: number, taps: number) {
    this.medal = new Medal(about, interior, lighting, fonts, detail, taps);
    this.istanbul = new Istanbul(about, interior, lighting, fonts, taps);
  }

  update(dt: number, time: number) {
    this.medal.update(dt, time);
    this.istanbul.update();
  }
}
