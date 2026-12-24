import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Mesh, Vector3 } from "three";
import { QUESTIONS } from "@/constants/tour";
import { billFor, cents, SAVINGS, whole, type Savings } from "@/lib/ai-bill";
import { dyed } from "./books";
import type { Interior } from "./interior";
import type { Lighting } from "./lighting";
import { clamp, Spring } from "./numbers";
import { pictureOf } from "./paper";
import { grain, INK, lines, sheet, type Fonts } from "./pen";
import { cubeUniform, surfaceMaterial } from "./surface";
import type { RoomAbout } from "./types";

/** The bill as first built, and after each of the three savings. */
export const BILLS = (() => {
  const none: Savings = { remember: false, small: false, written: false };
  const steps: { name: string; savings: Savings }[] = [{ name: "Before any planning", savings: none }];
  let savings = none;
  for (const { key, name } of SAVINGS) {
    savings = { ...savings, [key]: true };
    steps.push({ name, savings });
  }
  return steps.map(({ name, savings: own }) => ({ name, bill: billFor(QUESTIONS, own) }));
})();

const WIDE = 0.082;
/** How much paper one bill takes, in metres. */
export const BILL = 0.09;
const LONG = BILL * BILLS.length + 0.012;
const STEPS = 64;
const plain = new Vector3();
/** The curl that the paper keeps from its roll. */
const CURL = 0.52;

/** The paper that comes out of the small printer on the desk. */
export class Receipt {
  readonly mesh: Mesh<BufferGeometry>;
  /** How much has been printed, in metres. */
  out = 0;
  /** How far it swings aside when somebody touches it. */
  readonly swing = new Spring(0, 0.5);
  /** Whether the printer is at work just now. */
  printing = false;
  private quiet = 0;
  private shown = -1;
  private readonly cube = { value: cubeUniform().value };
  private readonly light18 = new Float32Array(18);
  readonly slot: Vector3;

