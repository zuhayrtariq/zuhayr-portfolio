import { BoxGeometry, Mesh, Quaternion, Vector3, type WebGLRenderer } from "three";
import { timeThere } from "@/lib/clock";
import { Books, dyed } from "./books";
import { Cat } from "./cat";
import { inside, Rig, type Shot, type Solid } from "./camera";
import { Cut, Take } from "./clock";
import { PaperCV, TINY } from "./cv";
import { CatView, type CatAbout } from "./fur";
import { Hers } from "./hers";
import { LAMPS, type LampName } from "./hours";
import { Keepsakes } from "./keepsakes";
import { LIFE, type Living } from "./life";
import { canvasTexture, type Files, type Interior } from "./interior";
import type { Pack } from "./pack";
import { cubeUniform, surfaceMaterial } from "./surface";
import { clamp, ease, mix, smooth, Spring } from "./numbers";
import { Floor, type Spot } from "./path";
import type { Fonts } from "./pen";
import { PersonView } from "./people";
import { Person, type HandGoal, type Seat } from "./person";
import { drawPrints } from "./prints";
import { Prowl, PROWLS, type Prowling, type Whereabouts } from "./prowl";
import { Receipt } from "./receipt";
import { Screens } from "./shows";
import { Stage, type Tier } from "./stage";
import type { PeopleAbout } from "./people";

/** The sounds that things in the room make. The page plays them, if the visitor wants to hear anything. */
export type Noise = "step" | "tap" | "door" | "switch" | "book" | "page" | "paper" | "pop" | "laptop" | "keys" | "print" | "hop" | "sit" | "roll" | "needle" | "spin" | "clasp" | "land" | "meow" | "rattle" | "pour" | "crunch" | "bounce" | "shutter";
export type Play = (noise: Noise, at?: Vector3, strength?: number) => void;

export interface Loaded {
  files: Files;
  guest: Pack<PeopleAbout>;
  host: Pack<PeopleAbout>;
  cat: Pack<CatAbout>;
}

const UP = new Vector3(0, 1, 0);

/** Several round things in a row, for something long: from the first middle to the last. */
const row = (count: number, from: Spot, to: Spot, r: number, high: number): Solid[] =>
  Array.from({ length: count }, (_, i) => ({ x: mix(from.x, to.x, i / (count - 1)), z: mix(from.z, to.z, i / (count - 1)), r, low: 0, high }));

/** Furniture that the camera can go over, but behind which somebody small cannot be seen: the sideboard with the speakers on it, the records, the desk, the window seat with its pillows, the bench, the pouf, the suitcase and the leaves of the palms. */
const LOW: Solid[] = [
  ...row(5, { x: 2.75, z: -1.24 }, { x: 2.75, z: 0.24 }, 0.3, 1),
  { x: 2.76, z: 0.72, r: 0.26, low: 0, high: 0.48 },
  ...row(4, { x: -1.4, z: -2.02 }, { x: 0.16, z: -2.02 }, 0.36, 0.8),
  // The wing of the L-shaped desk, coming forward from its left end.
  ...row(3, { x: -1.37, z: -1.86 }, { x: -1.37, z: -1.0 }, 0.34, 0.8),
  ...row(6, { x: -2.68, z: -1.5 }, { x: -2.68, z: 0.9 }, 0.32, 0.9),
  ...row(6, { x: -0.2, z: 2.24 }, { x: 1, z: 2.24 }, 0.25, 0.54),
  { x: -1.62, z: 1.32, r: 0.32, low: 0, high: 0.4 },
  { x: 1.38, z: -2.2, r: 0.28, low: 0, high: 0.84 },
  { x: -2.58, z: 2.02, r: 0.95, low: 0.4, high: 1.8 },
  { x: -2.62, z: -2.16, r: 0.95, low: 0.4, high: 1.8 },
];
const ALONG_Z = new Vector3(0, 0, 1);

/** The laptop that travels: the middle of its foot on the side table, and where its lid turns. */
const LAPTOP = new Vector3(-2.0, 0.491, 0.33);
const LID = new Vector3(-1.892, 0.502, 0.33);
const LID_OPEN = -1.92;

/** Zuhayr's place on the window seat, beside the visitor and turned a little towards them. */
const BESIDE: Seat = { x: -2.62, z: -0.84, high: 0.465, facing: Math.PI / 2 - 0.22, feet: 0.42 };

/** Where the pointer of the record player rests, and where it plays. */
const NEEDLE = { rest: 0, start: 0.42, end: 0.72 };

