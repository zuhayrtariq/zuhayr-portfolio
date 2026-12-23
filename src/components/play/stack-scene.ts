import { createClosedLaptop, createPaints } from "@/lib/desk/parts";
import { LAPTOP, LAPTOP_HEIGHT } from "@/lib/desk/sizes";
import { createStudio } from "@/lib/desk/studio";
import {
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Vector3,
} from "three";

const { width: W, depth: D } = LAPTOP;
const TABLE = 3.4;
const GRAVITY = 42;
/** How far above the pile the next laptop slides, and how far to each side it goes. */
const HOVER = 0.95;
const SWING = 3.5;

interface Piece {
  group: Group;
  x: number;
  z: number;
}

interface Falling {
  group: Group;
  velocity: Vector3;
  spin: Vector3;
}

export interface Landing {
  height: number;
  /** From 0, straight, to 1, about to go. */
  lean: number;
}

export interface StackScene {
  start: () => void;
  drop: () => void;
  resize: () => void;
  setActive: (active: boolean) => void;
  dispose: () => void;
}

/**
 * How close a pile is to falling, and where it would go. At every laptop, the weight of everything
 * above has to be over it. The number is how far out that weight is, where 1 is the edge.
 */
const balance = (pile: Piece[]) => {
  let worst = { lean: 0, level: 0, x: 0, z: 0 };
  let sumX = 0;
  let sumZ = 0;
  for (let level = pile.length - 2; level >= 0; level--) {
    sumX += pile[level + 1].x;
    sumZ += pile[level + 1].z;
    const above = pile.length - 1 - level;
    const x = (sumX / above - pile[level].x) / (W / 2);
    const z = (sumZ / above - pile[level].z) / (D / 2);
    const lean = Math.max(Math.abs(x), Math.abs(z));
    if (lean > worst.lean) worst = { lean, level, x: Math.abs(x) > Math.abs(z) ? Math.sign(x) : 0, z: Math.abs(x) > Math.abs(z) ? 0 : Math.sign(z) };
  }
  return worst;
};

