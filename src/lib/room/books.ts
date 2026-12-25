import { BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, Quaternion, Vector3, type Texture } from "three";
import { STRENGTHS } from "@/constants/strengths";
import type { HandGoal } from "./person";
import type { Interior } from "./interior";
import type { Lighting } from "./lighting";
import { ease, mix } from "./numbers";
import { pictureOf } from "./paper";
import { fit, grain, INK, lines, round, sheet, write, type Fonts, type Pen } from "./pen";
import { SHADOWS } from "./layers";
import { cubeUniform, surfaceMaterial } from "./surface";
import type { RoomAbout } from "./types";

const DEEP = 0.215;

/** What is drawn on the left page of each book, in the order of the strengths. */
const PICTURES: ((pen: Pen, w: number, h: number, fonts: Fonts) => void)[] = [
  // Research: three ways to solve it, and the one that is chosen.
  (pen, w, h, fonts) => {
    [0.86, 0.58, 0.34].forEach((v, i) => {
      round(pen, w * 0.12, h * (0.16 + i * 0.2), w * 0.7 * v, h * 0.12, h * 0.02, [INK.crimson, INK.marigold, INK.pine][i]);
    });
    pen.strokeStyle = INK.maroon;
    pen.lineWidth = w * 0.035;
    pen.beginPath();
    pen.arc(w * 0.5, h * 0.62, w * 0.17, 0, 7);
    pen.moveTo(w * 0.62, h * 0.62 + w * 0.12);
    pen.lineTo(w * 0.8, h * 0.62 + w * 0.32);
    pen.stroke();
    void fonts;
  },
  // Understanding: what was said becomes a screen.
  (pen, w, h) => {
    round(pen, w * 0.1, h * 0.14, w * 0.58, h * 0.24, h * 0.05, INK.crimson);
    pen.beginPath();
    pen.moveTo(w * 0.22, h * 0.36);
    pen.lineTo(w * 0.2, h * 0.48);
    pen.lineTo(w * 0.36, h * 0.37);
    pen.fill();
    for (let i = 0; i < 3; i++) round(pen, w * 0.17, h * (0.185 + i * 0.055), w * [0.42, 0.34, 0.24][i], h * 0.022, 4, INK.paper);
    round(pen, w * 0.3, h * 0.52, w * 0.6, h * 0.34, h * 0.02, INK.maroon);
    round(pen, w * 0.325, h * 0.585, w * 0.55, h * 0.255, h * 0.01, INK.paper);
    round(pen, w * 0.35, h * 0.61, w * 0.2, h * 0.2, 4, INK.marigold);
    for (let i = 0; i < 3; i++) round(pen, w * 0.58, h * (0.62 + i * 0.065), w * [0.26, 0.2, 0.24][i], h * 0.03, 4, INK.pine);
  },
  // Ideas: a lamp that has just been switched on.
  (pen, w, h) => {
    const [x, y, r] = [w * 0.5, h * 0.42, w * 0.25];
    pen.strokeStyle = INK.crimson;
    pen.lineWidth = w * 0.028;
    pen.lineCap = "round";
    for (let i = 0; i < 9; i++) {
      const way = Math.PI * (0.92 + (i / 8) * 1.16);
      pen.beginPath();
      pen.moveTo(x + Math.cos(way) * r * 1.28, y + Math.sin(way) * r * 1.28);
      pen.lineTo(x + Math.cos(way) * r * (i % 2 ? 1.5 : 1.66), y + Math.sin(way) * r * (i % 2 ? 1.5 : 1.66));
      pen.stroke();
    }
    pen.fillStyle = INK.marigold;
    pen.beginPath();
    pen.arc(x, y, r, Math.PI * 0.75, Math.PI * 0.25);
    pen.quadraticCurveTo(x + r * 0.42, y + r * 1.02, x + r * 0.4, y + r * 1.3);
    pen.lineTo(x - r * 0.4, y + r * 1.3);
    pen.quadraticCurveTo(x - r * 0.42, y + r * 1.02, x + Math.cos(Math.PI * 0.75) * r, y + Math.sin(Math.PI * 0.75) * r);
    pen.fill();
    pen.strokeStyle = INK.maroon;
    pen.lineWidth = w * 0.018;
    pen.beginPath();
    pen.moveTo(x - r * 0.18, y + r * 1.28);
    pen.lineTo(x - r * 0.36, y + r * 0.2);
    pen.lineTo(x, y + r * 0.46);
    pen.lineTo(x + r * 0.36, y + r * 0.2);
    pen.lineTo(x + r * 0.18, y + r * 1.28);
    pen.stroke();
    for (let i = 0; i < 3; i++) round(pen, x - r * [0.44, 0.44, 0.26][i], y + r * (1.36 + i * 0.2), r * [0.88, 0.88, 0.52][i], r * 0.14, r * 0.07, INK.maroon);
    pen.lineCap = "butt";
  },
  // On time: a month with every date kept.
  (pen, w, h) => {
    round(pen, w * 0.1, h * 0.14, w * 0.8, h * 0.72, h * 0.03, INK.paper);
    round(pen, w * 0.1, h * 0.14, w * 0.8, h * 0.13, h * 0.03, INK.pine);
    for (let i = 0; i < 20; i++) {
      const [x, y] = [w * (0.15 + (i % 5) * 0.146), h * (0.31 + Math.floor(i / 5) * 0.13)];
      const due = [4, 9, 13, 18].includes(i);
      round(pen, x, y, w * 0.115, h * 0.095, 6, due ? INK.marigold : "#f0dcb4");
      if (!due) continue;
      pen.strokeStyle = INK.maroon;
      pen.lineWidth = w * 0.016;
      pen.beginPath();
      pen.moveTo(x + w * 0.03, y + h * 0.05);
      pen.lineTo(x + w * 0.052, y + h * 0.068);
      pen.lineTo(x + w * 0.09, y + h * 0.025);
      pen.stroke();
    }
  },
  // Owning mistakes: the line that was wrong, and the line that is right.
  (pen, w, h) => {
    round(pen, w * 0.08, h * 0.2, w * 0.84, h * 0.6, h * 0.02, INK.deep);
    const rows: [number, string][] = [[0.5, "#d9c5b4"], [0.62, "#ff9b8f"], [0.62, "#9fe0a8"], [0.4, "#d9c5b4"], [0.55, "#d9c5b4"]];
    rows.forEach(([v, fill], i) => round(pen, w * 0.2, h * (0.27 + i * 0.1), w * v, h * 0.035, 5, fill));
    pen.fillStyle = "#ff9b8f";
    pen.fillRect(w * 0.13, h * 0.383, w * 0.035, h * 0.01);
    pen.fillStyle = "#9fe0a8";
    pen.fillRect(w * 0.13, h * 0.483, w * 0.035, h * 0.01);
    pen.fillRect(w * 0.143, h * 0.473, w * 0.01, h * 0.03);
    pen.fillStyle = "#ff9b8f";
    pen.fillRect(w * 0.18, h * 0.384, w * 0.66, h * 0.008);
  },
  // Hours: the number, and half a sun beside half a moon.
  (pen, w, h, fonts) => {
    pen.fillStyle = INK.marigold;
    pen.beginPath();
    pen.arc(w * 0.5, h * 0.62, w * 0.34, Math.PI / 2, Math.PI * 1.5);
    pen.fill();
    pen.fillStyle = INK.maroon;
    pen.beginPath();
    pen.arc(w * 0.5, h * 0.62, w * 0.34, -Math.PI / 2, Math.PI / 2);
    pen.fill();
    pen.fillStyle = INK.paper;
    for (const [x, y] of [[0.6, 0.5], [0.69, 0.58], [0.61, 0.7], [0.73, 0.69]]) {
      pen.beginPath();
      pen.arc(w * x, h * y, w * 0.013, 0, 7);
      pen.fill();
    }
    pen.fillStyle = INK.maroon;
    pen.textAlign = "center";
    pen.font = `${w * 0.23}px ${fonts.poster}`;
    pen.fillText("2,400+", w * 0.5, h * 0.2);
    pen.font = `700 ${w * 0.085}px ${fonts.text}`;
    pen.fillText("hours since April 2025", w * 0.5, h * 0.27);
    pen.textAlign = "left";
  },
];

