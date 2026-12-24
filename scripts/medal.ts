// The browser's part of medal.mjs: a gold medal on a ribbon, as it hangs on the site.
import {
  ACESFilmicToneMapping,
  BackSide,
  BufferGeometry,
  CanvasTexture,
  Color,
  DataTexture,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PMREMGenerator,
  PerspectiveCamera,
  PlaneGeometry,
  RGBAFormat,
  SRGBColorSpace,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  CircleGeometry,
} from "three";

declare global {
  interface Window {
    /** Gives the picture as a PNG in base64. */
    medal: (wide: number, high: number) => Promise<string>;
  }
}

const SIZE = 2048;
const HALF = SIZE / 2;

/** How far every pixel of a shape is from its edge, in pixels (Felzenszwalb and Huttenlocher). */
const depths = (inside: Uint8Array) => {
  const far = 1e12;
  const field = new Float64Array(SIZE * SIZE);
  for (let i = 0; i < field.length; i++) field[i] = inside[i] ? far : 0;
  const line = new Float64Array(SIZE);
  const out = new Float64Array(SIZE);
  const at = new Int32Array(SIZE);
  const cuts = new Float64Array(SIZE + 1);
  const pass = (start: number, step: number) => {
    for (let q = 0; q < SIZE; q++) line[q] = field[start + q * step];
    let k = 0;
    at[0] = 0;
    cuts[0] = -Infinity;
    cuts[1] = Infinity;
    for (let q = 1; q < SIZE; q++) {
      let s: number;
      do {
        const p = at[k];
        s = (line[q] + q * q - (line[p] + p * p)) / (2 * q - 2 * p);
      } while (s <= cuts[k] && --k > -1);
      k++;
      at[k] = q;
      cuts[k] = s;
      cuts[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < SIZE; q++) {
      while (cuts[k + 1] < q) k++;
      out[q] = (q - at[k]) ** 2 + line[at[k]];
    }
    for (let q = 0; q < SIZE; q++) field[start + q * step] = out[q];
  };
  for (let x = 0; x < SIZE; x++) pass(x, SIZE);
  for (let y = 0; y < SIZE; y++) pass(y * SIZE, 1);
  return field.map(Math.sqrt);
};

/** A shape as it stands out of the metal: round towards its edge, and flat from `soft` pixels on. */
const raise = (draw: (pen: CanvasRenderingContext2D) => void, soft: number, height: number) => {
  const canvas = new OffscreenCanvas(SIZE, SIZE);
  const pen = canvas.getContext("2d", { willReadFrequently: true })! as unknown as CanvasRenderingContext2D;
  pen.fillStyle = pen.strokeStyle = "#fff";
  pen.translate(HALF, HALF);
  draw(pen);
  const { data } = pen.getImageData(0, 0, SIZE, SIZE);
  const inside = new Uint8Array(SIZE * SIZE);
  for (let i = 0; i < inside.length; i++) inside[i] = data[i * 4 + 3] > 127 ? 1 : 0;
  return depths(inside).map((depth) => {
    const share = Math.min(1, depth / soft);
    return height * Math.sqrt(1 - (1 - share) ** 2);
  });
};

/** A leaf from its stem to its point, with a vein left open in the middle. */
const leaf = (pen: CanvasRenderingContext2D, x: number, y: number, angle: number, long: number, wide: number) => {
  pen.save();
  pen.translate(x, y);
  pen.rotate(angle);
  for (const side of [-1, 1]) {
    pen.beginPath();
    pen.moveTo(0, side * 2.5);
    pen.bezierCurveTo(long * 0.2, side * wide, long * 0.65, side * wide * 0.9, long, side * 1.5);
    pen.closePath();
    pen.fill();
  }
  pen.restore();
};

/** Two branches of laurel that meet at the bottom, with leaves on both sides of the stem and one at the end. */
const laurel = (pen: CanvasRenderingContext2D) => {
  const radius = 716;
  const ends = 0.3;
  for (const side of [-1, 1]) {
    const count = 13;
    const place = (share: number) => Math.PI / 2 + side * (0.1 + share * (Math.PI - 0.1 - ends));
    pen.lineWidth = 15;
    pen.beginPath();
    pen.arc(0, 0, radius, place(-0.02), place(0.97), side < 0);
    pen.stroke();
    for (let i = 0; i < count; i++) {
      const share = (i + 0.4) / count;
      const angle = place(share);
      const [x, y] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
      const along = angle + (side * Math.PI) / 2;
      const long = 196 - share * 44;
      const wide = 50 - share * 9;
      leaf(pen, x, y, along + side * 0.56, long, wide);
      leaf(pen, x, y, along - side * 0.56, long, wide);
    }
    const end = place(0.965);
    leaf(pen, Math.cos(end) * radius, Math.sin(end) * radius, end + (side * Math.PI) / 2, 146, 40);
  }
};

const words = (pen: CanvasRenderingContext2D) => {
  pen.textAlign = "center";
  pen.font = "400 440px Rakkas";
  pen.fillText("2023", 0, -14);
  pen.font = "700 158px Alegreya Sans";
  pen.fillText("Computer", 0, 172);
  pen.fillText("Science", 0, 318);
};

const beads = (pen: CanvasRenderingContext2D) => {
  const count = 108;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    pen.beginPath();
    pen.arc(Math.cos(angle) * 930, Math.sin(angle) * 930, 19, 0, Math.PI * 2);
    pen.fill();
  }
};

