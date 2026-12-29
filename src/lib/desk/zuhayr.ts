import { Group, Vector3, Vector4, type Object3D, type PerspectiveCamera, type PointLight, type Ray } from "three";
import type { Cat } from "@/lib/room/cat";
import { catchUp, clamp, wrap } from "@/lib/room/numbers";
import type { Pack } from "@/lib/room/pack";
import type { Spot } from "@/lib/room/path";
import { PersonView, type PeopleAbout } from "@/lib/room/people";
import type { Side } from "@/lib/room/figure";
import { Person, type Goal, type HandGoal, type Seat } from "@/lib/room/person";
import { stroking } from "@/lib/room/stroke";
import { hostPack } from "./host";
import { BALLS, createShade, DAY, GROUND, HomeLight, SIZE, type Studio } from "./living";

/** Cloth and skin take the light as the furniture does. In the dark a face needs a little more of it to be seen. */
const LIGHT = { sun: 1, dark: 1.35 };

/** Zuhayr's chair, seen from the pole that it turns on: how high they sit on it, how far in front of it their feet stand, and how far they lean back. */
const CHAIR = { high: 0.47, feet: 0.4, back: 0.1 };
/** The pads of the armrests, seen from the pole of the chair, in decimetres: how far to each side, how high, and how far forward a wrist lies on one. */
const ARMREST = { x: 3.06, y: 7.07, z: 0.85 };
/** They come from the right, along the front of the chair, in metres. */
const WAY: Spot[] = [
  { x: 1.6, z: 1.46 },
  { x: 1.15, z: 1.44 },
];
/** The way they like to sit once they have said hello: turned a little towards the words on the page, so that it shows that they sit. */
const AT_EASE = -1.02;
/** How far to each side of that they turn the chair after the pointer, in radians, and how far it has to be off before they do. */
const TURNS = { reach: 0.42, off: 0.3, after: 0.7 };
/** While somebody spins the chair, their legs trail this far behind it, in radians. */
const TRAIL = 0.3;
/** How fast the chair has to turn for their feet to stay off the floor, in radians a second. */
const FAST = 0.5;

/** The parts of them that a press can meet: from one joint to the next, and how thick, in metres. */
const LIMBS: [string, string, number][] = [
  ["neck", "head", 0.1],
  ["hips", "chest", 0.19],
  ["chest", "neck", 0.19],
  ...(["L", "R"] as const).flatMap((side): [string, string, number][] => [
    [`arm${side}`, `fore${side}`, 0.075],
    [`fore${side}`, `hand${side}`, 0.065],
    [`thigh${side}`, `shin${side}`, 0.1],
    [`shin${side}`, `foot${side}`, 0.075],
    [`foot${side}`, `toe${side}`, 0.07],
  ]),
];

const at = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** Zuhayr in the room on the home page, the same figure as in the tour. They walk in once the room is there, sit down on their chair and say hello. */
export class Zuhayr {
  readonly group = new Group();
  readonly person: Person;
  /** Whether the chair has to stand still, because they are about to sit down on it. */
  holdsChair = false;
  /** Whether somebody has set the chair spinning. */
  spinning = false;
  /** Over once they have reached the chair, and once they sit and have said hello. */
  readonly arrived: Promise<void>;
  readonly settled: Promise<void>;
  private arrive: () => void = () => {};
  private settle: () => void = () => {};
  private readonly view: PersonView;
  private readonly shade: ReturnType<typeof createShade>;
  private readonly turning: Object3D;
  private readonly seat: Seat;
  /** Where the chair stands, in the measures of the figure. */
  private readonly base = new Vector3();
  private readonly balls = Array.from({ length: BALLS }, () => new Vector4());
  /** Where the pointer is on the page, from -1 to 1, and when it last moved. */
  private readonly pointer = { x: 0, y: 0, at: -100 };
  /** Something in the room that they look at for a while. */
  private readonly noticed = { at: new Vector3(), until: 0 };
  private readonly target = new Vector3();
  private readonly hips = new Vector3();
  private readonly limb = new Vector3();
  private readonly waiting: { until: number; done: () => void }[] = [];
  private inside = false;
  private sits = false;
  private waving = false;
  /** Whether the chair has to stand still for a moment, because Muezza is about to jump. */
  kept = false;
  /** The way their legs point while somebody spins the chair. */
  private feet = 0;
  private turned = 0;
  /** How far their feet are off the floor. */
  private up = 0;
  private spun = false;
  /** For how long the pointer has been off to one side of them. */
  private aside = 0;
  /** Muezza, while she is on their lap, and until when they look at nothing but her. */
  private stroked: Cat | null = null;
  private watching = 0;
  private strokes = false;

