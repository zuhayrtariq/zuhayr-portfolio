import type { CanvasTexture } from "three";
import { PROJECTS, type Project } from "@/constants/projects";
import { canvasTexture, type Interior } from "./interior";
import { clamp, ease, Spring } from "./numbers";
import { fit, INK, inside, round, sheet, write, type Fonts, type Pen } from "./pen";
import { drawBills, drawDashboard, drawSession, drawStills, SESSION, type Part } from "./screens";

/** The five products that are shown on the travel laptop. */
export const SHOWN = ["starling-mx", "runes", "analytra", "hypecaster", "yip"].map((slug) => PROJECTS.find((project) => project.slug === slug)).filter((project): project is Project => Boolean(project?.page));

const DRAWS_A_SECOND = 24;

/** A canvas in the room that is only sent to the graphics card when it has changed. */
interface Show {
  pen: Pen;
  texture: CanvasTexture;
}

/** What is on the screens in the room. */
export class Screens {
  /** How bright they are. */
  readonly bright = new Spring(0.85, 0.6);
  /** How far down the page on the travel laptop is, from 0 to 1. */
  readonly scroll = new Spring(0, 0.9);
  private readonly left: Show;
  private readonly right: Show;
  private readonly lid: Show;
  private readonly pages = new Map<string, HTMLImageElement>();
  private part: Part = "review";
  private at = 99;
  private running = false;
  private readonly built = new Spring(1, 5);
  /** How many of the bills the right monitor shows. Without a number it shows the dashboard. */
  private counted: number | null = null;
  /** The product that both monitors show, the one before it, and how far the new one has come in from the side. */
  private shown = -1;
  private before = -1;
  private come = 1;
  private stays = 0;
  /** How much of her line Muezza has written, from 0 to 1. */
  typed = 0;
  private drawn = { left: -1, right: -1, lid: "" };
  /** The page on the travel laptop: -1 is the overview of all of them. */
  private page = -1;
  private was = -1;
  private slide = 1;
  private since = 0;

  constructor(
    private readonly interior: Interior,
    private readonly fonts: Fonts,
    detail: number,
  ) {
    const make = (wide: number, high: number): Show => {
      const { canvas, pen } = sheet(Math.round(wide * detail), Math.round(high * detail));
      return { pen, texture: canvasTexture(canvas) };
    };
    this.left = make(1024, 576);
    this.right = make(1024, 576);
    this.lid = make(1152, 720);
    const { panels } = interior;
    const stills = drawStills(fonts);
    panels["monitor-left"].show(this.left.texture);
    panels["monitor-right"].show(this.right.texture);
    panels["laptop-lid"].show(this.lid.texture);
    panels["laptop-side"].show(canvasTexture(stills.side));
    panels["laptop-far"].show(canvasTexture(stills.far));
    panels.mini.show(canvasTexture(stills.mini), 0.2);
    panels.photo.show(canvasTexture(stills.photo), 0.4);
    this.draw();
  }

  /** Fetches the pages of the products, so that they are there when the laptop is opened. */
  fetch() {
    for (const { slug, page } of SHOWN) {
      if (!slug || !page || this.pages.has(slug)) continue;
      const image = new Image();
      image.decoding = "async";
      image.src = page.src;
      image.onload = () => (this.drawn.lid = "");
      this.pages.set(slug, image);
    }
  }

  /** Plays one part of the working session on the left monitor. */
  session(part: Part) {
    this.shown = -1;
    if (part === "work") this.typed = 0;
    this.part = part;
    this.at = 0;
    this.running = true;
    this.drawn.left = -1;
  }

  /** Shows a part of the session as it ends. */
  still(part: Part) {
    this.shown = -1;
    this.typed = 0;
    this.part = part;
    this.at = SESSION[part].long + 1;
    this.running = false;
    this.drawn.left = -1;
  }

  /** Builds the dashboard on the right monitor up to here. */
  build(share: number, now = false) {
    if (this.counted !== null || this.shown >= 0) this.drawn.right = -1;
    if (this.shown >= 0) this.drawn.left = -1;
    this.shown = -1;
    this.counted = null;
    this.built.goal = share;
    if (now) this.built.set(share);
  }

