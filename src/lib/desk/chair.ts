import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  Shape,
  SRGBColorSpace,
  Vector2,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { solid, type Paints } from "./parts";

/** Zuhayr's own chair, modelled on a photo of it. In decimetres, standing on y = 0 and facing +z. */

const { smoothstep, lerp } = MathUtils;

/** Reads a curve through a list of [place, value] pairs, eased between each two. */
const curve = (points: [number, number][]) => (at: number) => {
  const next = points.findIndex(([place]) => place >= at);
  if (next === 0) return points[0][1];
  if (next < 0) return points[points.length - 1][1];
  const [a, b] = [points[next - 1], points[next]];
  return lerp(a[1], b[1], smoothstep(at, a[0], b[0]));
};

/**
 * A closed skin around a stack of outlines: `at(turn, height)` gives the place on the outline at `height`, both from 0 to 1.
 * The first and last outlines are closed to their middles.
 */
const loft = (at: (turn: number, height: number) => [number, number, number], around: number, up: number) => {
  const position: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= up; j++) for (let i = 0; i < around; i++) position.push(...at(i / around, j / up));
  for (let j = 0; j < up; j++)
    for (let i = 0; i < around; i++) {
      const a = j * around + i;
      const b = j * around + ((i + 1) % around);
      index.push(a, b, a + around, b, b + around, a + around);
    }
  for (const [ring, flip] of [
    [0, true],
    [up, false],
  ] as const) {
    const middle = [0, 0, 0];
    for (let i = 0; i < around; i++) for (let k = 0; k < 3; k++) middle[k] += position[(ring * around + i) * 3 + k] / around;
    const centre = position.length / 3;
    position.push(...middle);
    for (let i = 0; i < around; i++) {
      const a = ring * around + i;
      const b = ring * around + ((i + 1) % around);
      index.push(centre, flip ? b : a, flip ? a : b);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
};

/** Paints a skin by hand, point by point: seams and the panels between them. */
const shade = (geometry: BufferGeometry, light: (x: number, y: number, z: number) => number) => {
  const position = geometry.getAttribute("position");
  const color = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) color.fill(light(position.getX(i), position.getY(i), position.getZ(i)), i * 3, i * 3 + 3);
  geometry.setAttribute("color", new BufferAttribute(color, 3));
  return geometry;
};

/** Going once around a flat, rounded outline: how far across, from -1 to 1, and whether on the front or the back. */
const roundabout = (turn: number, backwards = false) => {
  const angle = (backwards ? -turn : turn) * Math.PI * 2;
  const across = Math.cos(angle);
  const through = Math.sin(angle);
  const soft = (value: number, power: number) => Math.sign(value) * Math.abs(value) ** power;
  return [soft(across, 0.62), soft(through, 0.34)] as const;
};

const BACK = { height: 8.35, lean: 0.17 };
/** Half the width of the back, from the seat up: a waist, wide shoulders, and a straight-sided top. */
const backWidth = curve([
  [0, 2.05],
  [0.14, 2.3],
  [0.3, 2.28],
  [0.44, 2.42],
  [0.62, 2.86],
  [0.7, 2.84],
  [0.88, 1.86],
  [0.97, 1.64],
  [1, 1.5],
]);
/** How far the sides come forward to hold whoever is in it. */
const wings = curve([
  [0, 0.75],
  [0.16, 0.95],
  [0.45, 0.62],
  [0.66, 0.95],
  [0.86, 0.16],
  [1, 0.02],
]);
const panelWidth = curve([
  [0, 1.3],
  [0.5, 1.3],
  [0.78, 1.45],
  [1, 1.42],
]);

/** The front of the back at one place, before it is leant over. */
const backFront = (x: number, height: number) => {
  const half = backWidth(height);
  const panel = Math.min(panelWidth(height), half - 0.1);
  const out = Math.max(0, (Math.abs(x) - panel) / (half - panel));
  const seam = Math.exp(-(((Math.abs(x) - panel) / 0.075) ** 2)) * 0.07;
  const belly = 0.16 * Math.sin(Math.PI * Math.min(1, height * 1.1)) * (1 - (Math.abs(x) / half) ** 2);
  return 0.42 + belly + wings(height) * smoothstep(out, 0, 0.75) * (1 - 0.35 * smoothstep(out, 0.8, 1)) - seam;
};