/** Where the visitor stands to open the CV, and to jump onto the table. */
export const JUMP: Spot = { x: 0.44, z: 1.5 };

/** The things in the room that move by themselves or by somebody's hand. Each number says how far a movement has gone. */
export interface Props {
  door: number;
  /** The laptop: 0 on the side table, 1 on the lap. */
  lap: number;
  lid: number;
  /** Which book, how far it is out of the shelf, and how far it is open. */
  book: number;
  out: number;
  open: number;
  /** The visitor: 0 as tall as everybody, 1 small enough for the paper world. */
  small: number;
  /** The chair: 0 in the room, 1 at the desk. */
  near: number;
  needle: number;
}

/** A person as something that the camera has to go around: the legs, the body, and the head with the neck. */
const partsOf = ({ x, z, figure: { place, at } }: Person): Solid[] => {
  const [hips, chest, head] = [place[at.hips], place[at.chest], place[at.head]];
  return [
    { x, z, r: 0.27, low: 0, high: hips.y + 0.1 },
    { x: chest.x, z: chest.z, r: 0.2, low: 0, high: head.y },
    { x: head.x, z: head.z, r: 0.16, low: head.y - 0.14, high: head.y + 0.3, fills: true },
  ];
};

/** The room as something that lives: the people, the things that move, the light and the camera. The tour tells it what to do. */
export class World {
  readonly stage: Stage;
  readonly floor: Floor;
  readonly rig: Rig;
  readonly guest: Person;
  readonly host: Person;
  /** Muezza, and where she is. */
  readonly cat: Cat;
  perch: Whereabouts = null;
  readonly views: { guest: PersonView; host: PersonView; cat: CatView };
  readonly cv: PaperCV;
  readonly books: Books;
  readonly receipt: Receipt;
  readonly keepsakes: Keepsakes;
  /** Muezza's bowl, her food and the ball. */
  readonly hers: Hers;
  readonly screens: Screens;
  readonly prop: Props = { door: 0, lap: 0, lid: 0, book: 0, out: 0, open: 0, small: 0, near: 0, needle: 0 };
  /** What the light goes to. */
  readonly mood: Record<"hour" | LampName, Spring>;
  /** Whether the visitor's place is counted inside the paper world. */
  inPaper = false;
  /** The two ends of the visitor's jump: on the floor, and on the paper. */
  readonly hop = { room: { ...JUMP } as Spot, paper: PaperCV.at(0, 0.5) as Spot };
  /** Somewhere to sit. */
  readonly seats: { chair: Seat; window: Seat; beside: Seat };
  /** How fast the record turns, in turns a second. */
  readonly record = new Spring(0, 1.6);
  readonly globe = { speed: 0.12, turn: 0 };
  /** Follows the visitor along the CV, more calmly than they walk. */
  readonly pan = new Spring(0, 1.1);
  play: Play = () => {};
  /** Whether the record player is to play. The needle goes there by itself, unless somebody's hand is on it. */
  music = false;
  handOnNeedle = false;
  /** Puts on the next record. */
  nextRecord: () => void = () => {};
  /** Takes a picture of everybody, at the end of the tour. */
  snap: () => void = () => {};
  time = 0;
  private readonly cube = cubeUniform();
  private readonly hands: { hour: Mesh; minute: Mesh };
  private readonly table = new Vector3();
  private readonly lidTurn = new Quaternion();
  private readonly laptopTurn = new Quaternion();
  private clockAt = -1;
  /** What Zuhayr shows to somebody who walks around alone, where they stand for it, and where the visitor does. */
  shows: { look: Vector3 | (() => Vector3); spot: Spot; visitor: Spot; kneels?: boolean } | null = null;
  private living: Living = "scene";
  private life = new Take();
  private prowling: Prowling = "scene";
  private prowl = new Take();

