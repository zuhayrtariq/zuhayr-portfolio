import { BufferGeometry, CapsuleGeometry, CatmullRomCurve3, CylinderGeometry, Float32BufferAttribute, Group, IcosahedronGeometry, Mesh, Quaternion, SphereGeometry, TorusGeometry, TubeGeometry, Vector3, type CanvasTexture, type IUniform } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Interior } from "./interior";
import type { Cube, Lighting } from "./lighting";
import { clamp, mix, random, Spring } from "./numbers";
import type { Floor, Spot } from "./path";
import { pictureOf } from "./paper";
import { INK, sheet, type Fonts, type Pen } from "./pen";
import type { HandGoal } from "./person";
import { bend, made, shadeBehind, turned } from "./shapes";
import { cubeUniform, surfaceMaterial } from "./surface";
import type { Noise } from "./world";

/**
 * What the visitor can do something with for Muezza: her bowl, the tin with her food, and a padel ball. Zuhayr's racket,
 * which the ball belongs to, leans on the wall beside the desk.
 */

/** Where her bowl and her tin stand, in the free corner between the bench and the records. */
export const BOWL: Spot = { x: 2.24, z: 1.78 };
const TIN: Spot = { x: 2.5, z: 1.55 };
/** Where the racket stands, and where the ball lies before anybody has thrown it. */
export const RACKET: Spot = { x: 0.6, z: -2.36 };
const HOME: Spot = { x: 0.6, z: -2.02 };

/** Her bowl: how far its rim is from its middle, how high the rim is, and how high the floor inside. */
const RIM = 0.071;
const HIGH = 0.044;
const DEEP = 0.012;
/** The tin: how wide and how high it is, and how high its middle is above the bowl while somebody pours. */
const ROUND = 0.043;
const TALL = 0.15;
const OVER = 0.25;
/** How many bits of food go into the bowl at a time. */
const PORTION = 46;
const FALLING = 26;

/** The ball: half as wide as it is, how much of its speed it keeps when it bounces, and what slows it down on the floor. */
export const BALL = 0.032;
const BOUNCE = 0.62;
const DRAG = 0.75;
const ROLLS = 0.16;

const at = (x: number, y: number, z: number) => new Vector3(x, y, z);
const Z = new Vector3(0, 0, 1);

/** Something small that is lit by the light at its place, and shades what it stands on. */
class Small {
  readonly root = new Group();
  readonly uniforms: Record<string, IUniform>;
  private readonly cube = cubeUniform();
  private readonly light: Cube = new Float32Array(18);

  constructor(
    interior: Interior,
    private readonly lighting: Lighting,
    private readonly taps: number,
  ) {
    this.uniforms = { ...lighting.uniforms, ...interior.own, uCube: this.cube };
    interior.group("core").add(this.root);
  }

  add(geometry: BufferGeometry, picture?: CanvasTexture) {
    const material = surfaceMaterial(picture ? { ...this.uniforms, uPrints: { value: picture } } : this.uniforms, { lit: "cube", kind: picture ? "print" : "plain", taps: this.taps });
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    this.root.add(mesh);
    return mesh;
  }

  /** The light at a place, a little above the floor. */
  lit(x: number, y: number, z: number) {
    this.lighting.cubeAt(x, y, z, this.light);
    this.cube.value.forEach((side, i) => side.fromArray(this.light, i * 3));
  }
}

/** A shade on the floor under something. */
const shadeUnder = (uniforms: Record<string, IUniform>, wide: number, dark: number) => {
  const shade = shadeBehind(uniforms, wide, wide, dark);
  shade.rotation.x = -Math.PI / 2;
  shade.position.y = 0.0012;
  shade.frustumCulled = false;
  return shade;
};

/** The band around her bowl, with her name on it twice, and a paw in between. */
const bowlBand = (fonts: Fonts) => {
  const [wide, high] = [1024, 96];
  const { canvas, pen } = sheet(wide, high);
  pen.fillStyle = INK.crimson;
  pen.fillRect(0, 0, wide, high);
  pen.fillStyle = INK.paper;
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.font = `${74}px ${fonts.poster}`;
  for (const x of [0.25, 0.75]) pen.fillText("Muezza", wide * x, high * 0.53);
  for (const x of [0, 0.5, 1]) paw(pen, wide * x, high * 0.54, 30);
  return pictureOf(canvas);
};

