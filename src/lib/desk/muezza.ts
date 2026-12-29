import { Group, Vector3, Vector4, type Object3D, type PerspectiveCamera, type PointLight, type Ray } from "three";
import { Cat } from "@/lib/room/cat";
import { CatView, type CatAbout } from "@/lib/room/fur";
import { catchUp, clamp } from "@/lib/room/numbers";
import { Pack } from "@/lib/room/pack";
import type { Spot } from "@/lib/room/path";
import { BALLS, createShade, DAY, GROUND, HomeLight, SIZE, type Studio } from "./living";
import { isNarrow, type Stage } from "./view";
import type { Zuhayr } from "./zuhayr";

/** Fur swallows more of the sun than what stands around her. In the dark she gets a little more light than the furniture does. */
const FUR = { sun: 2.4, dark: 1.9 };

/** Where she stays on the rug, in metres, and which way she faces there. */
const RUG = [
  { x: -0.12, z: 0.75, facing: -0.3 },
  { x: -0.48, z: 0.74, facing: -0.05 },
];
/** She comes from the right, between the desk and the chair. */
const DOOR: Spot[] = [
  { x: 0.95, z: 0.53 },
  { x: 0.35, z: 0.56 },
];
/** The way from the rug to the front of the chair, around its feet. */
const AROUND: Spot = { x: 0.08, z: 1.14 };
/** Zuhayr's lap: how far in front of the pole of the chair she jumps up from, and comes down again. */
const LAP = { from: 0.86 };

/** Zuhayr's chair, seen from the pole that it turns on: how high she sits, how far in front of it she jumps, and her places to sit and to sleep, where her face is towards the room. */
const CHAIR = {
  high: 0.541,
  from: 0.7,
  sit: { left: 0, ahead: 0.105, turn: 0 },
  sleep: { left: 0.08, ahead: 0.17, turn: Math.PI },
};


/** Zuhayr's cat in the room on the home page. She comes in once the room is there, and watches what the visitor does. */
export class Muezza {
  readonly group = new Group();
  readonly cat: Cat;
  private readonly view: CatView;
  private readonly shade: ReturnType<typeof createShade>;
  private readonly seat: Object3D;
  private readonly balls = Array.from({ length: BALLS }, () => new Vector4());
  /** Where the pointer is on the page, from -1 to 1, and when it last moved. */
  private readonly pointer = { x: 0, y: 0, at: -100 };
  /** Something in the room that she looks at for a while. */
  private readonly noticed = { at: new Vector3(), until: 0 };
  private readonly target = new Vector3();
  private readonly waiting: { until: number; done: () => void }[] = [];
  private strokedUntil = 0;
  private stage: Stage = { width: 1, height: 1 };
  private inside = false;
  /** Whether she is on the chair, and turns with it. */
  private seated = false;
  /** Where on the chair she is. */
  private readonly own = { ...CHAIR.sit };
  private place: { left: number; ahead: number } = CHAIR.sit;
  /** Whether the chair has to stand still, because she jumps. */
  holdsChair = false;
  /** Zuhayr, if they have come. Once they sit on the chair, their lap is her place and not the chair. */
  host: Zuhayr | null = null;
  /** Whether she is on Zuhayr's lap, and goes where it goes. */
  private onLap = false;
  /** How fast the chair turns, in radians a second. */
  private spin = 0;
  private turned = 0;

  private constructor(
    pack: Pack<CatAbout>,
    private readonly studio: Studio,
    private readonly camera: PerspectiveCamera,
    private readonly chair: Object3D,
    lamps: PointLight[],
    light: boolean
  ) {
    const { bones, gape } = pack.about;
    this.cat = new Cat(bones, gape);
    this.view = new CatView(pack, this.cat, new HomeLight(studio, lamps, FUR), { taps: 1, layers: light ? 6 : 9, locks: light ? 10_000 : 20_000, near: light ? 200 : 300, smooth: false, open: true });
    this.shade = createShade(this.balls, lamps[0]);
    this.seat = chair.getObjectByName("seat")!;
    this.turned = this.seat.rotation.y;
    const { group } = this.view;
    group.scale.setScalar(SIZE);
    group.position.y = GROUND;
    this.group.add(group, ...this.shade.planes);
    this.group.visible = false;
    this.cat.look(() => this.gaze());
  }

  static async load(studio: Studio, camera: PerspectiveCamera, chair: Object3D, lamps: PointLight[], stage: Stage) {
    const muezza = new Muezza(await Pack.load<CatAbout>("/room/muezza.bin"), studio, camera, chair, lamps, isNarrow(stage));
    muezza.resize(stage);
    return muezza;
  }

  resize(stage: Stage) {
    this.stage = stage;
  }

  /** The pointer has moved. */
  follow(x: number, y: number) {
    Object.assign(this.pointer, { x, y, at: this.cat.time });
  }

