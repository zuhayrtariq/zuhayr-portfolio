import {
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  type Material,
  type Texture,
  CanvasTexture,
  SRGBColorSpace,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { DESK_COLOURS, type RoomColours } from "./colours";
import { LAPTOP } from "./sizes";

/** Everything is modelled in decimetres, at the size of the real thing: a 14-inch laptop is 3.12 wide. */

const paint = (color: number | string, roughness = 0.5, metalness = 0) =>
  new MeshStandardMaterial({ color, roughness, metalness });

/** Each thing on the desk has a colour of its own, the way things on a desk do. See colours.ts. */
export const createPaints = () => ({
  top: paint(DESK_COLOURS.top, 0.62),
  legs: paint(DESK_COLOURS.legs, 0.45),
  shell: paint(DESK_COLOURS.shell, 0.34, 0.15),
  edge: paint(DESK_COLOURS.edge, 0.4, 0.15),
  key: paint(DESK_COLOURS.key, 0.55),
  ink: paint(DESK_COLOURS.ink, 0.38),
  white: paint(DESK_COLOURS.white, 0.45),
  board: paint(DESK_COLOURS.board, 0.42),
  lamp: paint(DESK_COLOURS.lamp, 0.36),
  mug: paint(DESK_COLOURS.mug, 0.3),
  pot: paint(DESK_COLOURS.pot, 0.5),
  leaf: paint(DESK_COLOURS.leaf, 0.6),
  cover: paint(DESK_COLOURS.cover, 0.6),
  gold: paint(DESK_COLOURS.gold, 0.3, 0.35),
  cord: paint(DESK_COLOURS.cord, 0.3, 0.35),
  trim: paint(DESK_COLOURS.trim, 0.38),
  leather: new MeshStandardMaterial({ color: DESK_COLOURS.leather, roughness: 0.52, vertexColors: true }),
  velvet: paint(DESK_COLOURS.velvet, 0.95),
  frame: paint(DESK_COLOURS.frame, 0.34, 0.25),
  rubber: paint(DESK_COLOURS.rubber, 0.55),
  shade: paint(DESK_COLOURS.shade, 0.8),
  case: paint(DESK_COLOURS.case, 0.42),
  rib: paint(DESK_COLOURS.rib, 0.42),
  rugLine: paint(DESK_COLOURS.rugLine, 1),
});
export type Paints = ReturnType<typeof createPaints>;

/** A texture drawn in the colours of the room, which `draw` in its userData does again for another set of them. */
export const drawn = (width: number, height: number, draw: (pen: CanvasRenderingContext2D, colours: RoomColours) => void) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  const pen = canvas.getContext("2d")!;
  texture.userData.draw = (colours: RoomColours) => {
    pen.clearRect(0, 0, width, height);
    draw(pen, colours);
    texture.needsUpdate = true;
  };
  texture.userData.draw(DESK_COLOURS);
  return texture;
};

/** Paints everything over in the colours of the other look. */
export const repaint = (paints: Paints, colours: RoomColours) => {
  for (const key of Object.keys(paints) as (keyof Paints)[]) paints[key].color.set(colours[key]);
  paints.shade.emissive.set(colours.lit);
};

/** A flat rectangle with round corners, facing +z, with its picture coordinates running from 0 to 1. */
export const plate = (width: number, height: number, radius: number) => {
  const x = -width / 2;
  const y = -height / 2;
  const shape = new Shape()
    .moveTo(x + radius, y)
    .lineTo(x + width - radius, y)
    .quadraticCurveTo(x + width, y, x + width, y + radius)
    .lineTo(x + width, y + height - radius)
    .quadraticCurveTo(x + width, y + height, x + width - radius, y + height)
    .lineTo(x + radius, y + height)
    .quadraticCurveTo(x, y + height, x, y + height - radius)
    .lineTo(x, y + radius)
    .quadraticCurveTo(x, y, x + radius, y);
  const geometry = new ShapeGeometry(shape, 8);
  const position = geometry.getAttribute("position");
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    uv[i * 2] = position.getX(i) / width + 0.5;
    uv[i * 2 + 1] = position.getY(i) / height + 0.5;
  }
  geometry.setAttribute("uv", new BufferAttribute(uv, 2));
  return geometry;
};