/** The print of a paw. */
const paw = (pen: Pen, x: number, y: number, size: number) => {
  pen.beginPath();
  pen.ellipse(x, y + size * 0.32, size * 0.5, size * 0.4, 0, 0, 7);
  for (const [dx, dy, lean] of [[-0.62, -0.12, -0.4], [-0.23, -0.52, -0.12], [0.23, -0.52, 0.12], [0.62, -0.12, 0.4]]) {
    pen.moveTo(x + dx * size, y + dy * size);
    pen.ellipse(x + dx * size, y + dy * size, size * 0.19, size * 0.27, lean, 0, 7);
  }
  pen.fill();
};

/** What is on the tin: a fish between two stripes. */
const tinPrint = (fonts: Fonts) => {
  const [wide, high] = [768, 340];
  const { canvas, pen } = sheet(wide, high);
  pen.fillStyle = INK.marigold;
  pen.fillRect(0, 0, wide, high);
  pen.fillStyle = INK.pine;
  pen.fillRect(0, 0, wide, high * 0.11);
  pen.fillRect(0, high * 0.89, wide, high * 0.11);
  for (const x of [0.25, 0.75]) {
    const [cx, cy, r] = [wide * x, high * 0.42, high * 0.2];
    pen.fillStyle = INK.pine;
    pen.beginPath();
    pen.moveTo(cx - r * 1.5, cy);
    pen.quadraticCurveTo(cx - r * 0.2, cy - r * 1.25, cx + r * 0.95, cy);
    pen.quadraticCurveTo(cx - r * 0.2, cy + r * 1.25, cx - r * 1.5, cy);
    pen.moveTo(cx + r * 0.7, cy);
    pen.lineTo(cx + r * 1.6, cy - r * 0.7);
    pen.lineTo(cx + r * 1.35, cy);
    pen.lineTo(cx + r * 1.6, cy + r * 0.7);
    pen.fill();
    pen.fillStyle = INK.marigold;
    pen.beginPath();
    pen.arc(cx - r * 0.95, cy - r * 0.14, r * 0.12, 0, 7);
    pen.fill();
    pen.fillStyle = INK.deep;
    pen.textAlign = "center";
    pen.font = `${high * 0.17}px ${fonts.poster}`;
    pen.fillText("Muezza", cx, high * 0.8);
  }
  return pictureOf(canvas);
};

/** The face of the racket: the colour of the room's sign with a marigold sweep, and the holes that every padel racket has. */
const racketPrint = () => {
  const size = 512;
  const { canvas, pen } = sheet(size, size);
  // A white NOX face, like the real one: pale silver chevrons crossing in an X, and the holes through the foam.
  pen.fillStyle = "#f3f1ec";
  pen.fillRect(0, 0, size, size);
  pen.lineCap = "round";
  pen.strokeStyle = "rgba(176,180,182,0.5)";
  pen.lineWidth = size * 0.1;
  pen.beginPath();
  pen.moveTo(size * 0.16, size * 0.1);
  pen.lineTo(size * 0.84, size * 0.8);
  pen.moveTo(size * 0.84, size * 0.1);
  pen.lineTo(size * 0.16, size * 0.8);
  pen.stroke();
  pen.strokeStyle = "rgba(134,140,144,0.45)";
  pen.lineWidth = size * 0.015;
  pen.beginPath();
  pen.moveTo(size * 0.09, size * 0.04);
  pen.lineTo(size * 0.91, size * 0.86);
  pen.moveTo(size * 0.91, size * 0.04);
  pen.lineTo(size * 0.09, size * 0.86);
  pen.stroke();
  pen.lineCap = "butt";
  pen.fillStyle = "#a7a5a0";
  const step = size * 0.092;
  for (let row = -3; row <= 3; row++)
    for (let i = -3; i <= 3; i++) {
      const [x, y] = [(i + (row % 2 ? 0.5 : 0)) * step, row * step * 0.88];
      if (Math.hypot(x, y) > size * 0.29) continue;
      pen.beginPath();
      pen.arc(size / 2 + x, size * 0.45 + y, size * 0.021, 0, 7);
      pen.fill();
    }
  return pictureOf(canvas);
};

