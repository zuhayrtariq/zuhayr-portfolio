import { BoxGeometry, BufferAttribute, BufferGeometry, DynamicDrawUsage, Group, Mesh, PlaneGeometry, Vector3, type Texture } from "three";
import { chapters, cutOut, FINE, TOWERS, towerSkin, type Piece } from "./cv-art";
import { clamp, ease, mix, smooth } from "./numbers";
import { PAPER_SHADOWS } from "./layers";
import { flat, paper, paperMaterial, paperShadow, pictureOf, type PaperLight } from "./paper";
import { grain, INK, sheet, type Fonts } from "./pen";
import type { RoomAbout } from "./types";

/** How much smaller the visitor is inside the CV. */
export const TINY = 1 / 24;
/** The size of one chapter, for somebody that small: across, up, and from its back to its front. */
const WIDE = 3.7;
const HIGH = 3.08;
const BACK = -2.2;
const FRONT = 2.45;
/** The folds: how far each one is bent when the book is open. */
const BEND = 0.2;
const STEP = WIDE * Math.tan(BEND);
/** Where the visitor walks. */
export const LANE = 0.62;

const COUNT = 6;

/** Swings past its end and comes back, as card does. */
const snap = (t: number) => {
  const u = clamp(t) - 1;
  return 1 + 2.9 * u * u * u + 1.9 * u * u;
};

interface Standing {
  hinge: Group;
  body: Group;
  piece: Pick<Piece, "x" | "z" | "wait" | "move" | "up">;
  seed: number;
}

interface Leaf {
  joint: Group;
  fold: Group;
  /** The part of the chapter in which left is left and front is front, whatever the folds do. */
  stage: Group;
  standing: Standing[];
  towers: { body: Group; high: number; wait: number }[];
  /** How long it has been open, and where it is on the way there. */
  time: number;
  open: boolean;
  risen: number;
}

/** The CV: a book folded like a concertina. It stands on the round table, and the visitor walks along inside it. */
export class PaperCV {
  readonly root = new Group();
  /** 0 is a closed book, 1 is the whole panorama. */
  unfolded = 0;
  /** Where the visitor stands in each chapter. */
  readonly stands: { x: number; z: number }[] = [];
  /** One of the birds over the last chapter, for somebody who would like to catch it. */
  readonly bird = new Vector3();
  private readonly leaves: Leaf[] = [];
  private readonly covers: { left: Group; right: Group };
  private readonly flock: { mesh: Mesh<BufferGeometry>; birds: { r: number; speed: number; phase: number; up: number; size: number; tilt: number }[] };
  private birdsOut = 0;
  private time = 0;

  constructor(
    about: RoomAbout,
    private readonly light: PaperLight,
    fonts: Fonts,
    detail: number,
  ) {
    const { table } = about.places;
    this.root.position.set(table.x, table.high + 0.0015, table.z);
    this.root.scale.setScalar(TINY);
    let parent: Group = this.root;
    chapters(fonts).forEach((chapter, i) => {
      const bend = i % 2 ? BEND : -BEND;
      this.stands.push(PaperCV.at(i, chapter.stand));
      const joint = new Group();
      joint.position.x = i ? WIDE / Math.cos(BEND) : 0;
      parent.add(joint);

      // ---------------------------------------- the panel at the back
      const by = FINE * detail;
      const back = sheet(Math.round((WIDE / Math.cos(BEND)) * by * 1.1), Math.round(HIGH * by * 1.1));
      chapter.back(back.pen, back.canvas.width, back.canvas.height);
      grain(back.pen, back.canvas.width, back.canvas.height, 0.05, i + 3);
      const backPicture = pictureOf(back.canvas);
      const long = WIDE / Math.cos(BEND);
      joint.add(paper(light, flat([{ at: [0, 0, 0], uv: [0, 0] }, { at: [long, 0, 0], uv: [1, 0] }, { at: [long, HIGH, 0], uv: [1, 1] }, { at: [0, HIGH, 0], uv: [0, 1] }]), backPicture, { thin: 0.12 }));

      // ---------------------------------------- the ground, which folds down in front of it
      const ground = sheet(Math.round(WIDE * by), Math.round((FRONT - BACK) * by));
      chapter.ground(ground.pen, ground.canvas.width, ground.canvas.height);
      grain(ground.pen, ground.canvas.width, ground.canvas.height, 0.05, i + 11);
      const [left, right] = [i % 2 ? STEP : 0, i % 2 ? 0 : STEP];
      const corner = (x: number, z: number): { at: [number, number, number]; uv: [number, number] } => {
        // Given as it lies when the book is open, and turned back into the panel's own directions.
        const dz = z - (BACK + left);
        return { at: [x * Math.cos(bend) - dz * Math.sin(bend), 0, x * Math.sin(bend) + dz * Math.cos(bend)], uv: [x / WIDE, 1 - (z - BACK) / (FRONT - BACK)] };
      };
      const fold = new Group();
      fold.position.y = 0.012 + i * 0.002;
      joint.add(fold);
      fold.add(paper(light, flat([corner(0, FRONT), corner(WIDE, FRONT), corner(WIDE, BACK + right), corner(0, BACK + left)]), pictureOf(ground.canvas), { thin: 0 }));
      const stage = new Group();
      stage.rotation.y = -bend;
      stage.position.set(0, 0, 0);
      fold.add(stage);
      const inside = new Group();
      inside.position.z = -(BACK + left);
      stage.add(inside);

      // ---------------------------------------- what stands up when one comes near
      const leaf: Leaf = { joint, fold, stage: inside, standing: [], towers: [], time: 0, open: false, risen: 0 };
      chapter.pieces.forEach((piece, n) => {
        const cut = cutOut(piece, detail);
        leaf.standing.push(this.stand(inside, piece, pictureOf(cut.canvas), cut.wide, cut.high, i * 10 + n));
      });
      if (i === 4) this.city(leaf, detail);
      this.leaves.push(leaf);
      parent = joint;
    });

    this.covers = { left: this.cover(fonts, true), right: this.cover(fonts, false) };
    this.leaves[0].joint.add(this.covers.left);
    this.covers.right.position.x = WIDE / Math.cos(BEND);
    this.leaves[COUNT - 1].joint.add(this.covers.right);

    this.flock = this.birds();
    this.root.add(this.flock.mesh);
    this.pose();
  }