  /** Shows this many of the bills on the right monitor. */
  bills(count: number) {
    if (count !== this.counted || this.shown >= 0) this.drawn.right = -1;
    if (this.shown >= 0) this.drawn.left = -1;
    this.shown = -1;
    this.counted = count;
  }

  /** Shows one of the products over both monitors: its page on the left one, and what it is on the right one. */
  present(product: number) {
    this.before = this.shown;
    this.shown = product;
    this.come = this.stays = 0;
  }

  /** Muezza writes some more of her line. */
  paw(share: number) {
    this.typed = clamp(this.typed + share);
    this.drawn.left = -1;
  }

  /** Opens a page on the travel laptop. */
  open(page: number) {
    if (page === this.page) return;
    this.was = this.page;
    this.page = page;
    this.slide = 0;
    this.scroll.set(0);
  }

  step(dt: number) {
    this.bright.step(dt);
    this.scroll.step(dt);
    this.built.step(dt);
    if (this.running) {
      this.at += dt;
      if (this.at > SESSION[this.part].long + 1) this.running = false;
    }
    this.slide = clamp(this.slide + dt / 0.55);
    this.come = clamp(this.come + dt / 0.6);
    this.stays += dt;
    this.since += dt;
    if (this.since < 1 / DRAWS_A_SECOND) return;
    this.since = 0;
    this.draw();
  }

  private draw() {
    const { panels } = this.interior;
    const on = this.bright.value;
    for (const name of ["monitor-left", "monitor-right", "laptop-side", "laptop-far", "laptop-lid"]) panels[name].mesh.material.uniforms.uOn.value = on;

    const lid = `${this.page} ${this.slide.toFixed(3)} ${this.scroll.value.toFixed(4)}`;
    if (lid !== this.drawn.lid) {
      this.drawn.lid = lid;
      this.drawLid();
      this.lid.texture.needsUpdate = true;
    }
    if (this.shown >= 0) return this.drawProduct();
    const left = Math.round(this.at * 20);
    if (left !== this.drawn.left) {
      this.drawn.left = left;
      drawSession(this.left.pen, this.part, this.at, this.fonts, this.typed);
      this.left.texture.needsUpdate = true;
    }
    const right = Math.round(this.built.value * 200);
    if (right !== this.drawn.right) {
      this.drawn.right = right;
      if (this.counted === null) drawDashboard(this.right.pen, clamp(this.built.value), this.fonts);
      else drawBills(this.right.pen, this.counted, this.fonts);
      this.right.texture.needsUpdate = true;
    }
  }

  /** The two monitors with one product. The next one pushes it out to the left. */
  private drawProduct() {
    const { left, right } = this;
    const t = ease(this.come);
    // The page goes down slowly while one looks at it.
    const down = 0.22 * clamp((this.stays - 0.4) / 2.6);
    for (const { pen, texture } of [left, right]) {
      const { width: w, height: h } = pen.canvas;
      const draw = (product: number, x: number) => (pen === left.pen ? this.drawPage(product, x, w, h, down, pen) : this.drawName(product, x, w, h));
      if (t < 1 && this.before >= 0) draw(this.before, -w * t);
      if (t < 1 && this.before < 0) {
        pen.fillStyle = INK.deep;
        pen.fillRect(0, 0, w, h);
      }
      draw(this.shown, w * (1 - t));
      texture.needsUpdate = true;
    }
  }

  /** The name of a product in its own colours, and what it is. */
  private drawName(product: number, x: number, w: number, h: number) {
    const { pen } = this.right;
    const { title, kind, ground, text } = SHOWN[product];
    pen.save();
    pen.translate(x, 0);
    pen.fillStyle = ground ?? INK.maroon;
    pen.fillRect(0, 0, w + 1, h);
    pen.fillStyle = text ?? INK.cream;
    pen.textBaseline = "alphabetic";
    pen.textAlign = "left";
    const font = (size: number) => `${size}px ${this.fonts.poster}`;
    const size = fit(pen, title, font, w * 0.86, h * 0.4, h * 0.3, 1);
    pen.font = font(size);
    pen.fillText(title, w * 0.07, h * 0.5);
    pen.font = `500 ${h * 0.082}px ${this.fonts.text}`;
    write(pen, kind[0].toUpperCase() + kind.slice(1), w * 0.075, h * 0.66, w * 0.84, h * 0.1);
    pen.restore();
  }

