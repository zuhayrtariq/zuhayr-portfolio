import type { Look } from "@/constants/looks";
import type { Lid } from "@/constants/pile";
import { ROOM_COLOURS } from "@/lib/desk/colours";
import { createClosedLaptop, createPaints } from "@/lib/desk/parts";
import { LAPTOP, LAPTOP_HEIGHT } from "@/lib/desk/sizes";
import { createStudio } from "@/lib/desk/studio";
import {
  CanvasTexture,
  CylinderGeometry,
  Group,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  SRGBColorSpace,
  Vector3,
} from "three";

const { width: W, depth: D } = LAPTOP;
const TABLE = 3.4;
const GRAVITY = 42;
/** How far above the pile the next laptop slides, and how far to each side it goes. */
const HOVER = 0.95;
const SWING = 3.5;

/** The loose pile on the table before a game starts, as places on it. */
const INTRO: [number, number][] = [[0, 0], [0.22, -0.1], [-0.05, 0.14], [0.3, 0.05], [0.1, -0.16], [-0.18, 0.06], [0.06, 0.12]];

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
  setLook: (look: Look) => void;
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

/** The lid of a laptop with the name of what was built on it, as large as it fits. */
const coverOf = ({ title, ground, text }: Lid) => {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = Math.round((1024 * D) / W);
  const context = canvas.getContext("2d")!;
  context.fillStyle = ground;
  context.fillRect(0, 0, canvas.width, canvas.height);
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-poster") || "serif";
  context.font = `100px ${family}`;
  const size = Math.min(250, (100 * canvas.width * 0.84) / context.measureText(title).width);
  context.font = `${size}px ${family}`;
  context.fillStyle = text;
  context.textBaseline = "alphabetic";
  context.fillText(title, canvas.width * 0.08, canvas.height * 0.86);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};

/** The stacking game. It reports each laptop that lands, and the moment the pile falls. */
export const createStackScene = (
  canvas: HTMLCanvasElement,
  {
    lids,
    onLand,
    onFall,
    pose,
  }: { lids: Lid[]; onLand: (landing: Landing) => void; onFall: (height: number) => void; pose?: [number, number][] }
): StackScene => {
  const { renderer, scene, sun, dress, dispose } = createStudio(canvas, { reach: 7 });
  const paints = createPaints();
  const camera = new PerspectiveCamera(26, 1, 1, 80);

  const table = new Group();
  const top = new Mesh(new CylinderGeometry(TABLE, TABLE, 0.3, 96), paints.top);
  top.position.y = -0.15;
  top.receiveShadow = true;
  const foot = new Mesh(new CylinderGeometry(0.26, 0.2, 14, 32), paints.legs);
  foot.position.y = -7.3;
  table.add(top, foot);
  scene.add(table);

  const models: Group[] = [];
  /** The laptop at one level of the pile. The ones after the last lid are blank. */
  const modelAt = (level: number) => {
    const lid = lids[level];
    return (models[level] ??= lid
      ? createClosedLaptop(paints, new MeshStandardMaterial({ color: lid.ground, roughness: 0.36, metalness: 0.12 }), coverOf(lid))
      : createClosedLaptop(paints));
  };

  let pile: Piece[] = [];
  /** What is on the table until the first game. */
  let waiting: Piece[] = [];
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
    const group = modelAt(pile.length).clone();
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
    moving = { piece, axis, clock: -Math.PI / 2, speed: Math.min(1.8 + height * 0.06, 3.4), dropping: -1 };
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
    // Wide windows leave the left side to the words. Narrow ones have them on top, and the pile goes below.
    const wide = width >= (pose ? 900 : 1024);
    const back = pose ? 17 : wide ? 21 : 25;
    const topOf = pose ? pose.length * LAPTOP_HEIGHT * 0.42 : Math.max(0, pile.length * LAPTOP_HEIGHT - 1.1);
    eye += (topOf - eye) * (pose ? 1 : 0.06);
    camera.position.set(back * 0.56, eye + back * 0.42, back * 0.76);
    camera.lookAt(0, eye + (pose ? 0 : 0.5), 0);
    camera.aspect = width / height;
    if (wide || pose) {
      camera.fov = wide ? 26 : 26 * Math.min(1.35, Math.max(1, (height / width) * 0.62));
      camera.setViewOffset(width, height, wide && !pose ? -width * 0.17 : 0, wide ? 0 : -height * 0.04, width, height);
    } else {
      // For each pixel of size, the swinging laptop is this far above the middle of the view and the table this far below.
      const [above, below] = [0.142, 0.13];
      const words = width >= 640 ? 310 : height > 560 ? 268 : 236;
      const size = Math.min(width * 3.44, (height - words) / (above + below));
      const middle = (words + height + (above - below) * size) / 2;
      camera.fov = MathUtils.radToDeg(2 * Math.atan(height / 2 / size));
      camera.setViewOffset(width, height, 0, height / 2 - middle, width, height);
    }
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
    // Something to look at before the first press.
    pileUp(INTRO);
    waiting = pile;
    pile = [];
    resize();
    frame = requestAnimationFrame(tick);
  }

  return {
    start: () => {
      for (const { group } of [...waiting, ...pile, ...falling, ...(moving ? [moving.piece] : [])]) scene.remove(group);
      waiting = [];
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
    setLook: (look) => {
      dress(paints, ROOM_COLOURS[look]);
      renderer.render(scene, camera);
    },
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