  constructor(renderer: WebGLRenderer, { files, guest, host, cat }: Loaded, tier: Tier, fonts: Fonts, first: Shot) {
    const { about } = files.pack;
    const prints = canvasTexture(drawPrints(about, fonts));
    prints.flipY = false;
    const stage = (this.stage = new Stage(renderer, files, prints, tier));
    const { interior, lighting } = stage;
    const { chair, table } = about.places;
    this.floor = new Floor(files.pack);
    this.guest = new Person(guest.about.bones, 1, { out: 0.23, turn: 0.02 });
    this.host = new Person(host.about.bones, 2);
    this.cat = new Cat(cat.about.bones, cat.about.gape);
    this.cat.onLand = (hard) => this.play("land", new Vector3(this.cat.x, this.cat.ground, this.cat.z), hard);
    this.views = {
      guest: new PersonView(guest, this.guest, lighting, stage.key, tier.taps),
      host: new PersonView(host, this.host, lighting, stage.key, tier.taps),
      cat: new CatView(cat, this.cat, { uniforms: { ...lighting.uniforms, ...stage.key.uniforms }, cubeAt: (x, y, z, out) => lighting.cubeAt(x, y, z, out) }, { taps: Math.min(tier.taps, 6), layers: tier.layers, locks: tier.locks, near: 460, smooth: stage.film.look.smooth > 0 }),
    };
    for (const view of Object.values(this.views)) stage.add(view);
    this.seats = { chair: { x: chair.x, z: chair.z, high: 0.47, facing: Math.PI, feet: 0.4, back: 0.1 }, window: { x: -2.62, z: -0.16, high: 0.465, facing: Math.PI / 2, feet: 0.42 }, beside: BESIDE };
    this.host.sitNow(this.seats.chair);
    this.guest.stand({ x: 2.24, z: -3.25, facing: 0 });

    const detail = tier.taps > 5 ? 1 : 0.7;
    this.cv = new PaperCV(about, { lighting, key: stage.key, cube: this.cube }, fonts, detail);
    this.table.set(table.x, table.high + 0.0015, table.z);
    interior.group("core").add(this.cv.root);
    this.books = new Books(about, interior, lighting, fonts, detail);
    this.receipt = new Receipt(about, interior, lighting, fonts);
    this.keepsakes = new Keepsakes(about, interior, lighting, fonts, detail, tier.taps);
    this.keepsakes.medal.onKnock = (hard) => this.play("tap", new Vector3(...this.keepsakes.medal.middle), 0.2 + 0.5 * hard);
    this.hers = new Hers(interior, lighting, fonts, tier.taps, this.floor, (noise, at, strength) => this.play(noise, at, strength));
    this.screens = new Screens(interior, fonts, detail);
    this.hands = this.clock(interior);

    this.mood = { hour: new Spring(0, 5), ...(Object.fromEntries(LAMPS.map((name) => [name, new Spring(name === "hall" ? 1 : 0, 0.5)])) as Record<LampName, Spring>) };
    this.rig = new Rig(stage.camera, stage.film, first);
    this.rig.solids = () => this.furniture();
    this.rig.people = () => (this.inPaper ? [this.host] : [this.host, this.guest]).flatMap(partsOf);
  }

  /** The furniture that the camera must not fly through. */
  private furniture(): Solid[] {
    const { chair } = this.seats;
    return [
      { x: chair.x, z: chair.z, r: 0.46, low: 0, high: 1.4 },
      { x: 0.93, z: -2.1, r: 0.28, low: 0, high: 1.8 },
      { x: 1.22, z: 0.98, r: 0.32, low: 1.66, high: 2.9 },
      { x: 1.22, z: 0.98, r: 0.56, low: 0.55, high: 0.95 },
      { x: -0.95, z: -2.15, r: 0.36, low: 0.7, high: 1.36 },
      { x: -0.32, z: -2.18, r: 0.36, low: 0.7, high: 1.36 },
      { x: -2.58, z: 2.02, r: 0.55, low: 0, high: 1.5 },
      { x: -2.62, z: -2.16, r: 0.5, low: 0, high: 1.5 },
      { x: 3, z: -0.5, r: 0.5, low: 1.3, high: 1.85 },
    ];
  }

  /** Whether furniture stands between a place in the room and an eye. */
  hidden(place: Vector3, eye: Vector3) {
    const furniture = [...this.furniture(), ...LOW];
    for (let i = 1; i <= 32; i++) if (furniture.some((solid) => inside(solid, toward.lerpVectors(place, eye, i / 32)))) return true;
    return false;
  }

  /** The hands of the clock on the wall. It shows the time in Karachi. */
  private clock({ group, own }: Interior) {
    const hand = (long: number, wide: number, up: number) => {
      const geometry = new BoxGeometry(wide, long, 0.004);
      geometry.translate(0, long / 2 - 0.018, 0);
      dyed(geometry, "#33060f", 0.5);
      const cube = cubeUniform();
      const mesh = new Mesh(geometry, surfaceMaterial({ ...this.stage.lighting.uniforms, ...own, uCube: cube }, { lit: "cube", taps: 1 }));
      mesh.position.set(2.2, 2.5, up);
      mesh.userData.cube = cube;
      group.call(this.stage.interior, "back").add(mesh);
      return mesh;
    };
    return { hour: hand(0.085, 0.0095, -2.4605), minute: hand(0.122, 0.0065, -2.456) };
  }