  private constructor(
    pack: Pack<PeopleAbout>,
    private readonly studio: Studio,
    private readonly camera: PerspectiveCamera,
    chair: Object3D,
    lamps: PointLight[]
  ) {
    this.person = new Person(pack.about.bones, 2);
    this.view = new PersonView(pack, this.person, new HomeLight(studio, lamps, LIGHT), null, 1);
    this.shade = createShade(this.balls, lamps[0]);
    this.turning = chair.getObjectByName("seat")!;
    chair.updateWorldMatrix(true, false);
    chair.getWorldPosition(this.base).divideScalar(SIZE);
    this.base.y -= GROUND / SIZE;
    this.seat = { x: chair.position.x / SIZE, z: chair.position.z / SIZE, high: CHAIR.high, facing: this.turning.rotation.y, feet: CHAIR.feet, back: CHAIR.back };
    this.arrived = new Promise((done) => (this.arrive = done));
    this.settled = new Promise((done) => (this.settle = done));
    const { group } = this.view;
    group.scale.setScalar(SIZE);
    group.position.y = GROUND;
    this.group.add(group, ...this.shade.planes);
    this.group.visible = false;
  }

  static async load(studio: Studio, camera: PerspectiveCamera, chair: Object3D, lamps: PointLight[]) {
    return new Zuhayr(await hostPack(), studio, camera, chair, lamps);
  }

  /** Whether they sit on their chair, so that it is theirs and no longer Muezza's. */
  get seated() {
    return this.sits;
  }

  /** The way they face. */
  get facing() {
    return this.person.facing;
  }

  /** The pointer has moved. */
  follow(x: number, y: number) {
    Object.assign(this.pointer, { x, y, at: this.person.time });
  }

  /** Something has moved in the room. */
  notice(what: Vector3) {
    this.noticed.at.copy(what).divideScalar(SIZE);
    this.noticed.at.y -= GROUND / SIZE;
    this.noticed.until = this.person.time + 2.2;
  }

  /** Somebody has pressed them: they say hello again. */
  greet() {
    if (!this.sits || this.waving) return;
    void this.wave(1.5);
  }

  /** How far along a line of sight they are, if it meets them. */
  hitBy(ray: Ray) {
    let near = Infinity;
    if (!this.group.visible) return near;
    const { place, at: bone } = this.person.figure;
    const [from, to, middle] = [this.hips, this.limb, this.target];
    const meets = (r: number) => {
      middle.multiplyScalar(SIZE);
      middle.y += GROUND;
      if (ray.distanceSqToPoint(middle) < (r * SIZE) ** 2) near = Math.min(near, middle.sub(ray.origin).dot(ray.direction) - r * SIZE);
    };
    // Their head, with its hair.
    this.person.figure.spot("head", 0, 1.6, 0.01, middle);
    meets(0.16);
    for (const [first, second, r] of LIMBS) {
      from.copy(place[bone[first]]);
      to.copy(place[bone[second]]);
      // A few balls along each limb stand in for it.
      for (let i = 0; i < 3; i++) {
        middle.lerpVectors(from, to, i / 2);
        meets(r);
      }
    }
    return near;
  }

  /** Their lap, while they sit: where Muezza can lie across it, and how high it is. */
  lapAt() {
    const { place, at: bone } = this.person.figure;
    const hips = this.hips.copy(place[bone.thighL]).add(place[bone.thighR]).multiplyScalar(0.5);
    const knees = this.target.copy(place[bone.shinL]).add(place[bone.shinR]).multiplyScalar(0.5);
    hips.lerp(knees, 0.56);
    return { x: hips.x, z: hips.z, ground: hips.y + 0.082, facing: this.person.facing - Math.PI / 2 };
  }

  /** A place on the floor in front of their knees. */
  front(ahead: number) {
    const { seat } = this;
    return { x: seat.x + Math.sin(seat.facing) * ahead, z: seat.z + Math.cos(seat.facing) * ahead };
  }

  /** Muezza is on her way to their lap, or has left it. They watch her come. */
  welcome(cat: Cat | null) {
    this.stroked = cat;
    this.watching = cat ? this.person.time + 5 : 0;
    if (!cat) this.cuddle(false);
  }

