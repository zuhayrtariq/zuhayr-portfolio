import { DirectionalLight, MathUtils, Mesh, MeshBasicMaterial, type Object3D, OrthographicCamera, PlaneGeometry, Scene, ShadowMaterial, Vector3, WebGLRenderer, PCFShadowMap } from "three";
import { createPaints } from "../src/lib/desk/parts";
import { createRoom, FLOOR, FLOOR_SHADOW } from "../src/lib/desk/room";
import { createDesk, SHADOW_SIZE, SUN } from "../src/lib/desk/studio";

/** Adds up the shadow of everything from many lights: a wide window where the sun is, and the whole ceiling. */
const bake = (surface: "desk" | "floor", width: number, samples: number) => {
  const floor = surface === "floor";
  const size = floor ? FLOOR_SHADOW : { ...SHADOW_SIZE, x: 0, z: 0 };
  const height = Math.round((width * size.depth) / size.width);
  const canvas = document.createElement("canvas");
  const renderer = new WebGLRenderer({ canvas, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true });
  renderer.setSize(width, height, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  const paints = createPaints();
  const { group } = createDesk(paints);
  const hidden = new MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  group.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    object.castShadow = object.castShadow && (floor || new Vector3().setFromMatrixPosition(object.matrixWorld).y >= 0);
    object.material = hidden;
  });
  // The table and its legs neither catch nor cast anything on the desk itself.
  group.children[0].visible = floor;
  const seats: Object3D[] = [];
  if (floor) {
    const room = createRoom(paints);
    room.things.rug.visible = false;
    room.group.traverse((object) => {
      if (object instanceof Mesh) object.material = hidden;
      if (object.name === "seat") seats.push(object);
    });
    scene.add(room.group);
  }
  const plane = new Mesh(new PlaneGeometry(size.width, size.depth), new ShadowMaterial({ color: 0, opacity: 1 }));
  plane.rotation.x = -Math.PI / 2;
  plane.position.set(size.x, floor ? FLOOR : 0, size.z);
  plane.receiveShadow = true;
  scene.add(group, plane);
  const camera = new OrthographicCamera(-size.width / 2, size.width / 2, size.depth / 2, -size.depth / 2, 0.1, 70);
  camera.position.set(size.x, 30, size.z);
  camera.up.set(0, 0, -1);
  camera.lookAt(size.x, 0, size.z);
  const light = new DirectionalLight("#ffffff", 1);
  const reach = floor ? 24 : 13;
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  Object.assign(light.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 90 });
  light.shadow.radius = 2;
  light.shadow.bias = -0.0006;
  scene.add(light, light.target);

  const total = new Float32Array(width * height);
  const gl = renderer.getContext();
  const pixels = new Uint8Array(width * height * 4);
  const radical = (index: number, base: number) => {
    let result = 0;
    for (let f = 1 / base, i = index; i > 0; i = Math.floor(i / base), f /= base) result += f * (i % base);
    return result;
  };
  const sun = SUN.clone().normalize();
  const side = new Vector3(0, 1, 0).cross(sun).normalize();
  const up = sun.clone().cross(side);
  let weight = 0;
  for (let i = 0; i < samples; i++) {
    const a = radical(i + 1, 2);
    const b = radical(i + 1, 3);
    const window = i % 2 === 0;
    const direction = window
      ? sun.clone().addScaledVector(side, (a - 0.5) * 0.5).addScaledVector(up, (b - 0.5) * 0.36)
      : new Vector3(Math.sqrt(a) * Math.cos(b * 6.2832), Math.sqrt(1 - a), Math.sqrt(a) * Math.sin(b * 6.2832));
    light.position.copy(direction.normalize().multiplyScalar(floor ? 44 : 34));
    // The chair turns, so its shadow is the one of every way it can face.
    for (const seat of seats) seat.rotation.y = i * 2.4;
    renderer.render(scene, camera);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    const share = window ? 0.5 : 0.62;
    weight += share;
    for (let p = 0; p < total.length; p++) total[p] += (pixels[p * 4 + 3] / 255) * share;
  }
  const out = document.createElement("canvas");
  out.width = width;
  out.height = height;
  const context = out.getContext("2d")!;
  const image = context.createImageData(width, height);
  // The floor has no edge, so its shadow is gone before the picture of it ends.
  const fade = (at: number, length: number) => (floor ? 1 - MathUtils.smoothstep(Math.abs((at / length) * 2 - 1), 0.6, 0.98) : 1);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const value = Math.round((255 * total[(height - 1 - y) * width + x] * fade(x, width) * fade(y, height)) / weight);
      const p = (y * width + x) * 4;
      image.data[p] = image.data[p + 1] = image.data[p + 2] = value;
      image.data[p + 3] = 255;
    }
  context.putImageData(image, 0, 0);
  return out.toDataURL("image/png");
};

Object.assign(window, { bake });