  /** Tells Zuhayr what to do with themselves. */
  hostDoes(what: Living, again = false) {
    if (what === this.living && !again) return;
    this.life.end();
    this.living = what;
    const take = (this.life = new Take());
    LIFE[what](take, this).catch((why: unknown) => {
      if (!(why instanceof Cut)) throw why;
    });
  }

  /** What Muezza does just now. */
  get catIs() {
    return this.prowling;
  }

  /** Tells Muezza what to do with herself. */
  catDoes(what: Prowling) {
    if (what === this.prowling) return;
    this.prowl.end();
    this.prowling = what;
    const take = (this.prowl = new Take());
    PROWLS[what](take, this, new Prowl(take, this)).catch((why: unknown) => {
      if (!(why instanceof Cut)) throw why;
    });
  }

  /** How free Muezza's way is: nobody has to climb over her. */
  private wayOf() {
    const { cat, guest, host } = this;
    if (!cat.walking || this.perch) return 1;
    const [sin, cos] = [Math.sin(cat.facing), Math.cos(cat.facing)];
    let free = 1;
    for (const person of this.inPaper ? [host] : [guest, host]) {
      if (person.speed < 0.2) continue;
      const [x, z] = [person.x - cat.x, person.z - cat.z];
      const ahead = x * sin + z * cos;
      if (ahead < 0 && Math.hypot(x, z) < 0.95) free = Math.max(free, 1.45);
      else if (ahead > 0) free = Math.min(free, smooth(0.36, 0.6, Math.hypot(x - sin * 0.24, z - cos * 0.24)));
    }
    return free;
  }

  /** Zuhayr's lap, while they sit: where she can lie across it, and how high it is. */
  lapAt() {
    const { host } = this;
    const { place, at } = host.figure;
    const [hips, knees] = [lapFrom.copy(place[at.thighL]).add(place[at.thighR]).multiplyScalar(0.5), lapTo.copy(place[at.shinL]).add(place[at.shinR]).multiplyScalar(0.5)];
    hips.lerp(knees, 0.56);
    return { x: hips.x, z: hips.z, ground: hips.y + 0.082, facing: host.facing - Math.PI / 2 };
  }

  /** The light at once, without waiting. */
  setMood(mood: Partial<Record<"hour" | LampName, number>>) {
    for (const [name, value] of Object.entries(mood)) this.mood[name as "hour"].set(value);
  }

  toMood(mood: Partial<Record<"hour" | LampName, number>>) {
    for (const [name, value] of Object.entries(mood)) this.mood[name as "hour"].goal = value;
  }

  /** Where the middle of the chapter that the camera follows is, in the room. */
  paperPlace(x: number, y: number, z: number, out = new Vector3()) {
    return out.set(x, y, z).multiplyScalar(TINY).add(this.table);
  }

  /** The other way round: where a place in the room is for somebody inside the paper world. */
  onPaper(at: Vector3) {
    return at.sub(this.table).divideScalar(TINY);
  }

  /** Where the visitor's feet are in the room, however small they are. */
  guestAt(out = new Vector3()) {
    const { group } = this.views.guest;
    return out.set(this.guest.x, this.guest.lift, this.guest.z).multiplyScalar(group.scale.x).add(group.position);
  }