  /** Where a place of a chapter is, for the small visitor: across from the left end of the book, and from back to front. */
  static at(chapter: number, x: number, z = LANE) {
    return { x: chapter * WIDE + x - (COUNT * WIDE) / 2, z };
  }

  private stand(parent: Group, piece: Piece, picture: Texture, wide: number, high: number, seed: number): Standing {
    const hinge = new Group();
    hinge.position.set(piece.x, piece.up ?? 0, piece.z);
    const body = new Group();
    hinge.add(body);
    const geometry = new PlaneGeometry(wide, high);
    // What nods and floats turns about its middle.
    geometry.translate(0, piece.move === "nod" || piece.move === "float" ? 0 : high / 2, 0);
    body.add(paper(this.light, geometry, picture, { thin: 0.3 }));
    parent.add(hinge);
    return { hinge, body, piece, seed };
  }

  /** The towers and houses of the Upwork chapter. */
  private city(leaf: Leaf, detail: number) {
    const block = (x: number, z: number, wide: number, high: number, colour: string, seed: number, wait: number, crane: boolean) => {
      const [w, h] = [Math.round(wide * 220 * detail), Math.round(high * 220 * detail)];
      const skin = sheet(w, h);
      towerSkin(skin.pen, w, h, colour, seed);
      grain(skin.pen, w, h, 0.07, seed + 5);
      const picture = pictureOf(skin.canvas);
      const geometry = new BoxGeometry(wide, high, wide * 0.72);
      geometry.translate(0, high / 2, 0);
      const body = new Group();
      body.position.set(x, 0, z);
      body.rotation.y = ((seed * 37) % 7) * 0.05 - 0.15;
      const front = new Mesh(geometry, paperMaterial(this.light, picture, { thin: 0 }));
      const dark = new Mesh(geometry, paperShadow(picture));
      front.frustumCulled = dark.frustumCulled = false;
      dark.layers.set(PAPER_SHADOWS);
      body.add(front, dark);
      if (crane) {
        // This contract is still running, so its tower is still being built.
        const { canvas, wide: cw, high: ch } = cutOut({
          x: 0, z: 0, wide: 1.0, high: 0.52,
          draw: (pen, a, b) => {
            pen.strokeStyle = INK.crimson;
            pen.lineWidth = b * 0.06;
            pen.beginPath();
            pen.moveTo(a * 0.32, b);
            pen.lineTo(a * 0.32, b * 0.06);
            pen.moveTo(a * 0.02, b * 0.24);
            pen.lineTo(a * 0.98, b * 0.24);
            pen.moveTo(a * 0.32, b * 0.06);
            pen.lineTo(a * 0.86, b * 0.24);
            pen.moveTo(a * 0.32, b * 0.06);
            pen.lineTo(a * 0.06, b * 0.24);
            pen.stroke();
            pen.lineWidth = b * 0.025;
            pen.beginPath();
            pen.moveTo(a * 0.8, b * 0.24);
            pen.lineTo(a * 0.8, b * 0.62);
            pen.stroke();
            pen.fillStyle = INK.marigold;
            pen.fillRect(a * 0.74, b * 0.62, a * 0.12, b * 0.16);
            pen.fillStyle = INK.maroon;
            pen.fillRect(a * 0.02, b * 0.24, a * 0.12, b * 0.14);
          },
        }, detail);
        const top = paper(this.light, new PlaneGeometry(cw, ch).translate(0, ch / 2, 0), pictureOf(canvas), { thin: 0.3 });
        top.position.set(wide * 0.1, high, 0);
        body.add(top);
      }
      leaf.stage.add(body);
      leaf.towers.push({ body, high, wait });
    };
    TOWERS.tall.forEach((tower, i) => block(tower.x, tower.z, tower.wide, tower.high, tower.colour, i + 1, 0.15 + i * 0.16, tower.running));
    for (let i = 0; i < TOWERS.houses; i++) block(0.3 + i * 0.52, -1.55 + (i % 2) * 0.22, 0.3, 0.2 + (i % 3) * 0.05, [INK.paper, INK.pink, INK.sky][i % 3], i + 20, 0.5 + i * 0.05, false);
  }