const GROUNDS = ["#ffe3bf", "#fff0d8", "#d8ecd9", "#ffe1e8", "#dfe6fb", "#ffeabf"];

/** Two open pages: a picture on the left, the strength and its proof on the right. */
const spread = (index: number, fonts: Fonts, detail: number) => {
  const strength = STRENGTHS[index];
  const [w, h] = [Math.round(640 * detail), Math.round(860 * detail)];
  const { canvas, pen } = sheet(w * 2, h);
  pen.fillStyle = INK.paper;
  pen.fillRect(0, 0, w * 2, h);
  pen.fillStyle = GROUNDS[index];
  pen.fillRect(0, 0, w, h);
  pen.save();
  PICTURES[index](pen, w, h, fonts);
  pen.restore();
  const edge = w * 0.11;
  pen.fillStyle = INK.crimson;
  const title = (size: number) => `${size}px ${fonts.poster}`;
  const size = fit(pen, strength.name, title, w - edge * 1.7, h * 0.3, w * 0.15, 1.04);
  pen.font = title(size);
  let y = h * 0.1 + size * 0.8;
  for (const line of lines(pen, strength.name, w - edge * 1.7)) {
    pen.fillText(line, w + edge, y);
    y += size * 1.04;
  }
  y += h * 0.02;
  const body = (s: number) => `500 ${s}px ${fonts.text}`;
  const s = fit(pen, strength.proof, body, w - edge * 1.8, h * 0.9 - y, w * 0.077, 1.24);
  pen.font = body(s);
  pen.fillStyle = INK.maroon;
  write(pen, strength.proof, w + edge, y + s * 0.6, w - edge * 1.8, s * 1.24);
  // The gutter.
  const gutter = pen.createLinearGradient(w * 0.93, 0, w * 1.07, 0);
  gutter.addColorStop(0, "rgba(70,20,10,0)");
  gutter.addColorStop(0.5, "rgba(70,20,10,0.34)");
  gutter.addColorStop(1, "rgba(70,20,10,0)");
  pen.fillStyle = gutter;
  pen.fillRect(w * 0.93, 0, w * 0.14, h);
  grain(pen, w * 2, h, 0.05, index + 2);
  return canvas;
};