const createBack = (paints: Paints) => {
  const skin = loft(
    (turn, t) => {
      const [u, v] = roundabout(turn, true);
      // The top edge is rounded over.
      const over = smoothstep(t, 0.965, 1);
      const x = u * backWidth(t) * (1 - over * 0.05);
      const front = backFront(x, t);
      const behind = -0.42 + 0.3 * (Math.abs(x) / 2.9) ** 2 + wings(t) * 0.35 * Math.abs(u) ** 3;
      const middle = (front + behind) / 2;
      const thick = ((front - behind) / 2) * (1 - over * 0.45);
      return [x, t * BACK.height - over * 0.06, middle + v * thick];
    },
    96,
    72
  );
  shade(skin, (x, y, z) => {
    const t = y / BACK.height;
    const panel = panelWidth(t);
    const front = smoothstep(z, 0, 0.3);
    const seam = Math.exp(-(((Math.abs(x) - panel) / 0.05) ** 2)) * 0.45 * front;
    const middle = smoothstep(panel - Math.abs(x), 0, 0.04) * front;
    // A darker band runs behind the head pillow, as it does on the real one.
    const band = middle * smoothstep(t, 0.7, 0.712) * (1 - smoothstep(t, 0.86, 0.872)) * 0.34;
    return 0.78 + middle * 0.3 - seam - band;
  });
  return solid(skin, paints.leather);
};

const SEAT = { width: 2.55, depth: 5.1 };

const createSeat = (paints: Paints) => {
  // The seat is a stack of outlines from its back edge to its front one.
  const skin = loft(
    (turn, t) => {
      const [u, v] = roundabout(turn);
      // The front edge and the back one are rounded over, a quarter turn each.
      const nose = Math.max(0, (t - 0.72) / 0.28) * (Math.PI / 2);
      const tail = Math.max(0, (0.1 - t) / 0.1) * (Math.PI / 2);
      const shut = 1 - Math.cos(Math.max(nose, tail));
      const along = lerp(-0.5, 0.36, Math.min(1, t / 0.72)) * SEAT.depth + Math.sin(nose) * 0.14 * SEAT.depth;
      const half = lerp(2.2, SEAT.width, smoothstep(t, 0, 0.4)) - shut * 0.2;
      const x = u * half;
      const out = Math.max(0, (Math.abs(x) - 1.35) / (half - 1.35));
      const seam = Math.exp(-(((Math.abs(x) - 1.35) / 0.07) ** 2)) * 0.06;
      const side = smoothstep(out, 0, 0.7) * lerp(0.75, 0.5, smoothstep(t, 0.15, 0.6)) * (1 - 0.25 * smoothstep(out, 0.8, 1));
      const top = 0.98 + 0.08 * Math.sin(Math.PI * t) + side - seam;
      const bottom = -0.15 + 0.25 * Math.abs(u) ** 4;
      const middle = (top + bottom) / 2 - shut * 0.12;
      // Seen from above, the front bows out a little in the middle.
      return [x, middle + v * ((top - bottom) / 2) * (1 - shut * 0.62), along + Math.sin(nose) * 0.16 * (1 - u * u)];
    },
    96,
    56
  );
  shade(skin, (x, y) => {
    const up = smoothstep(y, 0.6, 0.85);
    const seam = Math.exp(-(((Math.abs(x) - 1.35) / 0.05) ** 2)) * 0.45 * up;
    return 0.8 + smoothstep(1.35 - Math.abs(x), 0, 0.04) * up * 0.26 - seam;
  });
  return solid(skin, paints.leather);
};

/** The letter on its pillows, in the same block shape, on black velvet. */
const createLetter = () => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const pen = canvas.getContext("2d")!;
  pen.fillStyle = "#ffb12b";
  pen.fill(
    new Path2D(
      "M40 30H150C196 30 214 62 214 92C214 110 207 120 198 128C220 142 230 162 230 182C230 214 204 232 168 232H40V186H160C176 186 184 178 184 166C184 154 176 148 160 148H40ZM88 70H142C160 70 166 78 166 88C166 98 160 106 142 106H88Z"
    ),
    "evenodd"
  );
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};