/** The front of the medal as two pictures: which way every point faces, and how dark the gold is in the low places. */
const face = () => {
  const layers = [raise(laurel, 22, 24), raise(words, 17, 25), raise(beads, 19, 17)];
  const height = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x;
      // The ground is a little hollow, as if the medal had been struck.
      const out = Math.hypot(x - HALF, y - HALF) / HALF;
      let up = 0;
      for (const layer of layers) up = Math.max(up, layer[i]);
      height[i] = up + 150 * out ** 2;
    }
  const normals = new Uint8Array(SIZE * SIZE * 4);
  const shade = new Uint8Array(SIZE * SIZE * 4);
  const at = (x: number, y: number) => height[Math.min(SIZE - 1, Math.max(0, y)) * SIZE + Math.min(SIZE - 1, Math.max(0, x))];
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // How high the metal around a point is, so that the corners beside a leaf or a letter are darker.
  const around = new Float32Array(SIZE * SIZE);
  const reach = 9;
  const rows = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) {
    let sum = 0;
    for (let x = -reach; x < SIZE; x++) {
      sum += at(x + reach, y) - (x - reach - 1 >= -reach ? at(x - reach - 1, y) : 0);
      if (x >= 0) rows[y * SIZE + x] = sum / (2 * reach + 1);
    }
  }
  for (let x = 0; x < SIZE; x++)
    for (let y = 0; y < SIZE; y++) {
      let sum = 0;
      for (let k = -reach; k <= reach; k += 3) sum += rows[Math.min(SIZE - 1, Math.max(0, y + k)) * SIZE + x];
      around[y * SIZE + x] = sum / 7;
    }
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x;
      // A texture starts at the bottom.
      const to = ((SIZE - 1 - y) * SIZE + x) * 4;
      const grain = (random() - 0.5) * 0.05;
      const normal = new Vector3((at(x - 1, y) - at(x + 1, y)) * 0.62 + grain, (at(x, y + 1) - at(x, y - 1)) * 0.62 + (random() - 0.5) * 0.05, 1).normalize();
      normals.set([(normal.x * 0.5 + 0.5) * 255, (normal.y * 0.5 + 0.5) * 255, (normal.z * 0.5 + 0.5) * 255, 255], to);
      const low = Math.max(0, Math.min(1, (around[i] - height[i]) / 9));
      const light = 255 * (1 - 0.62 * low);
      shade.set([light, light * (1 - 0.16 * low), light * (1 - 0.34 * low), 255], to);
    }
  const texture = (data: Uint8Array) => {
    const made = new DataTexture(data, SIZE, SIZE, RGBAFormat);
    made.minFilter = LinearMipmapLinearFilter;
    made.magFilter = LinearFilter;
    made.generateMipmaps = true;
    made.anisotropy = 8;
    made.needsUpdate = true;
    return made;
  };
  const shades = texture(shade);
  shades.colorSpace = SRGBColorSpace;
  return { normals: texture(normals), shades };
};