  private drawLid() {
    const { pen } = this.lid;
    const { width: w, height: h } = pen.canvas;
    const t = ease(this.slide);
    if (t < 1) this.drawPage(this.was, -w * 0.25 * t, w, h, 0);
    this.drawPage(this.page, w * (1 - t), w, h, this.scroll.value);
  }

  private drawPage(page: number, x: number, w: number, h: number, scroll: number, pen = this.lid.pen) {
    const { fonts } = this;
    const bar = h * 0.085;
    const project = SHOWN[page];
    pen.save();
    pen.translate(x, 0);
    pen.fillStyle = project ? (project.ground ?? INK.cream) : INK.cream;
    pen.fillRect(0, 0, w, h);
    if (project) {
      const image = this.pages.get(project.slug ?? "");
      if (image?.complete && image.naturalWidth) {
        const high = (w * image.naturalHeight) / image.naturalWidth;
        inside(pen, 0, bar, w, h - bar, () => pen.drawImage(image, 0, -scroll * Math.max(0, high - (h - bar)), w, high));
      } else {
        pen.fillStyle = project.text ?? INK.maroon;
        pen.textAlign = "center";
        pen.font = `${h * 0.14}px ${fonts.poster}`;
        pen.fillText(project.title, w / 2, h * 0.56);
        pen.textAlign = "left";
      }
    } else this.drawOverview(w, h, bar);
    // The bar of the browser.
    pen.fillStyle = "#3a0d18";
    pen.fillRect(0, 0, w, bar);
    ["#f7b027", "#f4a0b7", "#a9d3ec"].forEach((fill, i) => {
      pen.fillStyle = fill;
      pen.beginPath();
      pen.arc(bar * (0.55 + i * 0.42), bar / 2, bar * 0.13, 0, 7);
      pen.fill();
    });
    round(pen, w * 0.22, bar * 0.2, w * 0.56, bar * 0.6, bar * 0.3, "#5b2030");
    pen.fillStyle = "#fbeccb";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.font = `600 ${bar * 0.36}px ${fonts.plain}`;
    pen.fillText(project?.link ? new URL(project.link).host.replace(/^www\./, "") : "zuhayrr.com/work", w / 2, bar * 0.52);
    pen.textAlign = "left";
    pen.textBaseline = "alphabetic";
    pen.restore();
  }

  /** All five products next to each other. */
  private drawOverview(w: number, h: number, bar: number) {
    const { pen } = this.lid;
    const { fonts } = this;
    pen.fillStyle = INK.crimson;
    pen.font = `${h * 0.12}px ${fonts.poster}`;
    pen.fillText("My work", w * 0.06, bar + h * 0.15);
    const places: [number, number, number, number][] = [[0.06, 0.29, 0.42, 0.42], [0.52, 0.29, 0.2, 0.2], [0.74, 0.29, 0.2, 0.2], [0.52, 0.565, 0.2, 0.2], [0.74, 0.565, 0.2, 0.2]];
    SHOWN.forEach((project, i) => {
      const [x, y, wide, high] = [places[i][0] * w, places[i][1] * h, places[i][2] * w, places[i][3] * w * 0.625];
      round(pen, x, y, wide, high, h * 0.012, project.ground ?? INK.marigold);
      const image = this.pages.get(project.slug ?? "");
      if (image?.complete && image.naturalWidth) inside(pen, x, y, wide, high, () => pen.drawImage(image, 0, 0, wide, (wide * image.naturalHeight) / image.naturalWidth));
      pen.fillStyle = INK.maroon;
      pen.font = `700 ${h * (i ? 0.03 : 0.042)}px ${fonts.text}`;
      pen.fillText(project.title, x, y + high + h * (i ? 0.036 : 0.052));
    });
  }
}