  /** Lays their left hand on Muezza and strokes her, for as long as she lies on their lap. */
  cuddle(on: boolean) {
    const { person, stroked } = this;
    if (on === this.strokes || (on && !stroked)) return;
    this.strokes = on;
    if (on) {
      person.grip("L", 0.16, 0.2);
      void person.hand("L", stroking(stroked!, person, { slow: 2.8, first: 0.42, behind: true }), 0.9);
    } else this.rest("L");
  }

  /** A forearm on its armrest, with the hand over the front of the pad. The chair may turn under it. */
  private onArmrest(side: Side): Goal {
    const sign = side === "L" ? 1 : -1;
    return () => {
      const { seat, base } = this;
      const [sin, cos] = [Math.sin(seat.facing), Math.cos(seat.facing)];
      const way = (x: number, y: number, z: number) => at(x * cos + z * sin, y, z * cos - x * sin);
      return {
        at: way((sign * ARMREST.x) / SIZE, (ARMREST.y + 0.32) / SIZE, ARMREST.z / SIZE).add(base),
        along: way(-sign * 0.1, -0.26, 1).normalize(),
        back: way(0, 1, 0.2).normalize(),
        elbow: way(sign * 0.55, -0.55, -0.6),
      };
    };
  }

  /** Lays an arm on its armrest, which is where it is when it has nothing to do. */
  private rest(side: Side, time = 0.7) {
    this.person.relax(side);
    void this.person.hand(side, this.onArmrest(side), time, 0.05);
  }

  /** Their eyes, in the room. */
  private eyes(out: Vector3) {
    this.person.figure.spot("head", 0, 1.53, 0.05, out).multiplyScalar(SIZE);
    out.y += GROUND;
    return out;
  }

  /** The visitor, in the measures of the figure. */
  private visitor() {
    const to = this.target.copy(this.camera.position);
    to.y -= GROUND;
    return to.divideScalar(SIZE);
  }

  /** What they look at: what has just moved, Muezza on their lap now and then, the pointer, or the visitor. */
  private gaze() {
    const { person, camera, pointer, noticed, target, stroked } = this;
    if (person.time < noticed.until) return noticed.at;
    if (stroked && (person.time < this.watching || Math.sin(person.time * 0.37) > 0.72)) return stroked.eyesAt(target);
    if (person.time - pointer.at > 5) return this.visitor();
    const eyes = this.eyes(this.hips);
    // A place between the two of them, behind the pointer. They turn to it, but do not look down at their own knees.
    const near = eyes.distanceTo(camera.position) * 0.45;
    target.set(pointer.x, pointer.y, 0.5).unproject(camera).sub(camera.position).setLength(near).add(camera.position);
    target.y = Math.max(target.y, eyes.y - 1.5);
    target.y -= GROUND;
    return target.divideScalar(SIZE);
  }

  private wait(seconds: number) {
    return new Promise<void>((done) => this.waiting.push({ until: this.person.time + seconds, done }));
  }

  /** Turns the chair to where they like to sit, and after the pointer when it stays off to one side. The head is there first. */
  private turnChair(dt: number) {
    const { person, pointer, seat } = this;
    if (person.busy || this.waving || this.kept) return void (this.aside = 0);
    const follows = person.time - pointer.at < 4 && person.time >= this.noticed.until;
    const goal = AT_EASE + (follows ? clamp(pointer.x, -1, 1) * TURNS.reach : 0);
    const by = wrap(goal - seat.facing);
    this.aside = Math.abs(by) > TURNS.off ? this.aside + dt : 0;
    if (this.aside < TURNS.after) return;
    this.aside = 0;
    void person.swivel(goal, 0.75 + Math.abs(by) * 0.7);
  }

  /** Where the floor leaves the window on the right, far enough for all of them. */
  private outside(z: number) {
    let x = 1;
    const spot = this.target;
    for (; x < 8; x += 0.1) if (spot.set((x - 0.45) * SIZE, GROUND + 9, z * SIZE).project(this.camera).x > 1) break;
    return x;
  }

