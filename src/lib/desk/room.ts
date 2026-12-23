import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  TorusGeometry,
  type Texture,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { createChair } from "./chair";
import { DESK_COLOURS } from "./colours";
import { DESK, lathe, solid, type Paints } from "./parts";

const { lerp } = MathUtils;

/** The height of the floor, with the top of the desk at 0. */
export const FLOOR = -DESK.thickness - DESK.legs;

/** The plane that carries the shadows on the floor, and where its middle is. */
export const FLOOR_SHADOW = { width: 44, depth: 36, x: 3, z: 1 };

const drawn = (width: number, height: number, draw: (pen: CanvasRenderingContext2D) => void) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};

const RUG = { width: 23, depth: 14.72 };

/** A flat-woven rug. Every shape in the middle of it is a Z, in steps, the way a kilim is woven. */
const createRug = () => {
  const [across, down] = [100, 64];
  const cell = 16;
  const { rug, rugEdge, rugLine, rugLetters } = DESK_COLOURS;
  const map = drawn(across * cell, down * cell, (pen) => {
    const block = (x: number, y: number, width: number, height: number, color: string) => {
      pen.fillStyle = color;
      pen.fillRect(x * cell, y * cell, width * cell, height * cell);
    };
    block(0, 0, across, down, rugEdge);
    block(2, 2, across - 4, down - 4, rugLine);
    // Steps, all the way around.
    for (let x = 2; x < across - 2; x += 4)
      for (const [y, dir] of [
        [2, 1],
        [down - 3, -1],
      ]) {
        block(x, y, 4, 1, rugEdge);
        block(x + 1, y + dir, 2, 1, rugEdge);
      }
    for (let y = 2; y < down - 2; y += 4)
      for (const [x, dir] of [
        [2, 1],
        [across - 3, -1],
      ]) {
        block(x, y, 1, 4, rugEdge);
        block(x + dir, y + 1, 1, 2, rugEdge);
      }
    block(6, 6, across - 12, down - 12, rugEdge);
    block(7, 7, across - 14, down - 14, rug);
    const letter = (x: number, y: number, color: string) => {
      block(x, y, 7, 2, color);
      block(x + 4, y + 2, 2, 1, color);
      block(x + 3, y + 3, 2, 1, color);
      block(x + 2, y + 4, 2, 1, color);
      block(x + 1, y + 5, 2, 1, color);
      block(x, y + 6, 7, 2, color);
    };
    for (let row = 0; row < 5; row++)
      for (let column = 0; column < 9; column++) letter(9.5 + column * 9.25, 8 + row * 10, rugLetters[(column + row * 2) % rugLetters.length]);
    // The weave.
    pen.fillStyle = "rgb(0 0 0 / 0.05)";
    for (let y = 0; y < down * cell; y += 4) pen.fillRect(0, y, across * cell, 1.6);
  });
  const group = new Group();
  const cloth = new Mesh(new PlaneGeometry(RUG.width, RUG.depth), new MeshStandardMaterial({ map, roughness: 1 }));
  cloth.rotation.x = -Math.PI / 2;
  cloth.position.y = 0.02;
  const tassels: BufferGeometry[] = [];
  for (const side of [-1, 1])
    for (let i = 0; i < 40; i++) {
      const long = 0.7 + 0.12 * Math.sin(i * 7.3);
      const tassel = new PlaneGeometry(long, 0.14).rotateX(-Math.PI / 2).rotateY(0.1 * Math.sin(i * 3.1));
      tassels.push(tassel.translate(side * (RUG.width / 2 + long / 2 - 0.03), 0.015, ((i + 0.5) / 40 - 0.5) * (RUG.depth - 0.3)));
    }
  const fringe = new Mesh(mergeGeometries(tassels)!, new MeshStandardMaterial({ color: rugLine, roughness: 1 }));
  group.add(cloth, fringe);
  return group;
};