  /** Something has moved in the room. */
  notice(what: Vector3) {
    this.noticed.at.copy(what).divideScalar(SIZE);
    this.noticed.at.y -= GROUND / SIZE;
    this.noticed.until = this.cat.time + 2.6;
  }

  /** Somebody strokes her. That also wakes her. */
  stroke() {
    const { cat } = this;
    if (cat.pose === "sleep" && !cat.busy) for (const one of this.waiting) one.until = Math.min(one.until, cat.time + 0.6);
    cat.pleased.goal = 1;
    cat.purring = true;
    this.strokedUntil = cat.time + 2.8;
  }

  /** How far along a line of sight she is, if it meets her. */
  hitBy(ray: Ray) {
    let near = Infinity;
    if (!this.group.visible) return near;
    for (const { x, y, z, w } of this.balls) {
      if (w <= 0) continue;
      const far = this.target.set(x, y, z).sub(ray.origin).dot(ray.direction);
      if (ray.distanceSqToPoint(this.target.set(x, y, z)) < (w * 1.25) ** 2) near = Math.min(near, far - w);
    }
    return near;
  }

  /** What she looks at: what has just moved, the pointer, the visitor, or whatever a cat looks at. */
  private gaze() {
    const { cat, camera, pointer, noticed, target } = this;
    if (cat.time < noticed.until) return noticed.at;
    const quiet = cat.time - pointer.at;
    if (quiet > 7 && Math.sin(cat.time * 0.42) < 0.2) return null;
    const eyes = cat.eyesAt(target).multiplyScalar(SIZE);
    eyes.y += GROUND;
    // The visitor, or a place between the two of them, behind the pointer.
    if (quiet > 7) target.copy(camera.position);
    else {
      const near = Math.max(eyes.distanceTo(camera.position) - 9, 4);
      const high = eyes.y;
      target.set(pointer.x, pointer.y, 0.5).unproject(camera).sub(camera.position).setLength(near).add(camera.position);
      // Seen from above, she would look angry if she lowered her head much.
      target.y = Math.max(target.y, high - 1);
    }
    target.y -= GROUND;
    return target.divideScalar(SIZE);
  }

  private wait(seconds: number) {
    return new Promise<void>((done) => this.waiting.push({ until: this.cat.time + seconds, done }));
  }

  /** Where the floor leaves the window on the right, far enough for all of her. */
  private outside(z: number) {
    let x = 1;
    const spot = this.target;
    for (; x < 6; x += 0.1) if (spot.set((x - 0.45) * SIZE, GROUND + 1.5, z * SIZE).project(this.camera).x > 1) break;
    return x;
  }

  /** A place in front of the pole of the chair, as the chair is turned now. */
  private before(ahead: number, left = 0) {
    const { position } = this.chair;
    const turn = this.seat.rotation.y;
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
    return { x: position.x / SIZE + sin * ahead + cos * left, z: position.z / SIZE + cos * ahead - sin * left };
  }

  /** Waits until the chair stands still, and keeps it that way until `then` is over. */
  private async holding(then: () => Promise<void>) {
    while (Math.abs(this.spin) > 0.2) await this.wait(0.3);
    this.holdsChair = true;
    await then();
    this.holdsChair = false;
  }

  /** Onto Zuhayr's lap, from in front of their knees. */
  private async jumpOnLap(host: Zuhayr, by: Spot[]) {
    const { cat } = this;
    await cat.go([...by, host.front(LAP.from)], host.facing + Math.PI);
    await this.holding(async () => {
      await cat.go([host.front(LAP.from)], host.facing + Math.PI);
      const { x, z, ground } = host.lapAt();
      host.welcome(cat);
      await cat.jump({ x, z, ground }, () => (this.onLap = true));
      // She lies across it.
      await cat.turnTo(host.lapAt().facing);
    });
  }

  /** Lies on Zuhayr's lap for a while, where a hand strokes her, sleeps there, and gets up again. */
  private async restOnLap(host: Zuhayr) {
    const { cat } = this;
    await cat.be("loaf");
    host.cuddle(true);
    await this.wait(24);
    await cat.be("sleep");
    await this.wait(30);
    host.cuddle(false);
    await cat.be("stand");
  }

  private async jumpOffLap(host: Zuhayr) {
    const { cat } = this;
    await cat.be("stand");
    await this.holding(async () => {
      const to = host.front(LAP.from + 0.04);
      await cat.turnTo(Math.atan2(to.x - cat.x, to.z - cat.z));
      this.onLap = false;
      await cat.jump({ ...to, ground: 0 });
      host.welcome(null);
    });
  }

  /** Up to where she rests: the chair, or Zuhayr's lap once they sit on it. */
  private async up(by: Spot[]) {
    const { host } = this;
    // They sit down first.
    await host?.settled;
    if (host?.seated) await this.jumpOnLap(host, by);
    else await this.jumpOnChair(by);
  }

  private async rest() {
    if (this.onLap) await this.restOnLap(this.host!);
    else await this.restOnChair();
  }