  /** Waves with the right hand, and says hello. */
  private async wave(seconds: number) {
    const { person } = this;
    this.waving = true;
    const start = person.time;
    person.face.smile.goal = 0.75;
    person.grip("R", 0.06, 0.1);
    const goal = (): HandGoal => {
      const swing = Math.sin((person.time - start) * 9) * 0.32;
      const [sin, cos] = [Math.sin(person.facing), Math.cos(person.facing)];
      const place = (right: number, up: number, front: number) => at(front * sin - right * cos, up, right * sin + front * cos);
      const chest = person.figure.place[person.figure.at.chest];
      return { at: place(0.34 + swing * 0.12, 0, 0.16).add(at(chest.x, chest.y + 0.24, chest.z)), along: place(swing, 1, 0.05).normalize(), back: place(0, 0, -1), elbow: place(0.7, -0.75, 0.1) };
    };
    await person.hand("R", goal, 0.5);
    person.say(0.9);
    await this.wait(seconds);
    this.rest("R", 0.6);
    person.face.smile.goal = 0.4;
    await this.wait(0.55);
    this.waving = false;
  }

  /** Comes in, sits down and says hello. */
  async live() {
    if (this.inside) return;
    this.inside = true;
    const { person, seat } = this;
    try {
      // The chair waits for them as it stands.
      this.holdsChair = true;
      seat.facing = this.turning.rotation.y;
      person.stand({ x: Math.max(this.outside(WAY[0].z), WAY[0].x + 0.3), z: WAY[0].z, facing: -Math.PI / 2 });
      person.look(() => this.visitor());
      this.group.visible = true;
      // They walk up to the chair and turn their back to it with two steps. The first of them is the one that would have
      // brought their feet together, and they are on their way down before the second one lands, with a hand on each armrest.
      void person.walk([...WAY, person.before(seat)]);
      await this.wait(0.4);
      while (person.stepsLeft > 0.92) await this.wait(0);
      const round = person.turnTo(seat.facing);
      await this.wait(0.3);
      this.arrive();
      this.rest("L", 1.05);
      this.rest("R", 1.05);
      await Promise.all([round, person.sit(seat, 1.2)]);
      this.feet = this.turned = seat.facing;
      this.sits = true;
      this.holdsChair = false;
      await this.wave(1.7);
      person.look(() => this.gaze());
    } finally {
      // Muezza waits for this before she comes in and before she jumps, whatever happened.
      this.holdsChair = false;
      this.arrive();
      this.settle();
    }
  }

  step(dt: number) {
    const { person, view, seat, turning, studio } = this;
    if (!this.group.visible) return;
    if (this.sits) {
      const spin = wrap(turning.rotation.y - this.turned) / Math.max(dt, 1e-3);
      this.turned = turning.rotation.y;
      if (this.spinning) {
        // Somebody spins the chair, and they go round with it.
        if (!this.spun) person.stay();
        this.spun = true;
        seat.facing = turning.rotation.y;
      } else if (this.spun && this.up < 0.03) {
        this.spun = false;
        seat.facing = this.feet = wrap(seat.facing);
        person.roll(seat.facing);
      }
      if (this.spun) {
        // Their feet come off the floor and closer to the chair, and stay there until it has nearly stopped. The legs trail behind a little.
        const lifts = this.spinning && Math.abs(spin) > FAST;
        person.tuck(lifts ? 1 : 0);
        this.up += ((lifts ? 1 : 0) - this.up) * catchUp(dt, lifts ? 0.18 : 0.3);
        seat.feet = CHAIR.feet - 0.1 * this.up;
        this.feet += wrap(seat.facing - this.feet) * catchUp(dt, 0.2);
        const off = wrap(seat.facing - this.feet);
        if (Math.abs(off) > TRAIL) this.feet = seat.facing - Math.sign(off) * TRAIL;
        person.roll(this.feet);
      } else {
        // Otherwise the chair is theirs to turn, and their feet walk it round.
        this.turnChair(dt);
        turning.rotation.y = seat.facing;
      }
    }
    person.step(dt);
    if (this.sits && !this.spun) turning.rotation.y = seat.facing;
    for (let i = this.waiting.length - 1; i >= 0; i--) if (person.time >= this.waiting[i].until) this.waiting.splice(i, 1)[0].done();
    view.update();
    let count = view.balls(this.balls, 0);
    for (; count < BALLS; count++) this.balls[count].w = 0;
    const hips = person.figure.place[person.figure.at.hips];
    this.shade.update({ x: hips.x, z: hips.z, ground: 0 }, clamp(studio.sun.intensity / DAY), false);
  }
}