/** A cabin suitcase with a sticker from everywhere in his story. */
const createSuitcase = (paints: Paints) => {
  const group = new Group();
  const [width, height, depth] = [3.7, 5.1, 2.2];
  const body = new Group();
  body.position.y = 0.55 + height / 2;
  body.add(solid(new RoundedBoxGeometry(width, height, depth, 6, 0.42), paints.case));
  const ribs: BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) ribs.push(new RoundedBoxGeometry(0.16, height - 0.9, depth + 0.1, 2, 0.06).translate((i - 4) * 0.37, 0, 0));
  const zip = new RoundedBoxGeometry(width + 0.03, height + 0.03, 0.12, 4, 0.05);
  body.add(solid(mergeGeometries(ribs)!, paints.rib), solid(zip, paints.ink));

  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-poster") || "serif";
  const sticker = (words: string, ground: string, text: string, w: number, x: number, y: number, turn: number, round = false) => {
    const h = round ? w : w * 0.42;
    const map = drawn(512, Math.round((512 * h) / w), (pen) => {
      const { width: full, height: tall } = pen.canvas;
      pen.fillStyle = DESK_COLOURS.white;
      pen.beginPath();
      if (round) pen.arc(full / 2, tall / 2, full / 2, 0, 7);
      else pen.roundRect(0, 0, full, tall, 34);
      pen.fill();
      pen.fillStyle = ground;
      pen.beginPath();
      if (round) pen.arc(full / 2, tall / 2, full / 2 - 20, 0, 7);
      else pen.roundRect(18, 18, full - 36, tall - 36, 22);
      pen.fill();
      pen.font = `100px ${family}`;
      const size = Math.min(round ? 190 : 150, (100 * full * 0.76) / pen.measureText(words).width);
      pen.font = `${size}px ${family}`;
      pen.fillStyle = text;
      pen.textAlign = "center";
      pen.textBaseline = "middle";
      pen.fillText(words, full / 2, tall / 2 + size * 0.05);
    });
    const mesh = new Mesh(new PlaneGeometry(w, h), new MeshStandardMaterial({ map, roughness: 0.45, transparent: true, alphaTest: 0.5 }));
    mesh.position.set(x, y, depth / 2 + 0.1 + body.children.length * 0.004);
    mesh.rotation.z = turn;
    body.add(mesh);
  };
  const { white, ink, cover, gold, mug, top } = DESK_COLOURS;
  sticker("Istanbul", top, white, 2.1, -0.45, 1.55, 0.12);
  sticker("Paris", cover, ink, 1.65, 0.72, 0.62, -0.16);
  sticker("Karachi", gold, ink, 1.95, -0.55, -0.35, -0.07);
  sticker("Islamabad", mug, top, 2.2, 0.4, -1.45, 0.09);

  const handle = new Group();
  for (const side of [-1, 1]) {
    const rod = solid(new CylinderGeometry(0.08, 0.08, 0.9, 12), paints.edge);
    rod.position.set(side * 0.75, 0.45, 0);
    handle.add(rod);
  }
  const grip = solid(new RoundedBoxGeometry(1.95, 0.34, 0.42, 4, 0.14), paints.ink);
  grip.position.y = 0.85;
  handle.add(grip);
  handle.position.set(0, 0.55 + height - 0.2, -0.5);
  const wheels: BufferGeometry[] = [];
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      wheels.push(new CylinderGeometry(0.27, 0.27, 0.26, 20).rotateZ(Math.PI / 2).translate(x * 1.4, 0.27, z * 0.68));
      wheels.push(new RoundedBoxGeometry(0.44, 0.34, 0.5, 2, 0.08).toNonIndexed().translate(x * 1.4, 0.52, z * 0.68));
    }
  const strip = wheels.map((wheel) => (wheel.index ? wheel.toNonIndexed() : wheel));
  group.add(body, handle, solid(mergeGeometries(strip)!, paints.ink));
  return group;
};