/** What the gold reflects: a dark room with a large window, a narrow one, and a warm floor. */
const studio = () => {
  const scene = new Scene();
  scene.add(new Mesh(new SphereGeometry(20, 32, 16), new MeshBasicMaterial({ color: new Color(0.2, 0.145, 0.11), side: BackSide })));
  const panel = (wide: number, high: number, at: [number, number, number], light: [number, number, number]) => {
    const mesh = new Mesh(new PlaneGeometry(wide, high), new MeshBasicMaterial({ color: new Color(...light), side: DoubleSide }));
    mesh.position.set(...at);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  };
  panel(9, 8, [-7, 7, 9], [7.5, 6.9, 6]);
  panel(2.2, 12, [9, 2, 6], [6.5, 5.6, 4.8]);
  panel(16, 5, [0, -9, 6], [1.5, 0.95, 0.5]);
  panel(6, 6, [2, 10, -4], [3, 2.8, 2.6]);
  panel(9, 5, [2, -3, 12], [1.25, 1, 0.72]);
  return scene;
};

/** Cloth with fine ribs across it and two stripes along it. */
const cloth = () => {
  const [wide, high] = [512, 2048];
  const colour = new OffscreenCanvas(wide, high);
  const pen = colour.getContext("2d")!;
  pen.fillStyle = "#c3203f";
  pen.fillRect(0, 0, wide, high);
  pen.fillStyle = "#f7b027";
  pen.fillRect(wide * 0.13, 0, wide * 0.1, high);
  pen.fillRect(wide * 0.77, 0, wide * 0.1, high);
  pen.fillStyle = "#fff3d6";
  pen.fillRect(wide * 0.455, 0, wide * 0.09, high);
  const bump = new OffscreenCanvas(wide, high);
  const ribs = bump.getContext("2d")!;
  for (let y = 0; y < high; y++) {
    const up = Math.round(128 + 110 * Math.sin((y / high) * Math.PI * 2 * 150));
    ribs.fillStyle = `rgb(${up},${up},${up})`;
    ribs.fillRect(0, y, wide, 1);
  }
  const map = new CanvasTexture(colour);
  map.colorSpace = SRGBColorSpace;
  const bumpMap = new CanvasTexture(bump);
  map.anisotropy = bumpMap.anisotropy = 8;
  return { map, bumpMap };
};