/** A slab lying down, with corners of `radius` seen from above and a softened edge. Its underside is at y = 0. */
export const slab = (width: number, depth: number, height: number, radius: number, soft = 0.03) => {
  const w = width / 2 - soft;
  const d = depth / 2 - soft;
  const r = Math.min(radius, w, d);
  const shape = new Shape();
  shape.moveTo(-w + r, -d);
  shape.lineTo(w - r, -d);
  shape.absarc(w - r, -d + r, r, -Math.PI / 2, 0, false);
  shape.lineTo(w, d - r);
  shape.absarc(w - r, d - r, r, 0, Math.PI / 2, false);
  shape.lineTo(-w + r, d);
  shape.absarc(-w + r, d - r, r, Math.PI / 2, Math.PI, false);
  shape.lineTo(-w, -d + r);
  shape.absarc(-w + r, -d + r, r, Math.PI, Math.PI * 1.5, false);
  const geometry = new ExtrudeGeometry(shape, {
    depth: height - soft * 2,
    bevelThickness: soft,
    bevelSize: soft,
    bevelSegments: 4,
    curveSegments: 10,
  });
  return geometry.rotateX(-Math.PI / 2).translate(0, soft, 0);
};

export const solid = (geometry: BufferGeometry, material: Material) => {
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
};

/** Rows of keys, as one piece. The numbers are key widths, in the width of a letter key. */
const keyboard = (width: number, depth: number) => {
  const rows = [
    Array<number>(14).fill(1),
    [...Array<number>(13).fill(1), 1.5],
    [1.5, ...Array<number>(13).fill(1)],
    [1.8, ...Array<number>(11).fill(1), 1.8],
    [2.3, ...Array<number>(10).fill(1), 2.3],
    [1, 1, 1, 1.25, 5, 1.25, 1, 1, 1, 1],
  ];
  const gap = width / 90;
  const step = depth / rows.length;
  const keys = rows.flatMap((row, line) => {
    const unit = (width - gap * (row.length - 1)) / row.reduce((sum, key) => sum + key, 0);
    let x = -width / 2;
    return row.map((key) => {
      const size = key * unit;
      const geometry = new RoundedBoxGeometry(size, 0.03, step - gap, 1, 0.012);
      geometry.translate(x + size / 2, 0, -depth / 2 + step * (line + 0.5));
      x += size + gap;
      return geometry;
    });
  });
  return mergeGeometries(keys)!;
};

const glass = () => new MeshBasicMaterial({ color: DESK_COLOURS.ink, toneMapped: false });

/** Puts a picture on a screen, as wide as the screen and starting from its top. */
export const show = (screen: Mesh, texture: Texture) => {
  const { width, height } = texture.image as { width: number; height: number };
  const { aspect } = screen.userData as { aspect: number };
  texture.repeat.set(1, Math.min(1, width / aspect / height));
  texture.offset.set(0, 1 - texture.repeat.y);
  const material = screen.material as MeshBasicMaterial;
  material.map = texture;
  material.color.set("#ffffff");
  material.needsUpdate = true;
};

const screenOf = (width: number, height: number, radius: number) => {
  const screen = new Mesh(plate(width, height, radius), glass());
  screen.userData.aspect = width / height;
  screen.userData.width = width;
  return screen;
};

