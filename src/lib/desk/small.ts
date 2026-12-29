import { DirectionalLight, Group, HemisphereLight, NoToneMapping, PerspectiveCamera, PointLight, Scene, Vector3, Vector4, WebGLRenderer, type Mesh } from "three";
import { clamp } from "@/lib/room/numbers";
import { PersonView } from "@/lib/room/people";
import { Person, type HandGoal } from "@/lib/room/person";
import { DESK_COLOURS } from "./colours";
import { hostPack } from "./host";
import { BALLS, createShade, DAY, GROUND, HomeLight, SIZE } from "./living";

// Zuhayr once more, small, for the corner of the page below the room. They walk in from the edge of the window,
// say a line about what is on the page, and walk out again when they are sent away.

/** Where they stand, which is in the margin of the page, and where they are out of sight, in metres from the middle of the picture. */
const HERE = { x: -0.56, z: 0 };
const OUT = -1.5;
/** They stand turned a little towards the page, which is on their left. */
const TOWARDS_PAGE = 0.5;
/** The view: from a little above and from the side that the page is on, as far away as the camera of the room is. */
const VIEW = { lens: 22, far: 56, yaw: 0.2, pitch: 0.2, at: 8.7 };

const at = (x: number, y: number, z: number) => new Vector3(x, y, z);

export interface SmallZuhayr {
  /** Walks in and says hello. Over once they stand there, or as soon as they are told something else. */
  come: () => Promise<void>;
  /** Walks out. Over once they are out of sight, which is true, or as soon as they are told something else. */
  leave: () => Promise<boolean>;
  /** Shows what is on the page with a hand, and says a line about it. */
  tell: () => void;
  /** Says hello again. */
  wave: () => void;
  /** Throws both hands up, for good news. */
  cheer: () => void;
  /** Where the pointer is, in the window. */
  follow: (x: number, y: number) => void;
  resize: () => void;
  dispose: () => void;
}