  step(dt: number) {
    this.time += dt;
    const { stage, prop, guest, host, cv, seats } = this;
    stage.time = this.time;

    for (const spring of Object.values(this.mood)) spring.step(dt);
    const { hour, ...lamps } = this.mood;
    stage.lighting.set({ hour: clamp(hour.value), ...Object.fromEntries(Object.entries(lamps).map(([name, spring]) => [name, Math.max(0, spring.value)])) });

    // The chair rolls between the room and the desk.
    const { chair } = stage.interior.files.pack.about.places;
    const roll = -0.27 * ease(prop.near);
    if (Math.abs(seats.chair.z - (chair.z + roll)) > 1e-5) {
      seats.chair.z = chair.z + roll;
      for (const person of [host, guest]) if (person.seat === seats.chair) person.roll();
    }
    stage.interior.group("chair").position.z = roll;
    const seat = stage.interior.movers["chair-seat"].pivot;
    seat.position.z = chair.z + roll;
    seat.rotation.y = seats.chair.facing - Math.PI;

    this.life.step(dt);
    guest.step(dt);
    host.step(dt);
    this.prowl.step(dt);
    if (this.perch === "lap") {
      const { cat } = this;
      const lap = this.lapAt();
      // Before she lies down there and before she jumps off, she turns by herself.
      cat.carry(cat.pose === "stand" ? { ...lap, facing: cat.facing } : lap);
    }
    this.cat.dark = 0.35 + 0.65 * smooth(0.1, 0.5, hour.value);
    this.cat.free = this.wayOf() * this.cat.eager;
    this.views.cat.calm = smooth(0.12, 0.42, hour.value);
    this.cat.step(dt);
    this.placeGuest();
    this.moveThings(dt);

    cv.step(dt);
    this.lightPaper();
    this.carry();
    this.books.light();
    this.receipt.update(dt);
    this.keepsakes.update(dt, this.time);
    this.hers.update(dt);
    this.screens.step(dt);
    if (this.inPaper) this.pan.goal = guest.x;
    this.pan.step(dt);
    this.rig.step(dt, this.time);
  }

  private moveThings(dt: number) {
    const { prop, stage } = this;
    const { movers } = stage.interior;
    movers.door.pivot.rotation.y = -1.62 * prop.door;
    // The laptop and its lid go together.
    const goal = this.laptopAt();
    movers.laptop.pivot.quaternion.copy(goal.turn);
    movers.laptop.pivot.position.copy(LAPTOP).negate().applyQuaternion(goal.turn).add(goal.at);
    movers["laptop-lid"].pivot.position.copy(LID).sub(LAPTOP).applyQuaternion(goal.turn).add(goal.at);
    movers["laptop-lid"].pivot.quaternion.copy(goal.turn).multiply(this.lidTurn.setFromAxisAngle(ALONG_Z, LID_OPEN * prop.lid));
    // The record player.
    if (!this.handOnNeedle) {
      prop.needle = clamp(prop.needle + (this.music ? dt / 1.1 : -dt / 0.6));
      this.record.goal = this.music ? 0.55 : 0;
    }
    this.record.step(dt);
    movers.platter.pivot.rotation.y -= this.record.value * Math.PI * 2 * dt;
    movers.tonearm.pivot.rotation.y = -mix(NEEDLE.rest, NEEDLE.start + ((this.time * 0.0012) % (NEEDLE.end - NEEDLE.start)), ease(prop.needle));
    // The globe slows down after a push.
    this.globe.speed += (0.05 - this.globe.speed) * Math.min(1, dt * 0.5);
    this.globe.turn += this.globe.speed * dt;
    movers.globe.pivot.quaternion.setFromAxisAngle(globeAxis.set(...(stage.interior.files.pack.about.moves.globe.axis as [number, number, number])), this.globe.turn);
    // The clock.
    if (this.time - this.clockAt > 5 || this.clockAt < 0) {
      this.clockAt = this.time;
      const [h, m] = timeThere().split(":").map(Number);
      this.hands.minute.rotation.z = (-m / 60) * Math.PI * 2;
      this.hands.hour.rotation.z = (-((h % 12) + m / 60) / 12) * Math.PI * 2;
    }
    for (const mesh of Object.values(this.hands)) {
      const { cube } = mesh.userData as { cube: { value: Vector3[] } };
      stage.lighting.cubeAt(2.2, 2.5, -2.4, side18);
      cube.value.forEach((value, i) => value.fromArray(side18, i * 3));
    }
  }

  /** Where the travel laptop is: on its table, on the lap of the visitor, or on the way. */
  laptopAt() {
    const t = ease(this.prop.lap);
    const { window: seat } = this.seats;
    const at = this.laptopPlace.copy(LAPTOP);
    const lap = lapAt.set(seat.x + 0.395, seat.high + 0.163, seat.z);
    at.lerp(lap, t);
    at.y += Math.sin(Math.PI * t) * 0.1;
    this.laptopTurn.setFromAxisAngle(ALONG_Z, 0.06 * t);
    return { at, turn: this.laptopTurn };
  }
  private readonly laptopPlace = new Vector3();

  /** A place on the travel laptop, counted from the middle of its foot: towards the reader, up, and to the reader's right. */
  onLaptop(back: number, up: number, right: number, out = new Vector3()) {
    const { at, turn } = this.laptopAt();
    return out.set(-back, up, right).applyQuaternion(turn).add(at);
  }