/** A laptop, open to `angle` degrees. Its hinge runs along the back. */
export const createLaptop = (paints: Paints, angle = 108) => {
  const { width, depth, base, lid } = LAPTOP;
  const group = new Group();
  group.add(solid(slab(width, depth, base, 0.14, 0.028), paints.shell));

  const well = solid(plate(2.74, 1.06, 0.05), paints.edge);
  well.rotation.x = -Math.PI / 2;
  well.position.set(0, base + 0.002, -0.32);
  const keys = solid(keyboard(2.68, 1.0), paints.key);
  keys.position.set(0, base + 0.008, -0.32);
  const pad = solid(plate(1.24, 0.74, 0.05), paints.edge);
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0, base + 0.002, 0.64);
  well.castShadow = pad.castShadow = false;
  group.add(well, keys, pad);

  // The lid is modelled lying shut and then turned about its hinge. Its name lets the room scripts find it.
  const hinge = new Group();
  hinge.name = "lid";
  hinge.position.set(0, base, -depth / 2 + 0.03);
  const cover = solid(slab(width, depth - 0.03, lid, 0.14, 0.02).translate(0, 0, depth / 2 - 0.015), paints.shell);
  const bezel = new Mesh(plate(width - 0.06, depth - 0.1, 0.11), paints.ink);
  bezel.rotation.x = Math.PI / 2;
  bezel.position.set(0, -0.002, depth / 2 - 0.02);
  const screen = screenOf(width - 0.2, (width - 0.2) / 1.6, 0.06);
  screen.rotation.x = Math.PI / 2;
  screen.position.set(0, -0.006, depth / 2 + 0.02);
  hinge.add(cover, bezel, screen);
  hinge.rotation.x = (-angle * Math.PI) / 180;
  group.add(hinge);
  return { group, screen, hinge };
};

/** A closed laptop, for piling up. A picture can cover its lid. */
export const createClosedLaptop = (paints: Paints, body: Material = paints.shell, cover?: Texture) => {
  const { width, depth, base, lid } = LAPTOP;
  const group = new Group();
  const top = solid(slab(width, depth, lid, 0.14, 0.02), body);
  top.position.y = base + 0.012;
  const seam = solid(slab(width - 0.05, depth - 0.05, 0.03, 0.12, 0.005), paints.ink);
  seam.position.y = base - 0.008;
  group.add(solid(slab(width, depth, base, 0.14, 0.028), body), seam, top);
  if (cover) {
    const sticker = new Mesh(plate(width - 0.05, depth - 0.05, 0.12), new MeshStandardMaterial({ map: cover, roughness: 0.42, metalness: 0.05 }));
    sticker.rotation.x = -Math.PI / 2;
    sticker.position.y = base + 0.012 + lid + 0.002;
    sticker.receiveShadow = true;
    group.add(sticker);
  }
  return group;
};

/** A 27-inch monitor, held up by an arm clamped to the back edge of the desk. */
export const createMonitor = (paints: Paints) => {
  const group = new Group();
  const head = new Group();
  const body = solid(new RoundedBoxGeometry(6.12, 3.58, 0.2, 5, 0.09), paints.shell);
  const bezel = new Mesh(plate(6.0, 3.46, 0.07), paints.ink);
  bezel.position.z = 0.102;
  const screen = screenOf(5.86, 5.86 / 1.78, 0.03);
  screen.position.z = 0.108;
  const back = solid(new RoundedBoxGeometry(2.1, 1.5, 0.3, 4, 0.1), paints.edge);
  back.position.z = -0.2;
  head.add(body, bezel, screen, back);
  head.position.set(0, 3.85, 0.1);
  head.rotation.x = -0.05;
  // The arm: a clamp on the desk edge, an upright, and two links that reach the head.
  const link = (a: Vector3, b: Vector3, thick: number) => {
    const length = a.distanceTo(b);
    const piece = solid(new RoundedBoxGeometry(thick, thick * 0.84, length + thick * 0.8, 2, thick * 0.3), paints.rubber);
    piece.position.copy(a).add(b).multiplyScalar(0.5);
    piece.lookAt(b);
    return piece;
  };
  const joint = (at: Vector3) => {
    const piece = solid(new CylinderGeometry(0.19, 0.19, 0.46, 18), paints.rubber);
    piece.position.copy(at);
    return piece;
  };
  const clamp = solid(new RoundedBoxGeometry(0.7, 0.36, 0.72, 2, 0.07), paints.rubber);
  clamp.position.set(0, 0.15, -2.3);
  const grip = solid(new RoundedBoxGeometry(0.48, 0.72, 0.4, 2, 0.07), paints.rubber);
  grip.position.set(0, -0.28, -2.5);
  const post = solid(new CylinderGeometry(0.16, 0.16, 2.35, 18), paints.rubber);
  post.position.set(0, 1.5, -2.3);
  const shoulder = new Vector3(0, 2.6, -2.3);
  const elbow = new Vector3(0.8, 3.3, -1.3);
  const wrist = new Vector3(0, 3.62, -0.42);
  const plateMount = solid(new RoundedBoxGeometry(0.88, 0.88, 0.14, 2, 0.05), paints.rubber);
  plateMount.position.set(0, 3.68, -0.38);
  group.add(head, clamp, grip, post, joint(shoulder), link(shoulder, elbow, 0.3), joint(elbow), link(elbow, wrist, 0.3), plateMount);
  return { group, screen };
};