export const createSmallZuhayr = async (canvas: HTMLCanvasElement): Promise<SmallZuhayr> => {
  const pack = await hostPack();
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0, 0);
  renderer.toneMapping = NoToneMapping;

  // The light of the room on the home page, without the room.
  const scene = new Scene();
  scene.environmentIntensity = 0.5;
  const sky = new HemisphereLight("#ffffff", DESK_COLOURS.below, 0.3);
  const sun = new DirectionalLight("#fffdf8", DAY);
  const person = new Person(pack.about.bones, 5);
  const view = new PersonView(pack, person, new HomeLight({ scene, sky, sun }, [], { sun: 1, dark: 1 }), null, 1);
  const balls = Array.from({ length: BALLS }, () => new Vector4());
  const shade = createShade(balls, new PointLight("#ffffff", 0));
  const group = new Group();
  view.group.scale.setScalar(SIZE);
  view.group.position.y = GROUND;
  group.add(view.group, ...shade.planes);
  scene.add(group);

  const camera = new PerspectiveCamera(VIEW.lens, 1, 1, 200);
  const target = at(0, GROUND + VIEW.at, 0);
  camera.position
    .set(Math.sin(VIEW.yaw) * Math.cos(VIEW.pitch), Math.sin(VIEW.pitch), Math.cos(VIEW.yaw) * Math.cos(VIEW.pitch))
    .multiplyScalar(VIEW.far)
    .add(target);
  camera.lookAt(target);

  let frame = 0;
  let last = 0;
  let gone = false;
  /** Whether they are on the page, and so whether anything has to be drawn. */
  let inside = false;
  /** What they were told last. Whatever was told before gives up when this changes. */
  let turn = 0;
  let waving = false;
  const pointer = { x: 0, y: 0, at: -100 };
  /** Until when they look at the page, after telling about it. */
  let showing = 0;
  const waiting: { until: number; done: () => void }[] = [];
  const wait = (seconds: number) => new Promise<void>((done) => waiting.push({ until: person.time + seconds, done }));
  const spot = new Vector3();
  const eyes = new Vector3();

  /** The visitor, in the measures of the figure. */
  const visitor = () => spot.copy(camera.position).setY(camera.position.y - GROUND).divideScalar(SIZE);

  /** What they look at: the page while they tell about it, the pointer while it moves, and the visitor otherwise. */
  const gaze = () => {
    if (person.time < showing) return spot.set(1.6, 1.75, 1.2);
    if (person.time - pointer.at > 4) return visitor();
    person.figure.spot("head", 0, 1.53, 0.05, eyes);
    // A place in front of them, as far to the side and as far up as the pointer is from their head on the page.
    const rect = canvas.getBoundingClientRect();
    const head = eyes.clone().multiplyScalar(SIZE).setY(eyes.y * SIZE + GROUND).project(camera);
    const [x, y] = [rect.left + ((head.x + 1) / 2) * rect.width, rect.top + ((1 - head.y) / 2) * rect.height];
    const reach = Math.max(innerWidth, innerHeight) * 0.5;
    return spot.set(eyes.x + clamp((pointer.x - x) / reach, -1, 1) * 1.6, eyes.y + clamp((y - pointer.y) / reach, -0.4, 1) * 1.1, eyes.z + 1.1);
  };

  /** A place counted from where they stand: to their right, up from the floor, and in front of them. */
  const beside = (right: number, up: number, front: number) => {
    const [sin, cos] = [Math.sin(person.facing), Math.cos(person.facing)];
    return at(front * sin - right * cos, up, right * sin + front * cos);
  };

  /** Waves with the right hand, and says hello. */
  const hello = async (seconds: number, me: number) => {
    if (waving) return;
    waving = true;
    const start = person.time;
    person.face.smile.goal = 0.75;
    person.grip("R", 0.06, 0.1);
    const goal = (): HandGoal => {
      const swing = Math.sin((person.time - start) * 9) * 0.32;
      const chest = person.figure.place[person.figure.at.chest];
      return { at: beside(0.34 + swing * 0.12, 0, 0.16).add(at(chest.x, chest.y + 0.24, chest.z)), along: beside(swing, 1, 0.05).normalize(), back: beside(0, 0, -1), elbow: beside(0.7, -0.75, 0.1) };
    };
    void person.hand("R", goal, 0.45);
    person.say(0.9);
    await wait(seconds);
    waving = false;
    if (me !== turn) return;
    person.release("R", 0.5);
    person.relax("R");
    person.face.smile.goal = 0.4;
  };

  /** Holds the left hand out towards the page, palm up. */
  const show = async (me: number) => {
    person.grip("L", 0.1, 0.05);
    const goal = (): HandGoal => {
      const chest = person.figure.place[person.figure.at.chest];
      return { at: beside(-0.36, -0.06, 0.26).add(chest), along: beside(-0.75, 0.2, 0.55).normalize(), back: at(0, -1, 0), elbow: beside(-0.45, -0.85, -0.2) };
    };
    showing = person.time + 1.3;
    void person.hand("L", goal, 0.5);
    person.say(1.5);
    await wait(1.9);
    if (me !== turn) return;
    person.release("L", 0.6);
    person.relax("L");
  };

  /** Both hands go up, open, and bob there for a moment. */
  const hooray = async (me: number) => {
    const start = person.time;
    person.face.smile.goal = 1;
    const goal = (side: "L" | "R") => (): HandGoal => {
      const out = side === "R" ? 1 : -1;
      const bob = Math.abs(Math.sin((person.time - start) * 7)) * 0.07;
      const chest = person.figure.place[person.figure.at.chest];
      return { at: beside(out * 0.3, 0, 0.12).add(at(chest.x, chest.y + 0.36 + bob, chest.z)), along: beside(out * 0.15, 1, 0).normalize(), back: beside(0, 0, -1), elbow: beside(out * 0.8, -0.5, 0.1) };
    };
    for (const side of ["L", "R"] as const) {
      person.grip(side, 0.06, 0.1);
      void person.hand(side, goal(side), 0.35);
    }
    person.say(0.8);
    await wait(1.7);
    if (me !== turn) return;
    rest();
    person.face.smile.goal = 0.4;
  };

  const rest = () => {
    for (const side of ["L", "R"] as const) {
      person.release(side, 0.3);
      person.relax(side);
    }
    waving = false;
    showing = 0;
  };

  const draw = () => {
    view.update();
    let count = view.balls(balls, 0);
    for (; count < BALLS; count++) balls[count].w = 0;
    const hips = person.figure.place[person.figure.at.hips];
    shade.update({ x: hips.x, z: hips.z, ground: 0 }, 1, false);
    renderer.render(scene, camera);
  };

  const tick = (time: number) => {
    const dt = last ? Math.min(time - last, 60) / 1000 : 0.016;
    last = time;
    person.step(dt);
    for (let i = waiting.length - 1; i >= 0; i--) if (person.time >= waiting[i].until) waiting.splice(i, 1)[0].done();
    draw();
    frame = inside && !gone ? requestAnimationFrame(tick) : 0;
  };

  const start = () => {
    inside = true;
    if (frame) return;
    last = 0;
    frame = requestAnimationFrame(tick);
  };

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (inside) draw();
  };

  person.stand({ x: OUT, z: HERE.z, facing: Math.PI / 2 });
  resize();
  await renderer.compileAsync(scene, camera);

  return {
    come: async () => {
      const me = ++turn;
      rest();
      if (!inside) person.stand({ x: OUT, z: HERE.z, facing: Math.PI / 2 });
      start();
      person.look(visitor);
      await person.walk([HERE]);
      if (me !== turn) return;
      await person.turnTo(TOWARDS_PAGE);
      if (me !== turn) return;
      person.look(gaze);
      void hello(1.5, me);
    },
    leave: async () => {
      const me = ++turn;
      if (!inside) return true;
      rest();
      person.look(null);
      await person.walk([{ x: OUT, z: HERE.z }], undefined, 1.15);
      if (me !== turn) return false;
      inside = false;
      return true;
    },
    tell: () => {
      if (!inside || person.busy) return;
      void show(++turn);
    },
    wave: () => {
      if (!inside || person.busy) return;
      void hello(1.3, ++turn);
    },
    cheer: () => {
      if (!inside || person.busy) return;
      rest();
      void hooray(++turn);
    },
    follow: (x, y) => Object.assign(pointer, { x, y, at: person.time }),
    resize,
    dispose: () => {
      gone = true;
      inside = false;
      cancelAnimationFrame(frame);
      group.traverse((part) => {
        const mesh = part as Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        for (const material of [mesh.material].flat()) material.dispose();
      });
      renderer.dispose();
    },
  };
};