const spine = (index: number, thick: number, high: number, colour: string, ink: string, fonts: Fonts) => {
  const by = 1500;
  const [w, h] = [Math.round(high * by), Math.round(thick * by)];
  const { canvas, pen } = sheet(w, h);
  pen.fillStyle = colour;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = ink;
  pen.fillRect(w * 0.045, 0, w * 0.012, h);
  pen.fillRect(w * 0.943, 0, w * 0.012, h);
  pen.textBaseline = "middle";
  pen.textAlign = "center";
  let size = h * 0.6;
  const name = STRENGTHS[index].name;
  do pen.font = `${size--}px ${fonts.poster}`;
  while (pen.measureText(name).width > w * 0.82);
  pen.fillText(name, w * 0.5, h * 0.54);
  return canvas;
};

interface Volume {
  thick: number;
  high: number;
  root: Group;
  left: Group;
  right: Group;
  cube: { value: Vector3[] };
  home: { at: Vector3; turn: Quaternion };
  /** 0 is shut, 1 lies open. */
  open: number;
  pages: Mesh[];
}

/** The six books on the shelf. Each one is a strength, and each one can be taken out and opened. */
export class Books {
  readonly volumes: Volume[] = [];
  private readonly cube = new Float32Array(18);

  constructor(
    about: RoomAbout,
    interior: Interior,
    private readonly lighting: Lighting,
    private readonly fonts: Fonts,
    private readonly detail: number,
  ) {
    const { shelf, books } = about.places;
    let reach = shelf.z - 0.33;
    const uniforms = { ...lighting.uniforms, ...interior.own };
    const shade = new MeshBasicMaterial({ colorWrite: false, side: DoubleSide });
    books.forEach(([thick, high, name], index) => {
      const colour = about.colours[name] ?? "#d6233d";
      const ink = ["cream", "pink", "marigold"].includes(name) ? INK.maroon : INK.paper;
      const cube = cubeUniform();
      const plain = surfaceMaterial({ ...uniforms, uCube: cube }, { lit: "cube", taps: 4 });
      const printed = (picture: Texture) => surfaceMaterial({ ...uniforms, uCube: cube, uPrints: { value: picture } }, { lit: "cube", kind: "print", taps: 4 });
      const root = new Group();
      const [left, right] = [new Group(), new Group()];
      const add = (parent: Group, geometry: BufferGeometry, material: ReturnType<typeof surfaceMaterial>, dye: string, rough = 0.62) => {
        dyed(geometry, dye, rough);
        const mesh = new Mesh(geometry, material);
        mesh.frustumCulled = false;
        const dark = new Mesh(geometry, shade);
        dark.layers.set(SHADOWS);
        parent.add(mesh, dark);
        return mesh;
      };
      // Standing on the origin, with its spine towards -x and its pages towards +x. Each cover turns about the spine.
      const pages: Mesh[] = [];
      for (const [side, group] of [[1, left], [-1, right]] as const) {
        group.position.z = 0;
        const board = new BoxGeometry(DEEP, high, 0.0035);
        board.translate(DEEP / 2, high / 2, (side * thick) / 2 - side * 0.00175);
        add(group, board, plain, colour);
        const block = new BoxGeometry(DEEP - 0.008, high - 0.012, thick / 2 - 0.004);
        block.translate(DEEP / 2 - 0.001, high / 2, side * (thick / 4 - 0.001));
        add(group, block, plain, "#fff4dc", 0.95);
        // The page that one sees when it lies open.
        const page = new BufferGeometry();
        const [near, far, low, top] = [0.001, DEEP - 0.006, 0.007, high - 0.007];
        page.setAttribute("position", new BufferAttribute(new Float32Array([near, low, -side * 0.0012, far, low, -side * 0.0012, far, top, -side * 0.0012, near, top, -side * 0.0012]), 3));
        page.setAttribute("normal", new BufferAttribute(new Float32Array([0, 0, -side, 0, 0, -side, 0, 0, -side, 0, 0, -side]), 3));
        page.setAttribute("uv", new BufferAttribute(new Float32Array(side > 0 ? [0.5, 0, 0, 0, 0, 1, 0.5, 1] : [0.5, 0, 1, 0, 1, 1, 0.5, 1]), 2));
        page.setIndex(side > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]);
        const sheetOf = add(group, page, plain, "#fff4dc", 0.9);
        sheetOf.visible = false;
        pages.push(sheetOf);
        root.add(group);
      }
      // The rounded back.
      const back = new CylinderGeometry(thick / 2, thick / 2, high, 18, 1, true, Math.PI, Math.PI);
      back.scale(0.42, 1, 1);
      back.translate(0.002, high / 2, 0);
      const uv = back.getAttribute("uv") as BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), 1 - uv.getX(i));
      add(root, back, printed(pictureOf(spine(index, thick, high, colour, ink, fonts))), colour);
      const at = new Vector3(3 - shelf.deep + 0.035, shelf.y + 0.0325, reach + thick / 2);
      root.position.copy(at);
      interior.group("right").add(root);
      this.volumes.push({ thick, high, root, left, right, cube, home: { at, turn: new Quaternion() }, open: 0, pages });
      reach += thick + 0.003;
    });
  }

  /** Prints the pages of a book. They are only drawn when somebody opens it. */
  print(index: number) {
    const volume = this.volumes[index];
    if (volume.pages[0].visible) return;
    const picture = pictureOf(spread(index, this.fonts, this.detail));
    const material = surfaceMaterial({ ...(volume.pages[0].material as ReturnType<typeof surfaceMaterial>).uniforms, uPrints: { value: picture } }, { lit: "cube", kind: "print", taps: 4 });
    for (const page of volume.pages) {
      page.material = material;
      page.visible = true;
    }
  }

  /** Opens a book by a share of the way. */
  open(index: number, share: number) {
    const volume = this.volumes[index];
    volume.open = share;
    const turn = ease(share) * 1.43;
    volume.left.rotation.y = -turn;
    volume.right.rotation.y = turn;
    // The two halves move apart, so that the covers turn about the edges of the back.
    volume.left.position.z = mix(0, 0.0015, share);
    volume.right.position.z = mix(0, -0.0015, share);
  }

  /** How two hands hold an open book. */
  grip(index: number, side: "L" | "R"): HandGoal {
    const { root, thick, open } = this.volumes[index];
    const sign = side === "L" ? 1 : -1;
    const turn = ease(open) * 1.43;
    // From below, at the outer edge of the cover.
    const out = DEEP * 0.72;
    const at = new Vector3(Math.cos(turn) * out - 0.035, 0.035, sign * (Math.sin(turn) * out + thick * 0.5 * Math.cos(turn) + 0.012));
    root.localToWorld(at);
    const along = new Vector3(-0.35, 0.75, -sign * 0.3).applyQuaternion(root.quaternion).normalize();
    const back = new Vector3(-0.85 * Math.sin(turn) - 0.2, -0.35, sign * 0.7 * Math.cos(turn) + sign * 0.2).applyQuaternion(root.quaternion).normalize();
    at.addScaledVector(along, -0.09).addScaledVector(back, 0.012);
    return { at, along, back };
  }

  /** Gives each book the light of the place where it is. */
  light() {
    for (const { root, cube, high } of this.volumes) {
      const { x, y, z } = root.position;
      this.lighting.cubeAt(Math.min(x - 0.05, 2.62), y + high / 2, z, this.cube);
      cube.value.forEach((value, i) => value.fromArray(this.cube, i * 3));
    }
  }

  /** Puts every book back where it belongs. */
  tidy() {
    this.volumes.forEach((volume, i) => {
      volume.root.position.copy(volume.home.at);
      volume.root.quaternion.copy(volume.home.turn);
      this.open(i, 0);
    });
  }
}

/** Gives a shape that was made here what the room's material wants to know. */
export const dyed = (geometry: BufferGeometry, colour: string, rough: number, metal = 0) => {
  const count = geometry.getAttribute("position").count;
  const { r, g, b } = new Color(colour);
  geometry.setAttribute("tint", new BufferAttribute(new Float32Array(Array.from({ length: count }, () => [r, g, b]).flat()), 3));
  geometry.setAttribute("stuff", new BufferAttribute(new Float32Array(Array.from({ length: count }, () => [rough, metal, 0, 0]).flat()), 4));
  geometry.setAttribute("shade", new BufferAttribute(new Float32Array(count).fill(1), 1));
  return geometry;
};