export const createMini = (paints: Paints) => {
  const group = new Group();
  const base = solid(slab(1.02, 1.02, 0.06, 0.24, 0.01), paints.ink);
  const body = solid(slab(1.27, 1.27, 0.46, 0.32, 0.03), paints.shell);
  body.position.y = 0.05;
  const light = new Mesh(new CylinderGeometry(0.014, 0.014, 0.01, 12), new MeshBasicMaterial({ color: "#ffffff" }));
  light.rotation.x = Math.PI / 2;
  light.position.set(0.44, 0.2, 0.636);
  light.name = "light";
  group.add(base, body, light);
  return group;
};

export const createKeyboard = (paints: Paints) => {
  const group = new Group();
  const keys = solid(keyboard(2.7, 1.0), paints.white);
  keys.position.y = 0.1;
  group.add(solid(slab(2.84, 1.14, 0.09, 0.1, 0.02), paints.board), keys);
  return group;
};

/** A Magic Mouse: a low white pebble on a thin dark base. */
export const createMouse = (paints: Paints) => {
  const group = new Group();
  const base = solid(slab(0.52, 1.06, 0.05, 0.24, 0.012), paints.ink);
  const body = solid(slab(0.57, 1.13, 0.19, 0.27, 0.075), paints.white);
  body.position.y = 0.03;
  group.add(base, body);
  return group;
};

export const lathe = (points: [number, number][], segments = 48) =>
  new LatheGeometry(
    points.map(([x, y]) => new Vector2(x, y)),
    segments
  );

export const createMug = (paints: Paints) => {
  const group = new Group();
  const cup = solid(
    lathe([
      [0, 0],
      [0.36, 0],
      [0.4, 0.04],
      [0.42, 0.9],
      [0.405, 0.92],
      [0.38, 0.9],
      [0.36, 0.1],
      [0, 0.08],
    ]),
    paints.mug
  );
  const drink = new Mesh(new CylinderGeometry(0.378, 0.378, 0.01, 40), paints.ink);
  drink.position.y = 0.74;
  const handle = solid(new TorusGeometry(0.25, 0.055, 14, 32, Math.PI), paints.mug);
  handle.rotation.z = -Math.PI / 2;
  handle.position.set(0.4, 0.47, 0);
  group.add(cup, drink, handle);
  return group;
};