  private cover(fonts: Fonts, left: boolean) {
    const [w, h] = [700, 640];
    const front = sheet(w, h);
    const { pen, canvas } = front;
    pen.fillStyle = INK.maroon;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = INK.marigold;
    pen.lineWidth = 7;
    pen.strokeRect(34, 34, w - 68, h - 68);
    pen.textAlign = "center";
    pen.fillStyle = INK.marigold;
    if (left) {
      pen.font = `250px ${fonts.poster}`;
      pen.fillText("CV", w / 2, h * 0.52);
      pen.fillStyle = INK.paper;
      pen.font = `72px ${fonts.poster}`;
      pen.fillText("Zuhayr Tariq", w / 2, h * 0.72);
    }
    grain(pen, w, h, 0.07);
    const picture = pictureOf(canvas);
    const group = new Group();
    const [wide, high] = [WIDE / Math.cos(BEND) + 0.12, HIGH + 0.12];
    const sheetOf = (z: number) => {
      const geometry = new BoxGeometry(wide, high, 0.07);
      geometry.translate((left ? -1 : 1) * (wide / 2 - 0.06), high / 2 - 0.02, z);
      return geometry;
    };
    group.add(paper(this.light, sheetOf(0), picture, { thin: 0 }));
    return group;
  }

  /** Starlings: a flock of folded paper that turns together in the last chapter. */
  private birds() {
    const count = 34;
    const geometry = new BufferGeometry();
    const place = new BufferAttribute(new Float32Array(count * 6 * 3), 3);
    place.setUsage(DynamicDrawUsage);
    geometry.setAttribute("position", place);
    geometry.setAttribute("uv", new BufferAttribute(new Float32Array(count * 12).fill(0.5), 2));
    geometry.setAttribute("normal", new BufferAttribute(new Float32Array(count * 18).map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
    const ink = sheet(8, 8);
    ink.pen.fillStyle = "#2a1636";
    ink.pen.fillRect(0, 0, 8, 8);
    const mesh = new Mesh(geometry, paperMaterial(this.light, pictureOf(ink.canvas), { thin: 0.5 }));
    mesh.frustumCulled = false;
    let s = 77;
    const next = () => (s = (s * 16807) % 2147483647) / 2147483647;
    return { mesh, birds: Array.from({ length: count }, () => ({ r: 0.35 + next() * 1.15, speed: 0.75 + next() * 0.35, phase: next() * 6.28, up: next(), size: 0.075 + next() * 0.05, tilt: next() })) };
  }

  /** Opens a chapter, or folds it away again. */
  show(chapter: number, open = true) {
    this.leaves[chapter].open = open;
  }

  closeAll() {
    for (const leaf of this.leaves) leaf.open = false;
  }

  /** All chapters at once, as they are when one has skipped to a later one. */
  showUpTo(chapter: number) {
    this.leaves.forEach((leaf, i) => (leaf.open = i <= chapter));
  }

  step(dt: number) {
    this.time += dt;
    if (!this.root.visible) return;
    this.leaves.forEach((leaf, i) => {
      leaf.risen = clamp(leaf.risen + (leaf.open ? dt / 2.1 : -dt / 0.7));
      const seconds = leaf.risen * 2.1;
      for (const { hinge, body, piece, seed } of leaf.standing) {
        const t = clamp((seconds - (piece.wait ?? 0)) / 0.75);
        hinge.visible = t > 0.001 && this.unfolded > 0.9;
        if (!hinge.visible) continue;
        const up = snap(t);
        const float = piece.move === "float";
        hinge.rotation.x = float ? 0 : -(1 - up) * (Math.PI / 2) * 0.98;
        hinge.scale.setScalar(float ? Math.max(0.001, up) : 1);
        const w = this.time + seed;
        if (piece.move === "sway") body.rotation.z = Math.sin(w * 1.1) * 0.022;
        else if (piece.move === "waves") body.position.x = Math.sin(w * 0.8) * 0.14;
        else if (piece.move === "ferry") {
          body.position.set(Math.sin(this.time * 0.22 + 1) * 0.62, Math.sin(w * 1.6) * 0.025, 0);
          body.rotation.z = Math.sin(w * 1.3) * 0.03;
        } else if (piece.move === "nod") body.rotation.z = Math.sin(this.time * 1.25) * 0.2 * smooth(0.6, 1, t);
        else if (float) body.position.set(Math.sin(w * 0.25) * 0.3, Math.sin(w * 0.6) * 0.04, 0);
      }
      for (const { body, wait } of leaf.towers) {
        const t = clamp((seconds - wait) / 0.95);
        body.visible = t > 0.001 && this.unfolded > 0.9;
        body.scale.y = Math.max(0.001, snap(t));
      }
      if (i === COUNT - 1) this.birdsOut = leaf.risen;
    });
    this.fly();
    this.pose();
  }

  private pose() {
    // The folds open one after the other, from the left.
    let before = 0;
    this.leaves.forEach((leaf, i) => {
      const t = ease(clamp(this.unfolded * 1.6 - i * 0.12));
      const bend = i % 2 ? BEND : -BEND;
      const shut = (i % 2 ? 1 : -1) * (Math.PI / 2 - 0.03);
      const yaw = mix(shut, bend, t);
      leaf.joint.rotation.y = yaw - before;
      before = yaw;
      leaf.fold.rotation.x = -(Math.PI / 2 - 0.02 - 0.012 * i) * (1 - ease(clamp(t * 1.5 - 0.5)));
    });
    const t = ease(this.unfolded);
    this.covers.left.rotation.y = mix(Math.PI - 0.02, 0.95 + BEND, t);
    this.covers.right.rotation.y = mix(-Math.PI + 0.02, -0.95 - BEND, t);
    // Closed, it stands at the left of the table with its cover to the room.
    const first = PaperCV.at(0, 0);
    this.leaves[0].joint.position.set(mix(-3.2, first.x, t), 0, mix(0.2, BACK, t));
    this.root.rotation.y = mix(-0.5, 0, t);
  }

  private fly() {
    const { mesh, birds } = this.flock;
    mesh.visible = this.birdsOut > 0.35;
    if (!mesh.visible) return;
    const out = smooth(0.35, 1, this.birdsOut);
    const place = mesh.geometry.getAttribute("position") as BufferAttribute;
    const middle = PaperCV.at(COUNT - 1, 1.75);
    birds.forEach((bird, i) => {
      const a = this.time * bird.speed * 0.8 + bird.phase;
      const swell = 1 + 0.35 * Math.sin(this.time * 0.5 + bird.up * 3);
      const spot = (angle: number, target: Vector3) =>
        target.set(middle.x + Math.cos(angle) * bird.r * swell * 1.25, 2.55 + bird.up * 0.75 + Math.sin(angle * 2 + this.time * 0.6) * 0.22, -0.75 + Math.sin(angle) * bird.r * 0.62);
      spot(a, here).lerp(start.set(middle.x + 1.3, 0.9, -0.3), 1 - out);
      if (!i) this.bird.copy(here);
      spot(a + 0.05, ahead).lerp(start, 1 - out).sub(here).normalize();
      side.set(-ahead.z, 0, ahead.x).normalize();
      const flap = Math.sin(this.time * 11 * (0.8 + bird.tilt * 0.4) + bird.phase * 3) * 0.6;
      const { size } = bird;
      const wing = (sign: number, k: number) => {
        const at = i * 18 + k * 9;
        put(place.array as Float32Array, at, here.x + ahead.x * size * 0.9, here.y + ahead.y * size, here.z + ahead.z * size * 0.9);
        put(place.array as Float32Array, at + 3, here.x - ahead.x * size * 0.6, here.y, here.z - ahead.z * size * 0.6);
        put(place.array as Float32Array, at + 6, here.x + side.x * sign * size * 1.5 - ahead.x * size * 0.35, here.y + flap * size, here.z + side.z * sign * size * 1.5 - ahead.z * size * 0.35);
      };
      wing(1, 0);
      wing(-1, 1);
    });
    place.needsUpdate = true;
  }

  dispose() {
    this.root.traverse((thing) => {
      if (!(thing instanceof Mesh)) return;
      thing.geometry.dispose();
      const { uPicture } = thing.material.uniforms;
      uPicture?.value?.dispose();
      thing.material.dispose();
    });
  }
}

const put = (out: Float32Array, at: number, x: number, y: number, z: number) => {
  out[at] = x;
  out[at + 1] = y;
  out[at + 2] = z;
};

const [here, ahead, side, start] = Array.from({ length: 4 }, () => new Vector3());
