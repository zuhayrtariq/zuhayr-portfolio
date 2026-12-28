import {
  BackSide,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  NoToneMapping,
  PCFShadowMap,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
  type Texture,
} from "three";
import {
  createDeskMat,
  createFrame,
  createKeyboard,
  createLamp,
  createLaptop,
  createMedal,
  createMini,
  createMonitor,
  createMouse,
  createMug,
  createNotebook,
  createPlant,
  createRingLight,
  createTable,
  DESK,
  repaint,
  type Paints,
} from "./parts";
import { DESK_COLOURS, type RoomColours } from "./colours";

/** Where the main light stands, seen from the middle of the desk. The baked shadows use it too. */
export const SUN = new Vector3(-7, 12, 9);

/** The plane that carries the baked shadows covers the whole L of the table. */
export const SHADOW_SIZE = { width: DESK.width, depth: DESK.wing.length, x: 0, z: (DESK.wing.length - DESK.depth) / 2 };

export interface Desk {
  group: Group;
  /** The five screens, in the order the opening visits them. */
  screens: Mesh[];
  frame: Group;
  /** The photo in the frame. */
  photo: Mesh;
  /** The other things that do something when they are pressed. */
  things: Record<"lamp" | "medal" | "plant" | "mug" | "notebook" | "mini", Group>;
}

/** Zuhayr's white L-shaped desk: a Mac mini, two monitors on their arms and three laptops, with a photo from Paris and the medal from his degree. */
export const createDesk = (paints: Paints): Desk => {
  const group = new Group();
  const left = createMonitor(paints);
  left.group.position.set(-3.35, 0, -2.1);
  left.group.rotation.y = 0.16;
  const right = createMonitor(paints);
  right.group.position.set(3.05, 0, -2.1);
  right.group.rotation.y = -0.16;

  const front = createLaptop(paints, 112);
  front.group.position.set(-3.5, 0, 1.75);
  front.group.rotation.y = 0.2;
  const side = createLaptop(paints, 108);
  side.group.position.set(7.7, 0, 0.1);
  side.group.rotation.y = -0.42;
  // The far laptop lives out on the wing of the L.
  const far = createLaptop(paints, 110);
  far.group.position.set(-7.5, 0, 8.6);
  far.group.rotation.y = 1.1;

  const mat = createDeskMat(paints);
  mat.position.set(2.6, 0, 2.3);
  const keyboard = createKeyboard(paints);
  keyboard.position.set(1.7, 0.045, 1.75);
  const mouse = createMouse(paints);
  mouse.position.set(3.95, 0.045, 1.8);
  mouse.rotation.y = -0.12;
  const mini = createMini(paints);
  mini.position.set(2.3, 0, -1.25);
  const mug = createMug(paints);
  mug.position.set(8.4, 0, 2.8);
  mug.rotation.y = -0.7;
  const lamp = createLamp(paints);
  lamp.position.set(-9.2, 0, -3.0);
  lamp.rotation.y = -0.35;
  // The gold medal from his degree hangs off the lamp.
  const medal = createMedal(paints);
  medal.position.set(-0.16, 4.78, 0.2);
  lamp.add(medal);
  const frame = createFrame(paints);
  frame.group.position.set(-0.2, 0, -0.35);
  frame.group.rotation.y = -0.1;
  frame.group.scale.setScalar(1.12);
  const plant = createPlant(paints);
  plant.position.set(8.9, 0, -3.1);
  const notebook = createNotebook(paints);
  notebook.position.set(-6.3, 0, 2.9);
  notebook.rotation.y = 0.3;
  const ring = createRingLight(paints);
  ring.position.set(10.0, 0, -3.5);
  ring.rotation.y = -0.5;

  group.add(
    createTable(paints),
    left.group,
    right.group,
    front.group,
    side.group,
    far.group,
    keyboard,
    mouse,
    mini,
    mug,
    lamp,
    plant,
    notebook,
    frame.group,
    mat,
    ring
  );
  return {
    group,
    frame: frame.group,
    photo: frame.photo,
    screens: [left.screen, right.screen, side.screen, front.screen, far.screen],
    things: { lamp, medal, plant, mug, notebook, mini },
  };
};

