import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DepthTexture,
  DoubleSide,
  Group,
  LessEqualCompare,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  NearestFilter,
  OrthographicCamera,
  ShaderMaterial,
  SRGBColorSpace,
  Vector3,
  WebGLRenderTarget,
  type IUniform,
  type Texture,
  type WebGLRenderer,
  type Scene,
} from "three";
import { common } from "./glsl";
import type { Lighting } from "./lighting";

/** The layer of what throws a shadow in the light of the lamp over the paper. */
export const PAPER_SHADOWS = 5;

/** How the lamp over the table lights paper, and what stands on it. People use the same lines. */
export const keyLight = /* glsl */ `
  uniform vec3 uKeyWay;
  uniform vec3 uKey;
  uniform highp sampler2DShadow uKeyShade;
  uniform mat4 uKeyMatrix;
  uniform float uKeyTexel;
  float keyReaches(vec3 p, vec3 n) {
    vec4 s = uKeyMatrix * vec4(p + n * 0.0006, 1.0);
    vec3 at = s.xyz * 0.5 + 0.5;
    if (any(lessThan(at.xy, vec2(0.0))) || any(greaterThan(at.xy, vec2(1.0)))) return 1.0;
    at.z -= 0.0009;
    float turn = dapple(gl_FragCoord.xy) * 6.2831853;
    float light = 0.0;
    for (int i = 0; i < 10; i++) {
      float a = float(i) * 2.399963 + turn;
      vec2 o = vec2(cos(a), sin(a)) * sqrt((float(i) + 0.5) / 10.0) * uKeyTexel * 4.2;
      light += texture(uKeyShade, vec3(at.xy + o, at.z));
    }
    return light / 10.0;
  }
`;

/** One strong lamp near the camera, with sharp shadows on a small stage. */
export class KeyLight {
  readonly target: WebGLRenderTarget;
  readonly camera = new OrthographicCamera(-0.55, 0.55, 0.32, -0.32, 0.05, 2.4);
  readonly uniforms;
  /** 0 is off. */
  power = 0;

  constructor(size: number, middle: Vector3, from: Vector3) {
    const depth = new DepthTexture(size * 2, size);
    depth.compareFunction = LessEqualCompare;
    depth.minFilter = depth.magFilter = LinearFilter;
    this.target = new WebGLRenderTarget(size * 2, size, { depthTexture: depth, minFilter: NearestFilter, magFilter: NearestFilter });
    this.camera.position.copy(from);
    this.camera.lookAt(middle);
    this.camera.layers.set(PAPER_SHADOWS);
    this.camera.updateMatrixWorld();
    this.camera.updateProjectionMatrix();
    this.uniforms = {
      uKeyWay: { value: middle.clone().sub(from).normalize() },
      uKey: { value: new Vector3() },
      uKeyShade: { value: depth },
      uKeyMatrix: { value: new Matrix4().multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse) },
      uKeyTexel: { value: 0.5 / size },
    };
  }

  draw(renderer: WebGLRenderer, scene: Scene) {
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, this.camera);
  }

  dispose() {
    this.target.dispose();
  }
}

const vertex = /* glsl */ `
  uniform float uFlip;
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec2 vUv;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vPlace = world.xyz * vec3(1.0, uFlip, 1.0);
    vNormal = mat3(modelMatrix) * normal * vec3(1.0, uFlip, 1.0);
    vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragment = /* glsl */ `
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec2 vUv;
  uniform sampler2D uPicture;
  uniform vec3 uTint;
  uniform vec3 uCube[6];
  uniform float uThin;
  ${common}
  ${keyLight}
  void main() {
    vec4 picture = texture2D(uPicture, vUv);
    if (picture.a < 0.5) discard;
    vec3 base = picture.rgb * uTint;
    vec3 n = normalize(vNormal);
    vec3 v = normalize(EYE - vPlace);
    if (dot(n, v) < 0.0) n = -n;
    vec3 s = n * n;
    vec3 light = s.x * (n.x > 0.0 ? uCube[0] : uCube[1]) + s.y * (n.y > 0.0 ? uCube[2] : uCube[3]) + s.z * (n.z > 0.0 ? uCube[4] : uCube[5]);
    float facing = dot(n, -uKeyWay);
    float open_ = uKey.r > 0.001 ? keyReaches(vPlace, facing > 0.0 ? n : -n) : 1.0;
    // Paper is lit from its front, and glows a little when the lamp is behind it.
    vec3 key = uKey * open_ * (max(facing, 0.0) + uThin * max(-facing, 0.0));
    // Fibres.
    float fibre = 0.97 + 0.05 * hash(floor(vUv * 900.0)) ;
    gl_FragColor = vec4(base * fibre * (light + key), 1.0);
  }
`;

export interface PaperLight {
  lighting: Lighting;
  key: KeyLight;
  /** The light around the place, from six sides. */
  cube: { value: Vector3[] };
}

/** Paper with something printed on it. Where the picture is empty, the paper is cut away. */
export const paperMaterial = (light: PaperLight, picture: Texture, { tint = "#ffffff", thin = 0.22 }: { tint?: string; thin?: number } = {}) =>
  new ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    side: DoubleSide,
    uniforms: { ...light.lighting.uniforms, ...light.key.uniforms, uCube: light.cube, uPicture: { value: picture }, uTint: { value: new Color(tint) }, uThin: { value: thin } } as Record<string, IUniform>,
  });

/** The same paper as the lamp sees it. */
export const paperShadow = (picture: Texture) =>
  new ShaderMaterial({
    side: DoubleSide,
    colorWrite: false,
    uniforms: { uPicture: { value: picture } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec2 vUv; uniform sampler2D uPicture; void main() { if (texture2D(uPicture, vUv).a < 0.5) discard; gl_FragColor = vec4(1.0); }",
  });

export const pictureOf = (canvas: HTMLCanvasElement) => {
  const out = new CanvasTexture(canvas);
  out.colorSpace = SRGBColorSpace;
  out.minFilter = LinearMipmapLinearFilter;
  out.magFilter = LinearFilter;
  out.generateMipmaps = true;
  out.anisotropy = 8;
  return out;
};

/** A flat sheet from its corners, going round. Each corner has its place and its spot on the picture, from the bottom left. */
export const flat = (corners: { at: [number, number, number]; uv: [number, number] }[]) => {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(corners.flatMap(({ at }) => at)), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(corners.flatMap(({ uv }) => uv)), 2));
  const index: number[] = [];
  for (let i = 2; i < corners.length; i++) index.push(0, i - 1, i);
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
};

/** A sheet of paper that also throws a shadow. */
export const paper = (light: PaperLight, geometry: BufferGeometry, picture: Texture, options?: Parameters<typeof paperMaterial>[2]) => {
  const group = new Group();
  const front = new Mesh(geometry, paperMaterial(light, picture, options));
  front.frustumCulled = false;
  const dark = new Mesh(geometry, paperShadow(picture));
  dark.frustumCulled = false;
  dark.layers.set(PAPER_SHADOWS);
  group.add(front, dark);
  return group;
};
