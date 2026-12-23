import { DirectionalLight, Mesh, MeshBasicMaterial, OrthographicCamera, PlaneGeometry, Scene, ShadowMaterial, Vector3, WebGLRenderer, PCFShadowMap } from "three";
import { createPaints, DESK } from "../src/lib/desk/parts";
import { createDesk, SHADOW_SIZE, SUN } from "../src/lib/desk/studio";

/** Adds up the shadow of the desk's objects from many lights: a wide window where the sun is, and the whole ceiling. */
const bake = (width: number, samples: number) => {
  const height = Math.round((width * SHADOW_SIZE.depth) / SHADOW_SIZE.width);
  const canvas = document.createElement("canvas");
  const renderer = new WebGLRenderer({ canvas, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true });
  renderer.setSize(width, height, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  const { group } = createDesk(createPaints());
  const hidden = new MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  group.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    object.castShadow = object.castShadow && new Vector3().setFromMatrixPosition(object.matrixWorld).y >= 0;
    object.material = hidden;
  });
  // The table and its legs neither catch nor cast anything here.
  group.children[0].visible = false;
  const plane = new Mesh(new PlaneGeometry(SHADOW_SIZE.width, SHADOW_SIZE.depth), new ShadowMaterial({ color: 0, opacity: 1 }));
  plane.rotation.x = -Math.PI / 2;
  plane.receiveShadow = true;
  scene.add(group, plane);
  const camera = new OrthographicCamera(-DESK.width / 2, DESK.width / 2, DESK.depth / 2, -DESK.depth / 2, 0.1, 50);
  camera.position.y = 30;
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 0, 0);
  const light = new DirectionalLight("#ffffff", 1);
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  Object.assign(light.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 70 });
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
    light.position.copy(direction.normalize().multiplyScalar(34));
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
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const value = Math.round((255 * total[(height - 1 - y) * width + x]) / weight);
      const p = (y * width + x) * 4;
      image.data[p] = image.data[p + 1] = image.data[p + 2] = value;
      image.data[p + 3] = 255;
    }
  context.putImageData(image, 0, 0);
  return out.toDataURL("image/png");
};

Object.assign(window, { bake });