/** A desk lamp with a straight arm and a bell of a shade. */
export const createLamp = (paints: Paints) => {
  const group = new Group();
  const base = solid(
    lathe([
      [0, 0],
      [0.92, 0],
      [0.95, 0.04],
      [0.93, 0.12],
      [0.12, 0.16],
      [0, 0.16],
    ]),
    paints.lamp
  );
  const pole = solid(new CylinderGeometry(0.055, 0.055, 4.6, 20), paints.lamp);
  pole.position.y = 2.4;
  const joint = solid(new CylinderGeometry(0.13, 0.13, 0.22, 24), paints.trim);
  joint.rotation.x = Math.PI / 2;
  joint.position.y = 4.7;
  const arm = new Group();
  arm.position.y = 4.7;
  arm.rotation.z = -1.22;
  const rod = solid(new CylinderGeometry(0.05, 0.05, 2.5, 20), paints.lamp);
  rod.position.y = 1.0;
  arm.add(rod);
  const shade = solid(
    lathe([
      [0.14, 0.62],
      [0.2, 0.6],
      [0.3, 0.42],
      [0.78, -0.12],
      [0.8, -0.2],
      [0.77, -0.2],
      [0.26, 0.38],
      [0.1, 0.5],
    ]),
    paints.lamp
  );
  (shade.material as MeshStandardMaterial).side = DoubleSide;
  const bulb = new Mesh(new SphereGeometry(0.2, 24, 16), new MeshBasicMaterial({ color: "#ffffff" }));
  const head = new Group();
  head.name = "head";
  bulb.name = "bulb";
  head.add(shade, bulb);
  head.position.set(2.05, 5.4, 0);
  head.rotation.z = 0.28;
  group.add(base, pole, joint, arm, head);
  return group;
};