  constructor(
    about: RoomAbout,
    interior: Interior,
    private readonly lighting: Lighting,
    fonts: Fonts,
  ) {
    const { desk } = about.places;
    this.slot = new Vector3(desk.x + 0.5, desk.top + 0.056, desk.z - 0.01 + 0.03);
    const geometry = new BufferGeometry();
    const count = (STEPS + 1) * 2;
    for (const [name, size] of [["position", 3], ["normal", 3], ["uv", 2]] as const) {
      const attribute = new BufferAttribute(new Float32Array(count * size), size);
      attribute.setUsage(DynamicDrawUsage);
      geometry.setAttribute(name, attribute);
    }
    const index: number[] = [];
    for (let i = 0; i < STEPS; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    geometry.setIndex(index);
    dyed(geometry, "#ffffff", 0.7);
    const material = surfaceMaterial({ ...lighting.uniforms, ...interior.own, uCube: this.cube, uPrints: { value: pictureOf(this.draw(fonts)) } }, { lit: "cube", kind: "print", taps: 4 });
    material.side = DoubleSide;
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.position.copy(this.slot);
    this.mesh.rotation.y = 0.12;
    this.mesh.visible = false;
    interior.group("core").add(this.mesh);
  }

  private draw(fonts: Fonts) {
    const wide = 440;
    const by = wide / WIDE;
    const { canvas, pen } = sheet(wide, Math.round(LONG * by));
    pen.fillStyle = "#fffdf6";
    pen.fillRect(0, 0, wide, canvas.height);
    const edge = wide * 0.07;
    BILLS.forEach(({ name, bill }, i) => {
      const top = i * BILL * by;
      let y = top + wide * 0.13;
      pen.textAlign = "left";
      pen.fillStyle = INK.crimson;
      pen.font = `${wide * 0.085}px ${fonts.poster}`;
      for (const line of lines(pen, name, wide - 2 * edge)) {
        pen.fillText(line, edge, y);
        y += wide * 0.09;
      }
      y += wide * 0.03;
      pen.font = `500 ${wide * 0.068}px ${fonts.text}`;
      const rows: [string, string][] = [
        ["Questions answered", whole.format(bill.answered)],
        ["Instructions", cents.format(bill.instructions)],
        ["Questions", cents.format(bill.questions)],
        ["Answers", cents.format(bill.answers)],
      ];
      for (const [what, much] of rows) {
        pen.fillStyle = INK.maroon;
        pen.textAlign = "left";
        pen.fillText(what, edge, y);
        pen.textAlign = "right";
        pen.fillText(much, wide - edge, y);
        y += wide * 0.092;
      }
      pen.strokeStyle = INK.maroon;
      pen.lineWidth = 3;
      pen.beginPath();
      pen.moveTo(edge, y - wide * 0.035);
      pen.lineTo(wide - edge, y - wide * 0.035);
      pen.stroke();
      y += wide * 0.095;
      pen.font = `${wide * 0.15}px ${fonts.poster}`;
      pen.fillStyle = i ? INK.pine : INK.crimson;
      pen.textAlign = "right";
      pen.fillText(cents.format(bill.total), wide - edge, y);
      pen.textAlign = "left";
      pen.font = `700 ${wide * 0.062}px ${fonts.text}`;
      pen.fillText("a month", edge, y);
      pen.setLineDash([9, 8]);
      pen.strokeStyle = "rgba(91,16,35,0.4)";
      pen.lineWidth = 2;
      pen.beginPath();
      pen.moveTo(0, top + BILL * by - 3);
      pen.lineTo(wide, top + BILL * by - 3);
      pen.stroke();
      pen.setLineDash([]);
    });
    grain(pen, wide, canvas.height, 0.04);
    return canvas;
  }

  /** Somebody has touched the paper: it swings aside and comes back. */
  touch() {
    this.swing.set(0.3);
    this.swing.goal = 0;
  }

  /** The place on the paper that is this far from the printer. */
  at(s: number, out: Vector3) {
    const angle = 0.12 - s / CURL;
    return this.mesh.localToWorld(out.set(0, CURL * (Math.sin(0.12) - Math.sin(angle)), CURL * (Math.cos(angle) - Math.cos(0.12))));
  }

  /** Lays the paper out: it stands up from the printer and leans back as far as its curl takes it. */
  update(dt: number) {
    this.quiet = Math.abs(this.out - this.shown) > 1e-5 ? 0 : this.quiet + dt;
    this.printing = this.out > 0.002 && this.quiet < 0.2;
    this.mesh.visible = this.out > 0.002;
    if (!this.mesh.visible) return;
    this.mesh.rotation.y = 0.12 + this.swing.step(dt);
    this.lighting.cubeAt(this.slot.x, this.slot.y + 0.12, this.slot.z + 0.12, this.light18);
    // White paper is to look white under coloured lamps, so half of their colour is taken out.
    this.cube.value.forEach((side, i) => {
      side.fromArray(this.light18, i * 3);
      const grey = 0.3 * side.x + 0.6 * side.y + 0.1 * side.z;
      side.lerp(plain.set(grey, grey * 0.95, grey * 0.86), 0.6).multiplyScalar(i === 2 ? 1.1 : 1.7);
    });
    if (Math.abs(this.out - this.shown) < 1e-5) return;
    this.shown = this.out;
    const { position, normal, uv } = this.mesh.geometry.attributes as Record<string, BufferAttribute>;
    for (let i = 0; i <= STEPS; i++) {
      const s = (i / STEPS) * this.out;
      const angle = 0.12 - s / CURL;
      const y = CURL * (Math.sin(0.12) - Math.sin(angle));
      const z = CURL * (Math.cos(angle) - Math.cos(0.12)) + s * 0;
      const [ny, nz] = [-Math.sin(angle), Math.cos(angle)];
      const v = 1 - clamp((this.out - s) / LONG);
      for (const side of [0, 1]) {
        const k = i * 2 + side;
        position.setXYZ(k, (side - 0.5) * WIDE, y, z);
        normal.setXYZ(k, 0, ny, nz);
        uv.setXY(k, side, v);
      }
    }
    position.needsUpdate = normal.needsUpdate = uv.needsUpdate = true;
  }
}