  /** The middle of the open lid, and where one looks at it from. */
  lidAt(out = new Vector3()) {
    const { at, turn } = this.laptopAt();
    return out.copy(LID).sub(LAPTOP).add(lidMiddle.set(-Math.cos(LID_OPEN), -Math.sin(LID_OPEN), 0).multiplyScalar(0.105)).applyQuaternion(turn).add(at);
  }

  /** Where the book is that the visitor has in their hands, or takes from the shelf. */
  private carry() {
    const { books, prop, guest } = this;
    books.volumes.forEach((volume, i) => {
      if (i !== prop.book || prop.out <= 0) {
        if (volume.open || !volume.root.position.equals(volume.home.at)) {
          volume.root.position.copy(volume.home.at);
          volume.root.quaternion.copy(volume.home.turn);
          books.open(i, 0);
        }
        return;
      }
      const { root, home, high } = volume;
      // First straight out of the row, then in front of the reader, turned with its pages towards them.
      const slide = ease(clamp(prop.out / 0.4));
      const lift = ease(clamp((prop.out - 0.32) / 0.68));
      const [sin, cos] = [Math.sin(guest.facing), Math.cos(guest.facing)];
      out.copy(home.at);
      out.x -= 0.27 * slide;
      reading.set(guest.x + sin * 0.36, 1.2 - high / 2, guest.z + cos * 0.36);
      readingTurn.setFromAxisAngle(UP, guest.facing + Math.PI / 2).multiply(tip.setFromAxisAngle(ALONG_Z, 0.66));
      root.position.copy(out).lerp(reading, lift);
      root.quaternion.copy(home.turn).slerp(readingTurn, lift);
      books.open(i, prop.open);
    });
  }

  /** The hand on the back of a book that comes out of the row. */
  spineGrip(): HandGoal {
    const { root, high, thick } = this.books.volumes[this.prop.book];
    const at = new Vector3(-0.085, high * 0.62, thick / 2 + 0.012);
    const [along, back] = [new Vector3(1, 0.05, -0.12), new Vector3(0.1, 0.15, 1)];
    root.localToWorld(at);
    return { at, along: along.applyQuaternion(root.quaternion).normalize(), back: back.applyQuaternion(root.quaternion).normalize() };
  }

  private placeGuest() {
    const { prop, guest, hop } = this;
    const { group } = this.views.guest;
    this.views.guest.paper = clamp((prop.small - 0.55) / 0.4);
    const settled = this.inPaper ? prop.small >= 1 : prop.small <= 0;
    if (settled) {
      group.scale.setScalar(this.inPaper ? TINY : 1);
      if (this.inPaper) group.position.copy(this.table);
      else group.position.set(0, 0, 0);
    } else {
      const t = ease(prop.small);
      const scale = Math.exp(Math.log(TINY) * t);
      const paper = this.paperPlace(hop.paper.x, 0.012, hop.paper.z, reading);
      out.set(hop.room.x, 0, hop.room.z).lerp(paper, t);
      out.y += Math.sin(Math.PI * t) * 0.42 * (1 - 0.35 * t);
      group.scale.setScalar(scale);
      group.position.set(out.x - guest.x * scale, out.y, out.z - guest.z * scale);
    }
    group.updateMatrixWorld();
  }

  /** The paper world has its own lamp, as strong as the one over the table. */
  private lightPaper() {
    const { stage, cube } = this;
    stage.lighting.cubeAt(this.table.x, 0.95, this.table.z, side18, "pendant");
    cube.value.forEach((side, i) => side.fromArray(side18, i * 3).multiplyScalar(0.8));
    const power = 2.9 * this.mood.pendant.value * (this.cv.unfolded > 0.01 ? 1 : 0);
    stage.key.uniforms.uKey.value.set(1.0, 0.84, 0.64).multiplyScalar(power);
    stage.key.power = power;
  }

  dispose() {
    this.life.end();
    this.prowl.end();
    this.stage.dispose();
  }
}

const side18 = new Float32Array(18);
const out = new Vector3();
const reading = new Vector3();
const readingTurn = new Quaternion();
const tip = new Quaternion();
const lapAt = new Vector3();
const lidMiddle = new Vector3();
const globeAxis = new Vector3();
const lapFrom = new Vector3();
const lapTo = new Vector3();
const toward = new Vector3();