/** What the room gives back to the objects in it: a ceiling, a floor and two large soft windows. */
const createSurroundings = (renderer: WebGLRenderer, colours: RoomColours) => {
  const scene = new Scene();
  const dome = new Mesh(
    new SphereGeometry(40, 32, 16),
    new ShaderMaterial({
      side: BackSide,
      uniforms: { above: { value: new Color(colours.above) }, below: { value: new Color(colours.below) } },
      vertexShader: "varying float h; void main() { h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader:
        "varying float h; uniform vec3 above; uniform vec3 below; void main() { gl_FragColor = vec4(mix(below, above, smoothstep(-0.4, 0.7, h)), 1.0); }",
    })
  );
  scene.add(dome);
  const pane = (width: number, height: number, strength: number, position: [number, number, number]) => {
    const light = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ color: new Color(strength, strength, strength) }));
    light.position.set(...position);
    light.lookAt(0, 0, 0);
    scene.add(light);
  };
  pane(16, 12, 7, [-16, 16, 10]);
  pane(6, 18, 4, [20, 8, 6]);
  const generator = new PMREMGenerator(renderer);
  const surroundings = generator.fromScene(scene, 0.02).texture;
  generator.dispose();
  return surroundings;
};

/** A renderer on a clear canvas, and a scene lit the way the desk is. */
export const createStudio = (canvas: HTMLCanvasElement, { pixelRatio = 2, reach = 17, preserve = false } = {}) => {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: preserve, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, pixelRatio));
  renderer.setClearColor(0, 0);
  renderer.toneMapping = NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  /** One for each set of colours the room has been painted in. */
  const surroundings = new Map<RoomColours, Texture>();
  scene.environmentIntensity = 0.5;
  const sky = new HemisphereLight("#ffffff", DESK_COLOURS.below, 0.3);
  scene.add(sky);
  /** Lights the scene as a room of these colours would. */
  const surround = (colours: RoomColours) => {
    if (!surroundings.has(colours)) surroundings.set(colours, createSurroundings(renderer, colours));
    scene.environment = surroundings.get(colours)!;
    sky.groundColor.set(colours.below);
  };
  surround(DESK_COLOURS);
  /** Paints everything in the scene in the colours of the other look. */
  const dress = (paints: Paints, colours: RoomColours) => {
    repaint(paints, colours);
    surround(colours);
    scene.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      part.material.map?.userData.draw?.(colours);
      if (part.name === "pool" || part.name === "shadow") part.material.color.set(colours[part.name]);
    });
  };
  const sun = new DirectionalLight("#fffdf8", 1.7);
  sun.position.copy(SUN).multiplyScalar(1.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 60 });
  sun.shadow.radius = 5;
  sun.shadow.normalBias = 0.03;
  sun.shadow.bias = -0.0004;
  scene.add(sun, sun.target);

  return {
    renderer,
    scene,
    sun,
    sky,
    dress,
    /** Frees everything the scene put on the graphics card. */
    dispose: () => {
      scene.traverse((object) => {
        if (!(object instanceof Mesh)) return;
        object.geometry.dispose();
        for (const material of [object.material].flat()) {
          material.map?.dispose();
          material.dispose();
        }
      });
      for (const texture of surroundings.values()) texture.dispose();
      renderer.dispose();
    },
  };
};

/** The baked shadows, lying on the table. */
export const createShadows = (texture: Texture) => {
  const plane = new Mesh(
    new PlaneGeometry(SHADOW_SIZE.width, SHADOW_SIZE.depth),
    new MeshBasicMaterial({ color: DESK_COLOURS.shadow, alphaMap: texture, transparent: true, depthWrite: false, toneMapped: false })
  );
  plane.name = "shadow";
  plane.rotation.x = -Math.PI / 2;
  plane.position.set(SHADOW_SIZE.x, 0.003, SHADOW_SIZE.z);
  return plane;
};