/** The stacking game. It reports each laptop that lands, and the moment the pile falls. */
export const createStackScene = (
  canvas: HTMLCanvasElement,
  { onLand, onFall, pose }: { onLand: (landing: Landing) => void; onFall: (height: number) => void; pose?: [number, number][] }
): StackScene => {
  const { renderer, scene, sun, dispose } = createStudio(canvas, { reach: 7 });
  const paints = createPaints();
  const colours = ["#d5e3fb", "#ffffff", "#1f3fe0", "#8fb4f2", "#2a3670"].map(
    (color) => new MeshStandardMaterial({ color, roughness: 0.36, metalness: 0.12 })
  );
  const camera = new PerspectiveCamera(26, 1, 1, 80);

  const table = new Group();
  const top = new Mesh(new CylinderGeometry(TABLE, TABLE, 0.3, 96), paints.top);
  top.position.y = -0.15;
  top.receiveShadow = true;
  const foot = new Mesh(new CylinderGeometry(0.26, 0.2, 14, 32), paints.blue);
  foot.position.y = -7.3;
  table.add(top, foot);
  scene.add(table);

  // Every laptop shares the shapes of these five.
  const models = colours.map((colour) => createClosedLaptop(paints, colour));

  let pile: Piece[] = [];
  let falling: Falling[] = [];
  let moving: { piece: Piece; axis: "x" | "z"; clock: number; speed: number; dropping: number } | undefined;
  let state: "ready" | "playing" | "fallen" = "ready";
  let sway = 0;
  let clock = 0;
  let eye = 0;
  let frame = 0;
  let last = 0;
  let active = true;

  const add = (x: number, z: number): Piece => {
    const group = models[pile.length % models.length].clone();
    group.position.set(x, 0, z);
    scene.add(group);
    return { group, x, z };
  };

  const next = () => {
    const height = pile.length;
    const axis = height % 2 ? "x" : "z";
    const base = pile.at(-1)!;
    const piece = add(base.x, base.z);
    // Each one is a little quicker than the last, up to a point.
    moving = { piece, axis, clock: -Math.PI / 2, speed: Math.min(1.9 + height * 0.085, 4.2), dropping: -1 };
  };

  const fall = (level: number, x: number, z: number) => {
    state = "fallen";
    const height = pile.length;
    const base = (level + 1) * LAPTOP_HEIGHT;
    pile.slice(level + 1).forEach(({ group }, index) => {
      const up = group.position.y - base + 0.3;
      falling.push({
        group,
        velocity: new Vector3(x * (1.6 + up * 1.7), 0.6 + index * 0.05, z * (1.6 + up * 1.7)),
        spin: new Vector3(z * (1.1 + index * 0.16), (index % 2 ? 1 : -1) * 0.35, -x * (1.1 + index * 0.16)),
      });
    });
    pile = pile.slice(0, level + 1);
    onFall(height);
  };

  const land = () => {
    const { piece } = moving!;
    moving = undefined;
    pile.push(piece);
    piece.group.position.y = (pile.length - 1) * LAPTOP_HEIGHT;
    const { lean, level, x, z } = balance(pile);
    if (lean > 1) return fall(level, x, z);
    sway = lean;
    onLand({ height: pile.length, lean });
    next();
  };

  const place = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    // Wide windows leave the left side to the words; narrow ones put the pile in the middle.
    const wide = width >= 900;
    const back = pose ? 17 : wide ? 21 : 25;
    const topOf = pose ? pose.length * LAPTOP_HEIGHT * 0.42 : Math.max(0, pile.length * LAPTOP_HEIGHT - 1.1);
    eye += (topOf - eye) * (pose ? 1 : 0.06);
    camera.position.set(back * 0.56, eye + back * 0.42, back * 0.76);
    camera.lookAt(0, eye + (pose ? 0 : 0.5), 0);
    camera.aspect = width / height;
    camera.fov = wide ? 26 : 26 * Math.min(1.35, Math.max(1, (height / width) * 0.62));
    camera.setViewOffset(width, height, wide && !pose ? -width * 0.17 : 0, wide ? 0 : -height * 0.04, width, height);
    camera.updateProjectionMatrix();
    sun.target.position.y = eye;
    sun.position.y = eye + 16;
  };

  const step = (seconds: number) => {
    clock += seconds;
    if (moving) {
      const { piece, axis, dropping } = moving;
      const rest = pile.length * LAPTOP_HEIGHT;
      if (dropping < 0) {
        moving.clock += seconds * moving.speed;
        const offset = Math.sin(moving.clock) * SWING;
        const base = pile.at(-1)!;
        piece[axis] = base[axis] + offset;
        piece.group.position.set(piece.x, rest + HOVER, piece.z);
      } else {
        moving.dropping += seconds;
        const y = rest + HOVER - (GRAVITY * moving.dropping ** 2) / 2;
        piece.group.position.y = Math.max(rest, y);
        if (y <= rest) land();
      }
    }

    // A pile near its limit rocks towards the side it would fall to.
    const rock = state === "playing" && sway > 0.55 ? (sway - 0.55) * 0.035 * Math.sin(clock * 5.2) : 0;
    pile.forEach(({ group, x, z }, index) => {
      if (state === "fallen") return;
      const up = index * LAPTOP_HEIGHT;
      group.position.x = x + rock * up;
      group.position.z = z + rock * up * 0.5;
    });

    for (const { group, velocity, spin } of falling) {
      velocity.y -= GRAVITY * 0.55 * seconds;
      group.position.addScaledVector(velocity, seconds);
      group.rotation.x += spin.x * seconds;
      group.rotation.y += spin.y * seconds;
      group.rotation.z += spin.z * seconds;
      const onTable = Math.hypot(group.position.x, group.position.z) < TABLE && group.position.y > -0.4;
      if (onTable && group.position.y < 0.15 && velocity.y < 0) {
        velocity.y *= -0.28;
        velocity.x *= 0.8;
        velocity.z *= 0.8;
        spin.multiplyScalar(0.6);
      }
    }
    falling = falling.filter(({ group }) => {
      if (group.position.y > -16) return true;
      scene.remove(group);
      return false;
    });
  };

  const draw = () => {
    place();
    renderer.render(scene, camera);
  };

  const tick = (time: number) => {
    const seconds = last ? Math.min(time - last, 40) / 1000 : 0.016;
    last = time;
    step(seconds);
    draw();
    frame = requestAnimationFrame(tick);
  };

  const resize = () => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    draw();
  };

  const pileUp = (places: [number, number][]) => {
    for (const [x, z] of places) {
      const piece = add(x, z);
      piece.group.position.y = pile.length * LAPTOP_HEIGHT;
      pile.push(piece);
    }
  };

  if (pose) {
    pileUp(pose);
    resize();
  } else {
    // Something to look at before the first press: the three Zuhayr has.
    pileUp([[0, 0], [0.16, -0.08], [-0.12, 0.1]]);
    pile = [];
    resize();
    frame = requestAnimationFrame(tick);
  }

  return {
    start: () => {
      for (const { group } of [...pile, ...falling, ...(moving ? [moving.piece] : [])]) scene.remove(group);
      pile = [];
      falling = [];
      sway = 0;
      state = "playing";
      // The first one is already in place, so there is something to aim at.
      pileUp([[0, 0]]);
      onLand({ height: 1, lean: 0 });
      next();
    },
    drop: () => {
      if (state === "playing" && moving && moving.dropping < 0) moving.dropping = 0;
    },
    resize,
    setActive: (nextActive) => {
      if (pose || nextActive === active) return;
      active = nextActive;
      last = 0;
      if (active) frame = requestAnimationFrame(tick);
      else cancelAnimationFrame(frame);
    },
    dispose: () => {
      active = false;
      cancelAnimationFrame(frame);
      dispose();
    },
  };
};
