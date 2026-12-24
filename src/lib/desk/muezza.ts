import { Color, Group, Mesh, PlaneGeometry, ShaderMaterial, Vector3, Vector4, type Object3D, type PerspectiveCamera, type PointLight, type Ray } from "three";
import { Cat } from "@/lib/room/cat";
import { CatView, type CatAbout, type LightOnHer } from "@/lib/room/fur";
import { SPOTS } from "@/lib/room/glsl";
import type { Cube } from "@/lib/room/lighting";
import { catchUp, clamp, mix } from "@/lib/room/numbers";
import { Pack } from "@/lib/room/pack";
import type { Spot } from "@/lib/room/path";
import { DESK_COLOURS } from "./colours";
import { FLOOR } from "./room";
import { SUN, type createStudio } from "./studio";
import { isNarrow, type Stage } from "./view";

/** Muezza is measured in metres, and this room in tenths of a metre. */
const SIZE = 10;
/** The top of the rug, which she walks on. */
const GROUND = FLOOR + 0.04;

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
/** Zuhayr's chair, seen from the pole that it turns on: how high she sits, how far in front of it she jumps, and her places to sit and to sleep, where her face is towards the room. */
const CHAIR = {
  high: 0.541,
  from: 0.7,
  sit: { left: 0, ahead: 0.105, turn: 0 },
  sleep: { left: 0.08, ahead: 0.17, turn: Math.PI },
};

const TO_SUN = SUN.clone().normalize();
/** How strong the sun is by day (see createLights). */
const DAY = 1.7;
const SIDES = [new Vector3(1, 0, 0), new Vector3(-1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, -1, 0), new Vector3(0, 0, 1), new Vector3(0, 0, -1)];

/** The light that comes from the surroundings of the desk (see createStudio) towards each of the six sides, as a white wall there would show it. */
const surroundings = () => {
  const [above, below] = [new Color(DESK_COLOURS.above), new Color(DESK_COLOURS.below)];
  const windows = [
    { way: new Vector3(-16, 16, 10).normalize(), strength: 0.7 },
    { way: new Vector3(20, 8, 6).normalize(), strength: 0.27 },
  ];
  return SIDES.map((side) => {
    const sky = below.clone().lerp(above, side.y > 0 ? 0.93 : side.y < 0 ? 0.05 : 0.4);
    const white = windows.reduce((sum, { way, strength }) => sum + strength * Math.max(0, way.dot(side)), 0);
    return sky.add(new Color(white, white, white));
  });
};

type Studio = Pick<ReturnType<typeof createStudio>, "scene" | "sun" | "sky">;

/** Fur swallows more of the sun than what stands around her. In the dark she gets a little more light than the furniture does. */
const SUN_ON_FUR = 2.4;
const DARK_ON_FUR = 1.9;

/** What lights her: the same lights as the rest of the room. */
class HomeLight implements LightOnHer {
  readonly uniforms = {
    uFlip: { value: 1 },
    uWay: { value: TO_SUN.clone().negate() },
    uSun: { value: new Vector3() },
    uSpot: { value: Array.from({ length: SPOTS }, () => new Vector4()) },
    uSpotLight: { value: Array.from({ length: SPOTS }, () => new Vector3()) },
    uRoom: { value: Array.from({ length: 6 }, () => new Vector3()) },
  };
  private readonly around = surroundings();
  private readonly to = new Vector3();

  constructor(
    private readonly studio: Studio,
    private readonly lamps: PointLight[]
  ) {}

  cubeAt(x: number, y: number, z: number, out: Cube) {
    const { scene, sky, sun } = this.studio;
    const { uSun, uSpot, uSpotLight, uRoom } = this.uniforms;
    const more = mix(1, DARK_ON_FUR, clamp(1 - sun.intensity / DAY));
    uSun.value.setFromColor(sun.color).multiplyScalar((sun.intensity / Math.PI) * SUN_ON_FUR);
    const all = scene.environmentIntensity * more;
    const from = (sky.intensity / Math.PI) * more;
    SIDES.forEach((side, i) => {
      const { r, g, b } = this.around[i];
      const up = side.y * 0.5 + 0.5;
      const { color, groundColor } = sky;
      out[i * 3] = r * all + from * (color.r * up + groundColor.r * (1 - up));
      out[i * 3 + 1] = g * all + from * (color.g * up + groundColor.g * (1 - up));
      out[i * 3 + 2] = b * all + from * (color.b * up + groundColor.b * (1 - up));
      uRoom.value[i].fromArray(out, i * 3);
    });
    this.lamps.forEach((lamp, k) => {
      const to = lamp.getWorldPosition(this.to);
      uSpot.value[k].set(to.x, to.y, to.z, 1);
      to.x -= x;
      to.y -= y;
      to.z -= z;
      const far = to.length();
      // As three.js lets the light of a lamp fall off.
      const end = lamp.distance ? clamp(1 - (far / lamp.distance) ** 4) ** 2 : 1;
      const strength = (lamp.intensity * end) / far ** lamp.decay / Math.PI;
      uSpotLight.value[k].setFromColor(lamp.color).multiplyScalar(strength * far * far);
      SIDES.forEach((side, i) => {
        const falls = (strength * Math.max(0, side.dot(to))) / far;
        out[i * 3] += lamp.color.r * falls;
        out[i * 3 + 1] += lamp.color.g * falls;
        out[i * 3 + 2] += lamp.color.b * falls;
      });
    });
    return out;
  }
}