/** Half the outline of the head of the racket, as a share of its height: like a drop, narrow where the throat begins. */
const half = (share: number) => 0.128 * Math.sqrt(Math.max(0, 1 - (2 * share - 1) ** 2)) ** 0.86 * (0.86 + 0.2 * share);

/** A padel racket that stands on its head's edge with the grip up. It is 45 centimetres long and nearly 4 thick. */
const racket = () => {
  const [head, thick, steps] = [0.27, 0.019, 56];
  const edge: Vector3[] = [];
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    const share = 0.5 - 0.5 * Math.cos(angle);
    edge.push(at(half(share) * Math.sign(Math.sin(angle) || 1) * Number(share > 0 && share < 1), head * (1 - share), 0));
  }
  const rim = new TubeGeometry(new CatmullRomCurve3(edge, true, "centripetal"), 110, thick, 9, true);
  // The two faces: fans from the middle to the rim, with the picture straight on them.
  const place: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (const side of [1, -1]) {
    const first = place.length / 3;
    place.push(0, head / 2, side * thick * 0.92);
    uv.push(0.5, 0.5);
    for (const { x, y } of edge) {
      place.push(x, y, side * thick * 0.92);
      uv.push(0.5 + (side * x) / head, y / head);
    }
    for (let i = 0; i < steps; i++) {
      const [a, b] = [first + 1 + i, first + 1 + ((i + 1) % steps)];
      index.push(first, ...(side > 0 ? [b, a] : [a, b]));
    }
  }
  const faces = new BufferGeometry();
  faces.setIndex(index);
  faces.setAttribute("position", new Float32BufferAttribute(place, 3));
  faces.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  faces.computeVertexNormals();
  const bar = (x: number) => new CapsuleGeometry(0.0125, 0.07, 4, 10).rotateZ(x > 0 ? 0.62 : -0.62).translate(x, head + 0.028, 0);
  const frame = [made(rim, { colour: "#efede7", rough: 0.4 }), made(mergeGeometries([bar(0.028), bar(-0.028)])!, { colour: "#efede7", rough: 0.4 })];
  const grip = turned([[0, 0], [0.0165, 0], [0.0172, 0.006], ...Array.from({ length: 9 }, (_, i) => [[0.0166, 0.012 + i * 0.0125], [0.0176, 0.018 + i * 0.0125]] as [number, number][]).flat(), [0.02, 0.127], [0.02, 0.133], [0, 0.135]], 20).translate(0, head + 0.045, 0);
  // The cord that goes round the wrist hangs down from the end of the grip.
  const cord = new TorusGeometry(0.034, 0.0022, 6, 28).scale(0.62, 1.5, 1).translate(0.022, head + 0.13, 0.016);
  // The grip is wrapped in red, and the wrist cord is white.
  return { plain: mergeGeometries([...frame, made(grip, { colour: INK.crimson, rough: 0.8 }), made(cord, { colour: "#f6f3ec", rough: 0.7 })])!, faces: made(faces, { colour: "#ffffff", rough: 0.32 }) };
};

/** A padel ball: felt, with the white seam that winds around it. */
const ballPrint = () => {
  const [wide, high] = [512, 256];
  const { canvas, pen } = sheet(wide, high);
  pen.fillStyle = "#d3e02a";
  pen.fillRect(0, 0, wide, high);
  let seed = 5;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 5200; i++) {
    pen.fillStyle = next() > 0.5 ? "rgba(255,255,190,0.3)" : "rgba(120,140,0,0.24)";
    pen.fillRect(next() * wide, next() * high, 1.5, 3);
  }
  pen.strokeStyle = "#fffdf0";
  pen.lineWidth = 10;
  pen.beginPath();
  for (let i = 0; i <= 128; i++) {
    const turn = (i / 128) * Math.PI * 2;
    pen.lineTo((i / 128) * wide, high * (0.5 + 0.235 * Math.sin(turn * 2)));
  }
  pen.stroke();
  return pictureOf(canvas);
};