  private async down() {
    if (this.onLap) return this.jumpOffLap(this.host!);
    await this.cat.be("sit");
    await this.wait(5);
    await this.jumpDown();
  }

  private async jumpOnChair(by: Spot[]) {
    const { cat, seat } = this;
    await cat.go([...by, this.before(CHAIR.from)], seat.rotation.y + Math.PI);
    await this.holding(async () => {
      await cat.go([this.before(CHAIR.from)], seat.rotation.y + Math.PI);
      await cat.jump({ ...this.before(CHAIR.sit.ahead), ground: CHAIR.high });
      await cat.turnTo(seat.rotation.y);
      Object.assign(this.own, CHAIR.sit);
      this.place = CHAIR.sit;
      this.seated = true;
    });
  }

  private async turnOnChair(place: typeof CHAIR.sit) {
    const { cat, own, seat } = this;
    await cat.be("stand");
    await this.holding(async () => {
      await cat.turnTo(seat.rotation.y + place.turn);
      own.turn = place.turn;
    });
    this.place = place;
  }

  /** Sits on the chair for a while, sleeps on it, and gets up again. */
  private async restOnChair() {
    const { cat } = this;
    await cat.be("sit");
    await this.wait(16);
    await this.turnOnChair(CHAIR.sleep);
    await cat.be("sleep");
    await this.wait(34);
    await this.turnOnChair(CHAIR.sit);
  }

  private async jumpDown() {
    const { cat } = this;
    await cat.be("stand");
    await this.holding(async () => {
      this.seated = false;
      await cat.jump({ ...this.before(CHAIR.from + 0.04), ground: 0 });
    });
  }

  private async stretch() {
    const { cat } = this;
    await cat.be("stand");
    await cat.be("bow", 1.15);
    await cat.be("long", 1.15);
    await cat.be("stand");
  }

  /** Comes in, and stays. */
  async live() {
    if (this.inside) return;
    this.inside = true;
    const { cat } = this;
    // On a phone, the buttons of the page lie over the rug, so there she keeps to the chair.
    const small = isNarrow(this.stage);
    const z = small ? this.before(CHAIR.from).z : DOOR[0].z;
    cat.put({ x: this.outside(z), z, facing: -Math.PI / 2 });
    this.group.visible = true;
    if (small) {
      await this.up([]);
      for (;;) {
        await this.rest();
        // On the lap she gets up to turn around, and lies down again.
        if (this.onLap) await this.wait(2.5);
      }
    }
    await cat.go([...DOOR, RUG[0]], RUG[0].facing, "trot");
    for (let round = 1; ; round++) {
      await cat.be("sit");
      await this.wait(12);
      await cat.be("hers");
      await this.wait(26);
      await this.stretch();
      await this.up([AROUND]);
      await this.rest();
      await this.down();
      const next = RUG[round % RUG.length];
      await cat.go([AROUND, next], next.facing);
    }
  }

  step(dt: number) {
    const { cat, view, camera, stage, studio, seat } = this;
    if (!this.group.visible) return;
    this.spin = (seat.rotation.y - this.turned) / Math.max(dt, 1e-3);
    this.turned = seat.rotation.y;
    if (this.seated && !cat.walking) {
      const { own, place } = this;
      const by = catchUp(dt, 0.4);
      own.left += (place.left - own.left) * by;
      own.ahead += (place.ahead - own.ahead) * by;
      cat.carry({ ...this.before(own.ahead, own.left), ground: CHAIR.high, facing: seat.rotation.y + own.turn });
    }
    if (this.onLap && this.host) {
      const lap = this.host.lapAt();
      // Before she lies down there and before she jumps off, she turns by herself.
      cat.carry(cat.pose === "stand" ? { ...lap, facing: cat.facing } : lap);
    }
    cat.dark = 0.9;
    if (cat.pleased.goal && cat.time > this.strokedUntil) {
      cat.pleased.goal = 0;
      cat.purring = false;
      cat.slowBlink();
    }
    cat.step(dt);
    for (let i = this.waiting.length - 1; i >= 0; i--) if (cat.time >= this.waiting[i].until) this.waiting.splice(i, 1)[0].done();
    view.update();
    view.seenFrom(camera, stage.height * Math.min(devicePixelRatio, 2));
    let count = view.balls(this.balls, 0);
    const { place, at } = cat.bones;
    for (const [name, r] of [["tail1", 0.03], ["tail3", 0.045], ["tail5", 0.045]] as const) {
      if (!(name in at)) continue;
      const p = this.target.copy(place[at[name]]).multiplyScalar(SIZE);
      this.balls[count++]?.set(p.x, p.y + GROUND, p.z, r * SIZE);
    }
    for (; count < BALLS; count++) this.balls[count].w = 0;
    this.shade.update(cat, clamp(studio.sun.intensity / DAY), this.onLap ? false : undefined);
  }
}