/** A plant with paddle leaves, each bent over its own length. */
export const createPlant = (paints: Paints) => {
  const group = new Group();
  const pot = solid(
    lathe([
      [0, 0],
      [0.5, 0],
      [0.54, 0.05],
      [0.66, 1.0],
      [0.63, 1.03],
      [0.58, 1.0],
      [0.56, 0.86],
      [0, 0.86],
    ]),
    paints.pot
  );
  group.add(pot);
  const leaves: BufferGeometry[] = [];
  const leaf = (length: number, width: number, turn: number, lean: number, droop: number) => {
    const along = 14;
    const across = 4;
    const position: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= along; i++) {
      const t = i / along;
      // A stalk for the first third, then the blade.
      const blade = Math.max(0, (t - 0.32) / 0.68);
      const half = 0.022 + width * Math.sin(Math.PI * Math.min(1, blade ** 0.8)) * 0.5;
      const angle = lean + droop * t * t;
      const reach = length * t;
      for (let j = 0; j <= across; j++) {
        const s = j / across - 0.5;
        const fold = Math.abs(s) * half * 0.5;
        position.push(s * 2 * half, Math.cos(angle * 0.7) * reach + fold, Math.sin(angle * 0.7) * reach);
        if (i < along && j < across) {
          const a = i * (across + 1) + j;
          index.push(a, a + 1, a + across + 1, a + 1, a + across + 2, a + across + 1);
        }
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    leaves.push(geometry.rotateY(turn).translate(0, 0.85, 0));
  };
  leaf(3.3, 0.72, 0.3, 0.1, 0.5);
  leaf(2.9, 0.7, 1.5, 0.3, 0.8);
  leaf(2.7, 0.66, 2.7, 0.34, 0.8);
  leaf(3.0, 0.7, 4.0, 0.24, 0.7);
  leaf(2.4, 0.62, 5.2, 0.42, 0.9);
  leaf(1.9, 0.54, 0.9, 0.62, 0.9);
  leaf(1.8, 0.5, 3.4, 0.66, 0.9);
  const foliage = solid(mergeGeometries(leaves)!, paints.leaf);
  paints.leaf.side = DoubleSide;
  group.add(foliage);
  return group;
};

export const createNotebook = (paints: Paints) => {
  const group = new Group();
  const pages = solid(slab(1.44, 2.04, 0.12, 0.05, 0.01), paints.white);
  pages.position.y = 0.02;
  const cover = solid(slab(1.5, 2.1, 0.03, 0.08, 0.01), paints.cover);
  cover.position.y = 0.135;
  const pen = solid(new CylinderGeometry(0.045, 0.045, 1.4, 16), paints.ink);
  pen.rotation.set(Math.PI / 2, 0, 0.5);
  pen.position.set(0.1, 0.21, 0.1);
  group.add(solid(slab(1.5, 2.1, 0.03, 0.08, 0.01), paints.cover), pages, cover, pen);
  return group;
};

/** A photo in a frame, leaning back on its own leg. The photo is set later, with `show`. */
export const createFrame = (paints: Paints) => {
  const group = new Group();
  const lean = new Group();
  const [width, height] = [1.72, 2.3];
  const border = solid(new RoundedBoxGeometry(width, height, 0.1, 3, 0.03), paints.white);
  border.position.y = height / 2;
  const photo = screenOf(width - 0.24, height - 0.24, 0.005);
  photo.position.set(0, height / 2, 0.052);
  lean.add(border, photo);
  lean.rotation.x = -0.2;
  const leg = solid(new RoundedBoxGeometry(0.5, 1.6, 0.05, 2, 0.02), paints.edge);
  leg.position.set(0, 0.72, -0.62);
  leg.rotation.x = 0.42;
  group.add(lean, leg);
  return { group, photo };
};

/** A gold medal on its ribbon. It hangs from its own origin. */
export const createMedal = (paints: Paints) => {
  const group = new Group();
  const drop = 1.75;
  for (const side of [-1, 1]) {
    const strip = solid(new RoundedBoxGeometry(0.2, drop, 0.02, 1, 0.008), paints.white);
    strip.position.set(side * 0.095, -drop / 2, side * 0.012);
    strip.rotation.z = side * 0.085;
    group.add(strip);
  }
  const disc = solid(new CylinderGeometry(0.46, 0.46, 0.07, 48), paints.gold);
  const rim = solid(new TorusGeometry(0.43, 0.045, 12, 48), paints.gold);
  disc.rotation.x = Math.PI / 2;
  disc.position.y = rim.position.y = -drop - 0.4;
  rim.position.z = 0.03;
  group.add(disc, rim);
  return group;
};

/** The desk is an L: the main run, and a wing that comes forward from its left end. */
export const DESK = { width: 21, depth: 9, thickness: 0.36, legs: 7, wing: { width: 6, length: 16 } };

/** The L-shaped top as one piece, lying down with its underside at y = 0, like `slab`. */
const lTop = (height: number, radius: number, soft = 0.06) => {
  const { width, depth, wing } = DESK;
  const w = width / 2 - soft;
  const d = depth / 2 - soft;
  const edge = -width / 2 + wing.width - soft; // the wing's inner edge
  const front = -depth / 2 + wing.length - soft; // how far forward the wing comes
  const r = radius;
  const bend = 0.3; // the inside corner
  // The shape lies in x/y and is tipped over, so y here runs along -z.
  const shape = new Shape();
  shape.moveTo(-w + r, -front);
  shape.lineTo(edge - r, -front);
  shape.absarc(edge - r, -front + r, r, -Math.PI / 2, 0, false);
  shape.lineTo(edge, -d - bend);
  shape.absarc(edge + bend, -d - bend, bend, Math.PI, Math.PI / 2, true);
  shape.lineTo(w - r, -d);
  shape.absarc(w - r, -d + r, r, -Math.PI / 2, 0, false);
  shape.lineTo(w, d - r);
  shape.absarc(w - r, d - r, r, 0, Math.PI / 2, false);
  shape.lineTo(-w + r, d);
  shape.absarc(-w + r, d - r, r, Math.PI / 2, Math.PI, false);
  shape.lineTo(-w, -front + r);
  shape.absarc(-w + r, -front + r, r, Math.PI, Math.PI * 1.5, false);
  const geometry = new ExtrudeGeometry(shape, {
    depth: height - soft * 2,
    bevelThickness: soft,
    bevelSize: soft,
    bevelSegments: 4,
    curveSegments: 10,
  });
  return geometry.rotateX(-Math.PI / 2).translate(0, soft, 0);
};

/** The table itself. Its top is at y = 0. */
export const createTable = (paints: Paints) => {
  const { width, depth, thickness, legs, wing } = DESK;
  const group = new Group();
  const top = solid(lTop(thickness, 0.5), paints.top);
  top.position.y = -thickness;
  // Its shadows are drawn ahead of time, by scripts/bake-desk.mjs, and lie on it as a picture.
  top.receiveShadow = false;
  group.add(top);
  // Steel sled legs: two posts, a runner on the floor and a brace under the top.
  const sled = (x: number, z: number, along: "x" | "z", span: number) => {
    const leg = new Group();
    for (const end of [-1, 1]) {
      const post = solid(new RoundedBoxGeometry(0.4, legs, 0.4, 2, 0.07), paints.legs);
      post.position.set(along === "x" ? (end * span) / 2 : 0, -thickness - legs / 2, along === "z" ? (end * span) / 2 : 0);
      leg.add(post);
    }
    const runner = solid(
      new RoundedBoxGeometry(along === "x" ? span + 1.3 : 0.46, 0.26, along === "z" ? span + 1.3 : 0.46, 2, 0.09),
      paints.legs
    );
    runner.position.y = -thickness - legs + 0.13;
    const brace = solid(new RoundedBoxGeometry(along === "x" ? span : 0.32, 0.24, along === "z" ? span : 0.32, 2, 0.07), paints.legs);
    brace.position.y = -thickness - 0.28;
    leg.add(runner, brace);
    for (const part of leg.children) (part as Mesh).receiveShadow = false;
    leg.position.set(x, 0, z);
    return leg;
  };
  group.add(
    sled(width / 2 - 1.2, 0, "z", depth - 2.8),
    sled(-width / 2 + 1.2, 0, "z", depth - 2.8),
    sled(-width / 2 + wing.width / 2, -depth / 2 + wing.length - 1.1, "x", wing.width - 2.4)
  );
  return group;
};

/** The wide mat the keyboard and mouse live on. */
export const createDeskMat = (paints: Paints) => {
  const group = new Group();
  group.add(solid(slab(7.2, 3.3, 0.045, 0.3, 0.012), paints.rubber));
  return group;
};

/** A ring light for calls, on a scissor boom arm clamped to the edge of the desk, like the real one. */
export const createRingLight = (paints: Paints) => {
  const group = new Group();
  const link = (a: Vector3, b: Vector3, thick: number) => {
    const length = a.distanceTo(b);
    const piece = solid(new RoundedBoxGeometry(thick, thick * 0.8, length + thick * 0.6, 2, thick * 0.3), paints.rubber);
    piece.position.copy(a).add(b).multiplyScalar(0.5);
    piece.lookAt(b);
    return piece;
  };
  const joint = (at: Vector3) => {
    const piece = solid(new CylinderGeometry(0.16, 0.16, 0.38, 16), paints.rubber);
    piece.position.copy(at);
    piece.rotation.z = Math.PI / 2;
    return piece;
  };
  const clamp = solid(new RoundedBoxGeometry(0.56, 0.3, 0.56, 2, 0.06), paints.rubber);
  clamp.position.y = 0.13;
  const grip = solid(new RoundedBoxGeometry(0.4, 0.62, 0.36, 2, 0.06), paints.rubber);
  grip.position.set(0, -0.24, -0.18);
  const post = solid(new CylinderGeometry(0.09, 0.1, 1.0, 14), paints.rubber);
  post.position.y = 0.6;
  const shoulder = new Vector3(0, 1.05, 0);
  const elbow = new Vector3(0, 2.75, 1.15);
  const wrist = new Vector3(0, 4.1, 0.3);
  const head = new Group();
  head.position.copy(wrist).add(new Vector3(0, 0.3, -0.05));
  head.rotation.x = -0.22;
  const ring = solid(new TorusGeometry(1.5, 0.13, 14, 56), paints.rubber);
  const lit = new Mesh(
    new TorusGeometry(1.48, 0.08, 10, 56),
    new MeshStandardMaterial({ color: "#fffbef", roughness: 0.35, emissive: "#fff3d2", emissiveIntensity: 0.55 })
  );
  lit.position.z = 0.09;
  const holder = solid(new RoundedBoxGeometry(0.42, 0.78, 0.12, 2, 0.05), paints.rubber);
  head.add(ring, lit, holder);
  group.add(clamp, grip, post, joint(shoulder), link(shoulder, elbow, 0.22), joint(elbow), link(elbow, wrist, 0.22), joint(wrist), head);
  return group;
};