/** The ball. Somebody holds it, or it flies, bounces and rolls between the furniture until it lies still. */
export class Ball {
  readonly at = at(HOME.x, BALL, HOME.z);
  readonly speed = new Vector3();
  /** Where the hand is that holds it. */
  private hand: (() => Vector3) | null = null;
  /** Whether whoever holds it goes on holding it when their scene ends, because the next one goes on with it. */
  keep = false;
  /** Whether it has been thrown and Muezza has not finished with it. */
  thrown = false;
  private readonly turn = new Quaternion();
  private readonly spin = new Quaternion();
  private readonly axis = new Vector3();
  private readonly small: Small;
  private readonly shade: Mesh;
  private readonly mesh: Mesh;
  /** Hears when it hits something, and how hard. */
  onBounce: (hard: number) => void = () => {};

  constructor(
    interior: Interior,
    lighting: Lighting,
    taps: number,
    private readonly floor: Floor,
  ) {
    this.small = new Small(interior, lighting, taps);
    this.mesh = this.small.add(made(new SphereGeometry(BALL, 28, 18), { colour: "#ffffff", rough: 0.95 }), ballPrint());
    this.shade = shadeUnder(this.small.uniforms, BALL * 4.4, 0.5);
    this.small.root.add(this.shade);
  }

  get held() {
    return this.hand !== null;
  }

  /** Whether it lies still. */
  get still() {
    return !this.hand && this.speed.lengthSq() < 1e-6 && this.at.y <= BALL + 1e-4;
  }

  hold(hand: () => Vector3) {
    this.hand = hand;
    this.speed.set(0, 0, 0);
  }

  /** Lets it go, with a speed or without. */
  free(speed?: Vector3) {
    if (!this.hand) return;
    this.hand = null;
    if (speed) this.speed.copy(speed);
    else this.speed.set(0, 0, 0);
  }

  /** Sends it over the floor, so fast that it comes to rest near a place. */
  roll(to: Spot) {
    const [dx, dz] = [to.x - this.at.x, to.z - this.at.z];
    const far = Math.max(Math.hypot(dx, dz), 1e-3);
    const speed = speedFor(far);
    this.speed.set((dx / far) * speed, 0.5, (dz / far) * speed);
  }

  /** Where it would come to rest if it left the hand now with this speed. */
  ends(speed: Vector3): Spot {
    const { hand, onBounce } = this;
    const was = [this.at.clone(), this.speed.clone(), this.turn.clone()] as const;
    this.hand = null;
    this.onBounce = () => {};
    this.speed.copy(speed);
    for (let i = 0; i < 900 && !this.still; i++) this.fly(1 / 120);
    const end = { x: this.at.x, z: this.at.z };
    this.hand = hand;
    this.onBounce = onBounce;
    this.at.copy(was[0]);
    this.speed.copy(was[1]);
    this.turn.copy(was[2]);
    return end;
  }

  update(dt: number) {
    const { at: place, hand } = this;
    if (hand) place.copy(hand());
    else for (let left = Math.min(dt, 0.12); left > 1e-6; left -= 1 / 120) this.fly(Math.min(left, 1 / 120));
    this.mesh.position.copy(place);
    this.mesh.quaternion.copy(this.turn);
    this.shade.position.set(place.x, 0.0012, place.z);
    // Higher up its shade is wider and fainter, and in a hand there is none.
    const high = clamp((place.y - BALL) / 0.5);
    this.shade.scale.setScalar(1 + 1.4 * high);
    (this.shade.material as unknown as { uniforms: { uDark: IUniform<number> } }).uniforms.uDark.value = 0.5 * (1 - high) ** 2;
    this.small.lit(place.x, Math.max(0.06, place.y), place.z);
  }