/** A standard lamp: a heavy foot, a thin pole and a pleated shade with a cord to pull. */
export const createStandardLamp = (paints: Paints) => {
  const group = new Group();
  const foot = solid(
    lathe([
      [0, 0],
      [1.35, 0],
      [1.42, 0.06],
      [1.38, 0.18],
      [0.3, 0.34],
      [0.12, 0.6],
      [0, 0.6],
    ]),
    paints.legs
  );
  const pole = solid(new CylinderGeometry(0.075, 0.075, 13.6, 18).translate(0, 7, 0), paints.legs);
  // Pleats: the shade goes in and out as it goes around.
  const folds = 44;
  const steps = folds * 4;
  const rows = 6;
  const position: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i < steps; i++) {
      const t = j / rows;
      const angle = (i / steps) * Math.PI * 2;
      const radius = lerp(1.95, 1.05, t) + Math.cos(angle * folds) * lerp(0.075, 0.04, t);
      position.push(Math.cos(angle) * radius, lerp(-1.25, 1.25, t), Math.sin(angle) * radius);
      if (j < rows) {
        const a = j * steps + i;
        const b = j * steps + ((i + 1) % steps);
        index.push(a, a + steps, b, b, a + steps, b + steps);
      }
    }
  const pleats = new BufferGeometry();
  pleats.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  pleats.setIndex(index);
  pleats.computeVertexNormals();
  paints.shade.side = DoubleSide;
  const shadeOf = solid(pleats, paints.shade);
  shadeOf.name = "shade";
  shadeOf.receiveShadow = false;
  const head = new Group();
  head.name = "head";
  head.position.y = 14;
  const ring = (radius: number, y: number) => {
    const mesh = solid(new TorusGeometry(radius, 0.05, 8, 64).rotateX(Math.PI / 2), paints.legs);
    mesh.position.y = y;
    return mesh;
  };
  const cord = solid(new CylinderGeometry(0.018, 0.018, 1.5, 8), paints.gold);
  cord.position.set(0.6, -1.7, 0.7);
  const pull = solid(new CylinderGeometry(0.03, 0.1, 0.26, 16), paints.gold);
  pull.position.set(0.6, -2.55, 0.7);
  head.add(shadeOf, ring(1.97, -1.27), ring(1.06, 1.27), cord, pull);
  group.add(foot, pole, head);
  return group;
};

export interface Room {
  group: Group;
  things: Record<"chair" | "standard" | "suitcase" | "rug", Group>;
}

/** How the chair is turned when nobody touches it: away from the desk, towards the visitor. */
export const CHAIR_TURN = -0.62;

/** What stands around the desk: Zuhayr's chair, a rug, a standard lamp and the suitcase that comes along with a laptop. */
export const createRoom = (paints: Paints): Room => {
  const group = new Group();
  group.position.y = FLOOR;
  const rug = createRug();
  rug.position.set(0.6, 0, 4.2);
  rug.rotation.y = 0.05;
  const { group: chair, seat } = createChair(paints);
  chair.position.set(6.7, 0.04, 9.6);
  seat.rotation.y = CHAIR_TURN;
  const standard = createStandardLamp(paints);
  standard.position.set(14.7, 0, -1);
  const suitcase = createSuitcase(paints);
  suitcase.position.set(-8.8, 0.02, 6.2);
  suitcase.rotation.y = -0.1;
  group.add(rug, chair, standard, suitcase);
  return { group, things: { chair, standard, suitcase, rug } };
};

/** The shadows on the floor and the rug, drawn ahead of time like the ones on the desk. */
export const createFloorShadows = (texture: Texture) => {
  const { width, depth, x, z } = FLOOR_SHADOW;
  const plane = new Mesh(
    new PlaneGeometry(width, depth),
    new MeshBasicMaterial({ color: DESK_COLOURS.shadow, alphaMap: texture, transparent: true, depthWrite: false, toneMapped: false })
  );
  plane.rotation.x = -Math.PI / 2;
  plane.position.set(x, FLOOR + 0.045, z);
  return plane;
};

/** The light a lamp throws on the floor, for when the room is dark. */
export const createPool = (radius: number) => {
  const map = drawn(256, 256, (pen) => {
    const light = pen.createRadialGradient(128, 128, 0, 128, 128, 128);
    for (const [stop, strength] of [
      [0, 1],
      [0.35, 0.62],
      [0.7, 0.18],
      [1, 0],
    ])
      light.addColorStop(stop, `rgb(255 255 255 / ${strength})`);
    pen.fillStyle = light;
    pen.fillRect(0, 0, 256, 256);
  });
  const pool = new Mesh(
    new PlaneGeometry(radius * 2, radius * 2),
    new MeshBasicMaterial({ color: DESK_COLOURS.pool, map, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })
  );
  pool.rotation.x = -Math.PI / 2;
  return pool;
};