/** A stuffed pillow. `pinch` draws its sides in between the corners. */
const pillow = (width: number, height: number, thick: number, pinch: number, taper = 0) => {
  const side = (sign: number) => {
    const count = 28;
    const position: number[] = [];
    const index: number[] = [];
    for (let j = 0; j <= count; j++)
      for (let i = 0; i <= count; i++) {
        const u = (i / count) * 2 - 1;
        const v = (j / count) * 2 - 1;
        const x = u * (width / 2) * (1 - pinch * (1 - v * v)) * (1 - taper * v);
        const y = v * (height / 2) * (1 - pinch * (1 - u * u));
        const full = ((1 - u ** 4) * (1 - v ** 4)) ** 0.5;
        position.push(x, y, sign * (thick / 2) * full);
        if (i < count && j < count) {
          const a = j * (count + 1) + i;
          const face = [a, a + 1, a + count + 1, a + 1, a + count + 2, a + count + 1];
          index.push(...(sign > 0 ? face : face.reverse()));
        }
      }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    return geometry;
  };
  return mergeGeometries([side(1), side(-1)])!;
};

/** A letter that lies on the front of a pillow, bent the way the pillow is. */
const badge = (size: number, thick: number, width: number, height: number, map: CanvasTexture) => {
  const count = 10;
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= count; j++)
    for (let i = 0; i <= count; i++) {
      const x = (i / count - 0.5) * size;
      const y = (j / count - 0.5) * size;
      const full = ((1 - (x / (width / 2)) ** 4) * (1 - (y / (height / 2)) ** 4)) ** 0.5;
      position.push(x, y, (thick / 2) * full + 0.012);
      uv.push(i / count, j / count);
      if (i < count && j < count) {
        const a = j * (count + 1) + i;
        index.push(a, a + 1, a + count + 1, a + 1, a + count + 2, a + count + 1);
      }
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, new MeshStandardMaterial({ map, roughness: 0.6, transparent: true, alphaTest: 0.4 }));
  mesh.name = "letter";
  return mesh;
};

/** A block with its long edges cut off, like the pads of the armrests. */
const cut = (width: number, height: number, depth: number, corner: number) => {
  const w = width / 2;
  const d = depth / 2;
  const shape = new Shape([
    new Vector2(-w + corner, -d),
    new Vector2(w - corner, -d),
    new Vector2(w, -d + corner),
    new Vector2(w, d - corner),
    new Vector2(w - corner, d),
    new Vector2(-w + corner, d),
    new Vector2(-w, d - corner),
    new Vector2(-w, -d + corner),
  ]);
  return new ExtrudeGeometry(shape, { depth: height - 0.16, bevelThickness: 0.08, bevelSize: 0.1, bevelSegments: 2 }).rotateX(-Math.PI / 2).translate(0, 0.08, 0);
};

const createArmrest = (paints: Paints, side: number) => {
  const group = new Group();
  const pad = solid(cut(0.92, 0.3, 2.5, 0.22), paints.rubber);
  pad.position.set(0, 2.62, 0.15);
  const neck = solid(new CylinderGeometry(0.46, 0.27, 0.44, 24).scale(0.8, 1, 1.25), paints.rubber);
  neck.position.y = 2.4;
  const post = solid(new RoundedBoxGeometry(0.42, 2.5, 0.72, 4, 0.16), paints.frame);
  post.position.y = 1.2;
  const sleeve = solid(new RoundedBoxGeometry(0.56, 1.5, 0.92, 4, 0.18), paints.rubber);
  sleeve.position.y = 0.2;
  const bracket = solid(new RoundedBoxGeometry(1.5, 0.22, 0.8, 3, 0.08), paints.rubber);
  bracket.position.set(-side * 0.6, -0.42, 0);
  group.add(pad, neck, post, sleeve, bracket);
  return group;
};