  private fly(h: number) {
    const { at: place, speed, floor } = this;
    if (this.still) return;
    const low = place.y <= BALL + 1e-4 && speed.y <= 0;
    if (low) {
      // On the floor it rolls, and slows down until it stops.
      const fast = Math.hypot(speed.x, speed.z);
      const next = Math.max(0, fast - (DRAG * fast + ROLLS) * h);
      speed.set((speed.x / (fast || 1)) * next, 0, (speed.z / (fast || 1)) * next);
      place.y = BALL;
    } else speed.y -= 9.8 * h;
    // Off the furniture and off the walls.
    const clear = (x: number, z: number) => floor.clear({ x, z });
    const [x, z] = [place.x + speed.x * h, place.z + speed.z * h];
    if (clear(x, z) < NEAR && clear(x, z) <= clear(place.x, place.z)) {
      const slope = { x: clear(place.x + 0.12, place.z) - clear(place.x - 0.12, place.z), z: clear(place.x, place.z + 0.12) - clear(place.x, place.z - 0.12) };
      const long = Math.hypot(slope.x, slope.z) || 1;
      const into = (speed.x * slope.x + speed.z * slope.z) / long;
      if (into < 0) {
        speed.x -= (1.55 * into * slope.x) / long;
        speed.z -= (1.55 * into * slope.z) / long;
        if (into < -0.5) this.onBounce(clamp(-into / 4));
      }
    }
    place.x = clamp(place.x + speed.x * h, -2.96, 2.96);
    place.z = clamp(place.z + speed.z * h, -2.46, 2.46);
    place.y += speed.y * h;
    if (place.y < BALL) {
      place.y = BALL;
      if (speed.y < -0.6) {
        this.onBounce(clamp(-speed.y / 4));
        speed.set(speed.x * 0.86, -speed.y * BOUNCE, speed.z * 0.86);
      } else speed.y = 0;
    }
    const fast = Math.hypot(speed.x, speed.z);
    if (fast > 1e-3) this.turn.premultiply(this.spin.setFromAxisAngle(this.axis.set(speed.z / fast, 0, -speed.x / fast), (fast * h) / BALL));
  }
}

/** The nearest that the ball comes to the furniture, as the map of the floor counts it. */
const NEAR = 0.05;

/** How far the ball rolls when it starts at this speed. */
const rolls = (speed: number) => speed / DRAG - (ROLLS / DRAG ** 2) * Math.log(1 + (DRAG * speed) / ROLLS);
const speedFor = (far: number) => {
  let [low, high] = [0, 6];
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2;
    if (rolls(middle) < far) low = middle;
    else high = middle;
  }
  return high;
};

interface Bit {
  mesh: Mesh;
  speed: Vector3;
  falls: boolean;
}

/** Her bowl, her food, the ball and the racket. */
export class Hers {
  readonly ball: Ball;
  /** How full the bowl is, from 0 to 1. */
  food = 0;
  /** The tin: how far it has been lifted from its place to over the bowl, how far it is tipped, and how far it is shaken aside. */
  private readonly lift = new Spring(0, 0.75);
  private readonly tip = new Spring(0, 0.5);
  private readonly shake = new Spring(0, 0.09);
  /** Whether somebody has the tin in their hand. If not, it goes back to its place. */
  held = false;
  /** How many bowls she has eaten. */
  helpings = 0;
  /** Whether the food in the tin has been heard. That is what brings her. */
  heard = false;
  private readonly bowl: Small;
  private readonly heap: Mesh;
  private readonly tin: Small;
  private readonly tinShade: Mesh;
  private readonly bits: Bit[] = [];
  private due = 0;
  private given = 0;
  private readonly next = random(31);
  private readonly place = new Vector3();
  private readonly turnNow = new Quaternion();