/** How many balls stand in for her when she throws a shadow. */
const BALLS = 14;

/** Her shadow, on the floor and on the chair: soft, like the ones that were drawn ahead of time for everything that stands still. */
const createShade = (balls: Vector4[], lamp: PointLight) => {
  const shared = {
    uBall: { value: balls },
    uToSun: { value: TO_SUN },
    uLamp: { value: new Vector3() },
    /** How strong the shadow of the sun is, that of the lamp, and the shade right under her. */
    uStrong: { value: new Vector3() },
    uTint: { value: new Color(DESK_COLOURS.shadow) },
  };
  /** A piece of ground that takes her shadow, which ends `reach` away from its middle. */
  const ground = (reach: number) => {
    const plane = new Mesh(
      new PlaneGeometry(2 * reach, 2 * reach).rotateX(-Math.PI / 2),
      new ShaderMaterial({
        uniforms: { ...shared, uReach: { value: reach } },
        transparent: true,
        depthWrite: false,
        vertexShader: /* glsl */ `
          varying vec3 vPlace;
          varying vec2 vOut;
          void main() {
            vOut = position.xz;
            vPlace = (modelMatrix * vec4(position, 1.0)).xyz;
            gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec3 vPlace;
          varying vec2 vOut;
          uniform vec4 uBall[${BALLS}];
          uniform vec3 uToSun;
          uniform vec3 uLamp;
          uniform vec3 uStrong;
          uniform vec3 uTint;
          uniform float uReach;
          /** How much light passes a ball. Further from the ground its shadow is softer. */
          float passes(vec4 ball, vec3 way, float size) {
            vec3 to = ball.xyz - vPlace;
            float far = max(dot(to, way), 0.0);
            float off = length(to - way * far);
            float soft = ball.w * 0.4 + far * size;
            return smoothstep(ball.w - soft, ball.w + soft, off);
          }
          void main() {
            vec3 toLamp = normalize(uLamp - vPlace);
            vec3 open_ = vec3(1.0);
            for (int i = 0; i < ${BALLS}; i++) {
              if (uBall[i].w <= 0.0) continue;
              vec3 to = uBall[i].xyz - vPlace;
              float d2 = dot(to, to);
              open_.x = min(open_.x, passes(uBall[i], uToSun, 0.16));
              open_.y = min(open_.y, passes(uBall[i], toLamp, 0.1));
              open_.z *= 1.0 - max(to.y, 0.0) / sqrt(d2) * pow(min(uBall[i].w * uBall[i].w / d2, 1.0), 1.25);
            }
            vec3 light = 1.0 - uStrong * (1.0 - open_);
            float inside = 1.0 - smoothstep(uReach * 0.72, uReach, length(vOut));
            gl_FragColor = vec4(uTint, (1.0 - light.x * light.y * light.z) * inside);
            #include <colorspace_fragment>
          }
        `,
      })
    );
    plane.raycast = () => {};
    return plane;
  };
  const [floor, seat] = [ground(11), ground(2.3)];
  floor.position.y = GROUND + 0.02;
  return {
    planes: [floor, seat],
    update: ({ x, z, ground: high }: Cat, sun: number) => {
      floor.position.setX(x * SIZE).setZ(z * SIZE);
      seat.visible = high > 0.4;
      seat.position.set(x * SIZE, GROUND + high * SIZE + 0.03, z * SIZE);
      lamp.getWorldPosition(shared.uLamp.value);
      shared.uStrong.value.set(0.62 * sun, clamp(lamp.intensity / 62) * (1 - sun) * 0.6, 0.75);
    },
  };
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
    this.view = new CatView(pack, this.cat, new HomeLight(studio, lamps), { taps: 1, layers: light ? 6 : 9, locks: light ? 10_000 : 20_000, near: light ? 200 : 300, smooth: false, open: true });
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
      await this.jumpOnChair([]);
      for (;;) await this.restOnChair();
    }
    await cat.go([...DOOR, RUG[0]], RUG[0].facing, "trot");
    for (let round = 1; ; round++) {
      await cat.be("sit");
      await this.wait(12);
      await cat.be("hers");
      await this.wait(26);
      await this.stretch();
      await this.jumpOnChair([AROUND]);
      await this.restOnChair();
      await cat.be("sit");
      await this.wait(5);
      await this.jumpDown();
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
    this.shade.update(cat, clamp(studio.sun.intensity / DAY));
  }
}