/** One end of the ribbon, from the ring up and out to one side, a little rounded across. */
const strand = (side: number, high: number) => {
  const [across, along] = [12, 240];
  const width = 0.5;
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= along; j++) {
    const t = j / along;
    // It comes through the loop and up in front of its upper bar.
    const bulge = 0.045 * Math.exp(-(((1.262 + (high - 1.262) * t - 1.31) / 0.07) ** 2));
    const middle = new Vector3(side * 0.52 * t ** 0.94, 1.262 + (high - 1.262) * t, 0.06 + bulge + side * 0.05 * t + 0.05 * Math.sin(t * Math.PI) + (side < 0 ? -0.014 : 0.014));
    for (let i = 0; i <= across; i++) {
      const s = i / across - 0.5;
      positions.push(middle.x + s * width, middle.y, middle.z + 0.035 * Math.cos(s * Math.PI) + 0.018 * Math.sin(t * 7 + s * 4 + side));
      uvs.push(i / across, t * 1.3);
      if (i < across && j < along) {
        const a = j * (across + 1) + i;
        index.push(a, a + 1, a + across + 1, a + 1, a + across + 2, a + across + 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
};

window.medal = async (wide, high) => {
  await document.fonts.ready;
  await Promise.all([document.fonts.load("400 100px Rakkas"), document.fonts.load("700 100px Alegreya Sans")]);
  const renderer = new WebGLRenderer({ canvas: document.querySelector("canvas")!, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(wide, high, false);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  const scene = new Scene();
  scene.environment = new PMREMGenerator(renderer).fromScene(studio(), 0.02).texture;

  const { normals, shades } = face();
  const gold = { color: "#f2b63d", metalness: 1, roughness: 0.27 };
  const plain = new MeshPhysicalMaterial(gold);
  const struck = new MeshPhysicalMaterial({ ...gold, map: shades, normalMap: normals, normalScale: new Vector2(1, 1), roughness: 0.3 });

  const medal = new Group();
  const front = new Mesh(new CircleGeometry(0.93, 160), struck);
  front.position.z = 0.05;
  medal.add(front);
  // The rim and the edge, turned on a lathe.
  const round = (radius: number, z: number, size: number, from: number, to: number) =>
    Array.from({ length: 14 }, (_, i) => {
      const angle = from + ((to - from) * i) / 13;
      return new Vector2(radius + Math.cos(angle) * size, z + Math.sin(angle) * size);
    });
  const rim = [...round(0.962, 0.05, 0.036, Math.PI, 0), ...round(0.97, -0.05, 0.03, 0, -Math.PI / 2), new Vector2(0, -0.08)];
  const edge = new Mesh(new LatheGeometry(rim, 220), plain);
  edge.rotation.x = Math.PI / 2;
  medal.add(edge);
  // The eye it hangs from.
  const eye = new Mesh(new TorusGeometry(0.088, 0.03, 24, 60), plain);
  eye.position.set(0, 1.055, 0);
  eye.rotation.y = Math.PI / 2.6;
  medal.add(eye);
  medal.rotation.y = -0.3;
  scene.add(medal);

  // The loop that holds the ribbon.
  const loop = new Group();
  const bar = (long: number, x: number, y: number, turn: number) => {
    const rod = new Mesh(new LatheGeometry([new Vector2(0, -long / 2 - 0.03), new Vector2(0.022, -long / 2 - 0.022), new Vector2(0.03, -long / 2), new Vector2(0.03, long / 2), new Vector2(0.022, long / 2 + 0.022), new Vector2(0, long / 2 + 0.03)], 24), plain);
    rod.position.set(x, y, 0);
    rod.rotation.z = turn;
    loop.add(rod);
  };
  bar(0.6, 0, 1.165, Math.PI / 2);
  bar(0.6, 0, 1.31, Math.PI / 2);
  bar(0.145, -0.3, 1.2375, 0);
  bar(0.145, 0.3, 1.2375, 0);
  loop.position.z = 0.045;
  scene.add(loop);

  const { map, bumpMap } = cloth();
  const fabric = new MeshStandardMaterial({ map, bumpMap, bumpScale: 1.4, roughness: 0.82, metalness: 0, side: DoubleSide, envMapIntensity: 0.85 });
  const top = 4.35;
  scene.add(new Mesh(strand(-1, top), fabric), new Mesh(strand(1, top), fabric));

  // From the lowest point of the medal to the top of the picture.
  const [low, up, half] = [-1.045, 3.75, (3.75 + 1.045) / 2];
  const camera = new PerspectiveCamera(16, wide / high, 1, 60);
  const away = half / Math.tan((camera.fov * Math.PI) / 360);
  camera.position.set(0, (low + up) / 2, away);
  camera.updateMatrixWorld();
  renderer.setClearColor(0, 0);
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL("image/png").split(",")[1];
};