  constructor(
    interior: Interior,
    lighting: Lighting,
    fonts: Fonts,
    taps: number,
    floor: Floor,
    private readonly play: (noise: Noise, at?: Vector3, strength?: number) => void,
  ) {
    floor.block(BOWL, RIM);
    floor.block(TIN, ROUND);
    this.ball = new Ball(interior, lighting, taps, floor);
    this.ball.onBounce = (hard) => play("bounce", this.ball.at, hard);

    // ---------------- the bowl: white, with a crimson band, and wide at its foot so that nobody can push it over
    const bowl = (this.bowl = new Small(interior, lighting, taps));
    const inner: [number, number][] = [...bend(RIM - 0.004, HIGH - 0.004, 0.004, 0, Math.PI, 6), [RIM - 0.014, HIGH * 0.55], [RIM - 0.026, DEEP + 0.004], [RIM - 0.036, DEEP], [0, DEEP]];
    const china = made(turned([[0, 0], [RIM + 0.012, 0], [RIM + 0.0135, 0.0025], [RIM + 0.012, 0.007], [RIM, HIGH - 0.004], ...inner], 56), { colour: "#fff8ea", rough: 0.22 });
    const band = made(turned([[RIM + 0.0117, 0.0085], [RIM + 0.0014, HIGH - 0.0075]], 56), { colour: "#ffffff", rough: 0.3 });
    bowl.add(china);
    bowl.add(band, bowlBand(fonts));
    const bit = (turn: number) => new IcosahedronGeometry(0.0062, 0).scale(1, 0.62, 1.12).rotateY(turn);
    const brown = ["#7a3b16", "#8f4a1d", "#652c10"];
    const { next } = this;
    const heap: BufferGeometry[] = [made(new CylinderGeometry(RIM - 0.017, RIM - 0.03, 0.01, 28).translate(0, -0.007, 0), { colour: "#4f240f", rough: 0.9 })];
    for (let i = 0; i < 150; i++) {
      const [r, turn] = [Math.sqrt(next()) * (RIM - 0.02), next() * 7];
      heap.push(made(bit(next() * 6).rotateX(next() * 0.8).translate(Math.sin(turn) * r, 0.0085 * (1 - (r / RIM) ** 2) + next() * 0.003, Math.cos(turn) * r), { colour: brown[i % 3], rough: 0.85 }));
    }
    this.heap = bowl.add(mergeGeometries(heap.map((part) => (part.index ? part.toNonIndexed() : part)))!);
    bowl.root.position.set(BOWL.x, 0, BOWL.z);
    // Her name looks into the room.
    bowl.root.rotation.y = 0.35 - Math.PI / 2;
    bowl.root.add(shadeUnder(bowl.uniforms, 0.27, 0.62));
    const one = made(bit(0.4), { colour: brown[0], rough: 0.85 });
    for (let i = 0; i < FALLING; i++) {
      const mesh = new Mesh(one, surfaceMaterial(bowl.uniforms, { lit: "cube", taps }));
      mesh.frustumCulled = false;
      mesh.visible = false;
      interior.group("core").add(mesh);
      this.bits.push({ mesh, speed: new Vector3(), falls: false });
    }

    // ---------------- the tin, which is open
    const tin = (this.tin = new Small(interior, lighting, taps));
    const wall = made(turned([[ROUND, 0.004], [ROUND, TALL - 0.004]], 40).translate(0, -TALL / 2, 0), { colour: "#ffffff", rough: 0.36 });
    const metal = made(turned([[0, 0], [ROUND - 0.002, 0], [ROUND + 0.001, 0.002], [ROUND, 0.004]], 40).translate(0, -TALL / 2, 0), { colour: "#c9b27a", rough: 0.35 });
    const lip = made(turned([[ROUND, TALL - 0.004], [ROUND + 0.0014, TALL - 0.001], [ROUND, TALL], [ROUND - 0.003, TALL - 0.002], [ROUND - 0.003, TALL * 0.72], [0, TALL * 0.72]], 40).translate(0, -TALL / 2, 0), { colour: "#b98f3e", rough: 0.4 });
    tin.add(mergeGeometries([metal, lip])!);
    tin.add(wall, tinPrint(fonts));
    this.tinShade = shadeUnder(tin.uniforms, 0.2, 0.6);
    this.tinShade.position.set(TIN.x, 0.0012, TIN.z);
    interior.group("core").add(this.tinShade);

    // ---------------- the racket: it leans on the wall, with the grip up
    const leaning = new Small(interior, lighting, taps);
    const { plain, faces } = racket();
    leaning.add(plain);
    leaning.add(faces, racketPrint());
    leaning.root.position.set(RACKET.x, 0.021, RACKET.z);
    leaning.root.rotation.set(-0.2, 0, 0.07);
    leaning.root.scale.setScalar(1.12);
    this.racket = leaning;
    const foot = shadeUnder(leaning.uniforms, 0.34, 0.5);
    foot.scale.y = 0.5;
    foot.position.set(RACKET.x, 0.0012, RACKET.z + 0.03);
    interior.group("core").add(foot);
    this.update(0);
  }
  private readonly racket: Small;

  /** Lifts the tin over the bowl, or puts it back. */
  raise(up: boolean) {
    this.held = up || this.held;
    this.lift.goal = Number(up);
    if (!up) this.tip.goal = 0;
  }

  pour(on: boolean) {
    this.tip.goal = Number(on);
  }

  /** Shakes the tin, so that she hears it. */
  rattle() {
    this.play("rattle", this.tinAt());
    this.heard = true;
  }