/** The five feet and the wheels under them. This part stays where it is when the chair turns. */
const createBase = (paints: Paints) => {
  const group = new Group();
  const foot = () => {
    const [near, far, wide] = [0.35, 3.2, 0.3];
    return loft(
      (turn, t) => {
        const angle = turn * Math.PI * 2;
        const soft = (value: number) => Math.sign(value) * Math.abs(value) ** 0.45;
        const width = lerp(wide * 1.25, wide * 0.92, t);
        const height = lerp(0.36, 0.2, t);
        // Each foot arches down from the middle to its wheel.
        const drop = 1.42 - 0.55 * t ** 2.1;
        return [soft(Math.cos(angle)) * width, drop + soft(Math.sin(angle)) * height, lerp(near, far, t)];
      },
      20,
      18
    );
  };
  const feet: BufferGeometry[] = [];
  const wheels: BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const turn = (i / 5) * Math.PI * 2 + 0.32;
    feet.push(foot().rotateY(turn));
    const wheel = (side: number) => new CylinderGeometry(0.3, 0.3, 0.2, 24).rotateZ(Math.PI / 2).translate(side * 0.16, 0.3, 0);
    const stem = new CylinderGeometry(0.1, 0.1, 0.4, 12).translate(0, 0.68, 0);
    const roll = turn * 2.7 + i;
    for (const part of [wheel(-1), wheel(1), stem]) wheels.push(part.rotateY(roll).translate(0, 0, 3.02).rotateY(turn));
  }
  const strip = (list: BufferGeometry[]) => mergeGeometries(list.map((geometry) => (geometry.deleteAttribute("uv"), geometry)))!;
  const hub = solid(new CylinderGeometry(0.56, 0.5, 0.66, 32).translate(0, 1.42, 0), paints.rubber);
  const lift = solid(new CylinderGeometry(0.36, 0.36, 1.1, 28).translate(0, 2.2, 0), paints.rubber);
  const piston = solid(new CylinderGeometry(0.21, 0.21, 1.3, 24).translate(0, 3.2, 0), paints.frame);
  group.add(solid(strip(feet), paints.frame), solid(strip(wheels), paints.rubber), hub, lift, piston);
  return group;
};

export interface Chair {
  group: Group;
  /** Everything above the wheels, which turns. */
  seat: Group;
}

export const createChair = (paints: Paints): Chair => {
  const group = new Group();
  const seat = new Group();
  seat.name = "seat";

  const cushion = createSeat(paints);
  cushion.position.set(0, 4.35, 0.25);

  const back = new Group();
  back.position.set(0, 4.75, -2.05);
  back.rotation.x = -BACK.lean;
  back.add(createBack(paints));

  const map = createLetter();
  const head = new Group();
  const headSize = [2.75, 1.75, 1.05, 0.13] as const;
  head.add(solid(pillow(...headSize), paints.velvet), badge(0.86, headSize[2], headSize[0], headSize[1], map));
  head.position.set(0, 6.98, 0.86);
  head.rotation.x = 0.06;
  const lumbar = new Group();
  const lumbarSize = [3.25, 2.45, 1.15, 0.03, 0.09] as const;
  lumbar.add(solid(pillow(...lumbarSize), paints.velvet), badge(0.98, lumbarSize[2], lumbarSize[0], lumbarSize[1], map));
  lumbar.position.set(0, 1.85, 0.98);
  lumbar.rotation.x = 0.03;
  back.add(head, lumbar);

  for (const side of [-1, 1]) {
    const arm = createArmrest(paints, side);
    arm.position.set(side * 3.12, 4.3, -0.1);
    // The knuckle where the back folds down.
    const joint = solid(new CylinderGeometry(0.82, 0.82, 0.34, 6).rotateZ(Math.PI / 2).rotateX(0.3), paints.rubber);
    joint.position.set(side * 2.52, 4.75, -2.0);
    const brace = solid(new RoundedBoxGeometry(0.2, 2.5, 1.0, 3, 0.08), paints.rubber);
    brace.position.set(side * 2.42, 5.8, -2.3);
    brace.rotation.x = -BACK.lean - 0.06;
    seat.add(arm, joint, brace);
  }

  const plate = solid(new RoundedBoxGeometry(3.6, 0.24, 3.6, 3, 0.08), paints.rubber);
  plate.position.set(0, 4.02, 0.1);
  // The footrest is folded away under the front.
  const rest = solid(new RoundedBoxGeometry(3.7, 0.72, 1.5, 6, 0.3), paints.leather);
  shade(rest.geometry, () => 0.86);
  rest.position.set(0, 3.52, 2.05);
  const rail = solid(new CylinderGeometry(0.07, 0.07, 3.4, 12).rotateX(Math.PI / 2), paints.frame);
  rail.position.set(-1.2, 3.84, 0.9);
  const otherRail = rail.clone();
  otherRail.position.x = 1.2;
  const lever = solid(new CylinderGeometry(0.06, 0.06, 2.2, 12).rotateZ(Math.PI / 2), paints.frame);
  lever.position.set(-2.7, 3.78, 0.75);
  const paddle = solid(new RoundedBoxGeometry(0.85, 0.12, 0.42, 3, 0.05), paints.rubber);
  paddle.position.set(-3.95, 3.76, 0.75);
  paddle.rotation.z = 0.12;

  seat.add(cushion, back, plate, rest, rail, otherRail, lever, paddle);
  group.add(createBase(paints), seat);
  return { group, seat };
};