  /** How far the tin is from its place, from 0 to 1. */
  get raised() {
    return this.lift.value;
  }

  /** Whether it is being poured from. */
  get pours() {
    return this.tip.value > 0.8 && this.lift.value > 0.8;
  }

  tinAt(out = new Vector3()) {
    const up = clamp(this.lift.value);
    // In an arc, so that it does not run into the bowl.
    out.set(mix(TIN.x, BOWL.x + 0.1, up), mix(TALL / 2 + 0.001, OVER, up) + 0.05 * Math.sin(Math.PI * up), mix(TIN.z, BOWL.z - 0.02, up));
    out.y += this.shake.value * 0.03;
    out.x += this.shake.value * 0.012;
    return out;
  }

  private tinTurn(out: Quaternion) {
    return out.setFromAxisAngle(Z, 1.95 * this.tip.value);
  }

  /** The left hand around the tin, for somebody who squats behind it. */
  readonly grip = (): HandGoal => {
    const turn = this.tinTurn(new Quaternion());
    const turnHand = (v: Vector3) => v.applyQuaternion(turn);
    const middle = this.tinAt();
    return { at: middle.add(turnHand(at(ROUND + 0.02, 0.035, -0.082))), along: turnHand(at(-0.28, 0.05, 1)).normalize(), back: turnHand(at(1, 0.05, 0.28)).normalize(), elbow: at(0.6, -0.5, -0.4) };
  };

  /** How high the food in the bowl is. */
  private level() {
    return mix(DEEP - 0.004, HIGH - 0.014, Math.sqrt(clamp(this.food)));
  }

  shakeOnce(side: number) {
    this.shake.goal = side;
  }

  update(dt: number) {
    const { tin, bowl, bits, next } = this;
    if (!this.held) this.lift.goal = this.tip.goal = this.shake.goal = 0;
    const [lift, tip] = [this.lift.step(dt), this.tip.step(dt)];
    this.shake.step(dt);
    this.tinAt(tin.root.position);
    tin.root.quaternion.copy(this.tinTurn(this.turnNow));
    (this.tinShade.material as unknown as { uniforms: { uDark: IUniform<number> } }).uniforms.uDark.value = 0.6 * (1 - clamp(lift * 3));
    tin.lit(tin.root.position.x, Math.max(0.12, tin.root.position.y), tin.root.position.z);
    bowl.lit(BOWL.x, 0.09, BOWL.z);
    this.racket.lit(RACKET.x, 0.3, RACKET.z + 0.12);

    // The food falls out of the tin, one bit after the other.
    if (this.pours && this.given < PORTION) {
      this.due += dt * 34;
      while (this.due > 1 && this.given < PORTION) {
        this.due--;
        this.given++;
        const free = bits.find(({ falls }) => !falls);
        if (!free) {
          this.food = Math.min(1, this.food + 1 / PORTION);
          continue;
        }
        free.falls = free.mesh.visible = true;
        this.place.set((next() - 0.5) * ROUND * 1.2, TALL / 2, (next() - 0.5) * ROUND * 1.2).applyQuaternion(this.turnNow).add(tin.root.position);
        free.mesh.position.copy(this.place);
        free.mesh.rotation.set(next() * 6, next() * 6, next() * 6);
        free.speed.set(-0.16 - next() * 0.12, -0.1, (next() - 0.5) * 0.12);
      }
    }
    if (tip < 0.2) this.given = 0;
    for (const one of bits) {
      if (!one.falls) continue;
      one.speed.y -= 9.8 * dt;
      one.mesh.position.addScaledVector(one.speed, dt);
      one.mesh.rotation.x += dt * 9;
      if (one.mesh.position.y > this.level() + 0.004) continue;
      one.falls = one.mesh.visible = false;
      this.food = Math.min(1, this.food + 1 / PORTION);
    }
    const level = this.level();
    this.heap.visible = this.food > 0.015;
    this.heap.position.y = level;
    // The bowl is narrower at the bottom.
    this.heap.scale.set(mix(0.62, 1, clamp((level - DEEP) / (HIGH - 0.014 - DEEP))), clamp(this.food * 4, 0.3, 1), mix(0.62, 1, clamp((level - DEEP) / (HIGH - 0.014 - DEEP))));
    this.ball.update(dt);
  }
}
