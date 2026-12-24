import {
  DepthTexture,
  FloatType,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  Matrix4,
  NearestFilter,
  NoBlending,
  NoToneMapping,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  type IUniform,
  type PerspectiveCamera,
  type Texture,
  type WebGLRenderer,
} from "three";
import { common, sunlight } from "./glsl";
import type { Lighting } from "./lighting";
import { tones } from "./tones";

const vertex = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const LEVELS = 5;

const colourTarget = (options: ConstructorParameters<typeof WebGLRenderTarget>[2] = {}) => new WebGLRenderTarget(4, 4, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, ...options });

/**
 * Whether the graphics card can smooth the edges and still tell how far away everything is, which the focus and the
 * sunbeams have to know. A card that gets it wrong does not say so, so a sheet is drawn at a known place and looked at.
 */
export const canSmooth = (renderer: WebGLRenderer, samples: number) => {
  const depth = new DepthTexture(8, 8, FloatType);
  depth.minFilter = depth.magFilter = NearestFilter;
  const drawn = colourTarget({ depthBuffer: true, depthTexture: depth, samples });
  drawn.setSize(8, 8);
  const seen = new WebGLRenderTarget(1, 1, { depthBuffer: false });
  const put = new ShaderMaterial({ vertexShader: "void main() { gl_Position = vec4(position.xy, -0.5, 1.0); }", fragmentShader: "void main() { gl_FragColor = vec4(2.0, 0.5, 0.0, 1.0); }" });
  const tell = new ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: "uniform sampler2D uDrawn; uniform sampler2D uDepth; void main() { gl_FragColor = vec4(textureLod(uDepth, vec2(0.5), 0.0).r, texture2D(uDrawn, vec2(0.5)).rg * vec2(0.25, 1.0), 1.0); }",
    uniforms: { uDrawn: { value: drawn.texture }, uDepth: { value: depth } },
    depthTest: false,
  });
  const sheet = new Mesh<PlaneGeometry, ShaderMaterial>(new PlaneGeometry(2, 2), put);
  sheet.frustumCulled = false;
  const scene = new Scene().add(sheet);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  renderer.setRenderTarget(drawn);
  renderer.clear();
  renderer.render(scene, camera);
  sheet.material = tell;
  renderer.setRenderTarget(seen);
  renderer.render(scene, camera);
  const found = new Uint8Array(4);
  renderer.readRenderTargetPixels(seen, 0, 0, 1, 1, found);
  renderer.setRenderTarget(null);
  for (const thing of [drawn, depth, seen, put, tell, sheet.geometry]) thing.dispose();
  return [64, 128, 128].every((value, i) => Math.abs(found[i] - value) < 6);
};

export interface FilmLook {
  /** How many samples smooth the edges. */
  smooth: number;
  shafts: number;
  bloom: boolean;
  mirror: boolean;
}

/** Turns the light that the camera sees into a picture: shafts of sun, a glow around what is bright, sharpness, tones and grain. */
export class Film {
  readonly picture: WebGLRenderTarget;
  readonly mirror: WebGLRenderTarget | null;
  /** How far away things are sharp, how strongly the rest blurs, and how strong each effect is. */
  readonly focus = { at: 3, blur: 0 };
  glow = 1;
  /** How much of the sunbeams in the air is seen. */
  haze = 1;
  /** 1 is a full picture, 0 is the colour of the page. */
  fade = 1;
  /** What is still drawn when the graphics card is slow. */
  full = { mirror: true, lens: true, shafts: true };
  /** Leaves out the grain and the darker corners, for a picture that stands on a page. */
  clean = false;
  /** How much of the picture that was kept still lies over the new one. */
  held = 0;
  private readonly kept = [0, 1].map(() => new WebGLRenderTarget(4, 4, { depthBuffer: false }));
  private readonly beams = [colourTarget(), colourTarget()];
  private readonly down: WebGLRenderTarget[];
  private readonly soft = [colourTarget(), colourTarget()];
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly sheet: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly passes;
  private wide = 4;
  private high = 4;

  constructor(
    private readonly renderer: WebGLRenderer,
    private readonly lighting: Lighting,
    readonly look: FilmLook,
  ) {
    const depth = new DepthTexture(4, 4, FloatType);
    depth.minFilter = depth.magFilter = NearestFilter;
    this.picture = colourTarget({ depthBuffer: true, depthTexture: depth, samples: look.smooth });
    this.mirror = look.mirror ? colourTarget({ depthBuffer: true, generateMipmaps: true, minFilter: LinearMipmapLinearFilter }) : null;
    this.down = Array.from({ length: LEVELS }, () => colourTarget());
    this.sheet = new Mesh(new PlaneGeometry(2, 2));
    this.sheet.frustumCulled = false;
    this.scene.add(this.sheet);

    const pass = (fragmentShader: string, uniforms: Record<string, IUniform>, defines: Record<string, number> = {}) => new ShaderMaterial({ vertexShader: vertex, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, blending: NoBlending });
    const texel = () => ({ value: new Vector2() });
    const any = () => ({ value: null as Texture | null });
    this.passes = {
      beams: pass(
        /* glsl */ `
          varying vec2 vUv;
          uniform sampler2D uDepth;
          uniform mat4 uBack;
          uniform vec3 uEye;
          uniform float uThick;
          ${common}
          ${sunlight}
          void main() {
            float z = textureLod(uDepth, vUv, 0.0).r;
            vec4 far = uBack * vec4(vUv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0);
            vec3 end = far.xyz / far.w;
            vec3 d = end - uEye;
            // Only the part of the way that lies inside the room.
            vec3 low = (vec3(-3.0, 0.0, -2.5) - uEye) / d;
            vec3 high = (vec3(3.0, 2.9, 2.5) - uEye) / d;
            vec3 a = min(low, high);
            vec3 b = max(low, high);
            float from = max(max(a.x, a.y), max(a.z, 0.0));
            float to = min(min(b.x, b.y), min(b.z, 1.0));
            if (to <= from) { gl_FragColor = vec4(0.0); return; }
            float jump = dapple(gl_FragCoord.xy);
            float sum = 0.0;
            for (int i = 0; i < STEPS; i++) {
              float t = from + (to - from) * (float(i) + jump) / float(STEPS);
              vec3 p = uEye + d * t;
              float light = throughWindow(p, 1.6);
              if (light > 0.003) {
                vec4 s = uShadeMatrix * vec4(p, 1.0);
                vec3 at = s.xyz * 0.5 + 0.5;
                light *= min(texture(uShadeStill, at), texture(uShadePeople, at));
              }
              sum += light;
            }
            float long_ = length(d) * (to - from) / float(STEPS);
            // Dust sends light on mostly forwards.
            float c = dot(normalize(d), uWay);
            float phase = 0.35 + 0.9 * pow(0.5 - 0.5 * c, 2.0) + 0.5 * pow(0.5 + 0.5 * c, 6.0);
            gl_FragColor = vec4(uSun * sum * long_ * uThick * phase, 1.0);
          }
        `,
        { ...lighting.uniforms, uDepth: any(), uBack: { value: new Matrix4() }, uEye: { value: new Vector3() }, uThick: { value: 0.028 } },
        { STEPS: Math.max(1, look.shafts), TAPS: 1 },
      ),
      /** Spreads one direction of a picture. */
      blur: pass(
        /* glsl */ `
          varying vec2 vUv;
          uniform sampler2D uFrom;
          uniform vec2 uStep;
          void main() {
            vec3 c = texture2D(uFrom, vUv).rgb * 0.2270270;
            c += (texture2D(uFrom, vUv + uStep * 1.3846154).rgb + texture2D(uFrom, vUv - uStep * 1.3846154).rgb) * 0.3162162;
            c += (texture2D(uFrom, vUv + uStep * 3.2307692).rgb + texture2D(uFrom, vUv - uStep * 3.2307692).rgb) * 0.0702703;
            gl_FragColor = vec4(c, 1.0);
          }
        `,
        { uFrom: any(), uStep: texel() },
      ),
      /** Halves a picture. The first time, only what is bright stays. */
      halve: pass(
        /* glsl */ `
          varying vec2 vUv;
          uniform sampler2D uFrom;
          uniform vec2 uStep;
          uniform float uFirst;
          vec3 at(vec2 o) {
            vec3 c = min(texture2D(uFrom, vUv + o * uStep).rgb, vec3(24.0));
            if (uFirst < 0.5) return c;
            float bright = max(c.r, max(c.g, c.b));
            c *= smoothstep(0.85, 2.4, bright);
            return c / (1.0 + bright * 0.06);
          }
          void main() {
            vec3 c = at(vec2(0.0)) * 0.5 + (at(vec2(-1.0, -1.0)) + at(vec2(1.0, -1.0)) + at(vec2(-1.0, 1.0)) + at(vec2(1.0, 1.0))) * 0.125;
            gl_FragColor = vec4(c, 1.0);
          }
        `,
        { uFrom: any(), uStep: texel(), uFirst: { value: 0 } },
      ),
      double: pass(
        /* glsl */ `
          varying vec2 vUv;
          uniform sampler2D uFrom;
          uniform sampler2D uOver;
          uniform vec2 uStep;
          uniform float uShare;
          void main() {
            vec3 c = vec3(0.0);
            c += texture2D(uFrom, vUv + uStep * vec2(-1.0, 0.0)).rgb + texture2D(uFrom, vUv + uStep * vec2(1.0, 0.0)).rgb;
            c += texture2D(uFrom, vUv + uStep * vec2(0.0, -1.0)).rgb + texture2D(uFrom, vUv + uStep * vec2(0.0, 1.0)).rgb;
            c += 2.0 * (texture2D(uFrom, vUv + uStep * vec2(-0.5, -0.5)).rgb + texture2D(uFrom, vUv + uStep * vec2(0.5, 0.5)).rgb + texture2D(uFrom, vUv + uStep * vec2(-0.5, 0.5)).rgb + texture2D(uFrom, vUv + uStep * vec2(0.5, -0.5)).rgb);
            gl_FragColor = vec4(texture2D(uOver, vUv).rgb + c / 12.0 * uShare, 1.0);
          }
        `,
        { uFrom: any(), uOver: any(), uStep: texel(), uShare: { value: 0.85 } },
      ),
      /** Blurs what is out of focus: small bright things become discs, as in a photograph. */
      lens: pass(
        /* glsl */ `
          varying vec2 vUv;
          uniform sampler2D uFrom;
          uniform sampler2D uDepth;
          uniform vec2 uStep;
          uniform vec2 uRange;
          uniform vec2 uFocus;
          ${common}
          float awayAt(vec2 uv) { float z = textureLod(uDepth, uv, 0.0).r * 2.0 - 1.0; return 2.0 * uRange.x * uRange.y / (uRange.y + uRange.x - z * (uRange.y - uRange.x)); }
          float blurAt(float away) { return clamp(abs(1.0 / uFocus.x - 1.0 / away) * uFocus.y, 0.0, 1.0); }
          void main() {
            float away = awayAt(vUv);
            float own = blurAt(away);
            vec4 sum = vec4(texture2D(uFrom, vUv).rgb, 1.0);
            float turn = dapple(gl_FragCoord.xy) * 6.2831853;
            float widest = own;
            for (int i = 1; i < 42; i++) {
              float r = sqrt(float(i) / 42.0);
              float a = float(i) * 2.399963 + turn;
              vec2 uv = vUv + vec2(cos(a), sin(a)) * r * uStep * 15.0;
              float other = awayAt(uv);
              float reach = blurAt(other);
              // What is sharp and lies behind does not bleed over what is in front of it.
              float size = other > away ? min(reach, own) : reach;
              float w = smoothstep(r - 0.12, r + 0.02, size);
              vec3 c = texture2D(uFrom, uv).rgb;
              w *= 1.0 + 0.6 * clamp(luma(c) - 0.8, 0.0, 3.0);
              sum += vec4(c, 1.0) * w;
              widest = max(widest, w > 0.0 ? size : 0.0);
            }
            gl_FragColor = vec4(sum.rgb / sum.a, widest);
          }
        `,
        { uFrom: any(), uDepth: any(), uStep: texel(), uRange: { value: new Vector2() }, uFocus: { value: new Vector2() } },
      ),
      print: pass(
        /* glsl */ `
          varying vec2 vUv;
          uniform sampler2D uPicture;
          uniform sampler2D uBeams;
          uniform float uHaze;
          uniform sampler2D uGlowing;
          uniform sampler2D uSoft;
          uniform float uLens;
          uniform float uGlowPower;
          uniform float uExposure;
          uniform float uTime;
          uniform float uFade;
          uniform vec3 uPage;
          uniform vec2 uView;
          uniform sampler2D uBefore;
          uniform float uHeld;
          uniform float uLived;
          ${common}
          ${tones}
          void main() {
            vec3 c = texture2D(uPicture, vUv).rgb;
            if (uLens > 0.001) {
              vec4 s = texture2D(uSoft, vUv);
              c = mix(c, s.rgb, smoothstep(0.04, 0.22, s.a) * uLens);
            }
            c += texture2D(uBeams, vUv).rgb * uHaze;
            c += texture2D(uGlowing, vUv).rgb * uGlowPower;
            vec2 from = (vUv - 0.5) * vec2(min(uView.x / uView.y, 1.6), 1.0);
            c *= 1.0 - 0.22 * uLived * smoothstep(0.3, 1.3, dot(from, from) * 2.4);
            c *= uExposure;
            c = tones(c);
            float l = luma(c);
            c = mix(uPage, c, uFade);
            c = max(c, 0.0);
            c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
            float grain = hash(gl_FragCoord.xy + fract(uTime) * 311.0) - 0.5;
            c += grain * (0.022 * uLived * (1.0 - 0.6 * l) + 1.0 / 255.0) * uFade;
            if (uHeld > 0.001) c = mix(c, texture2D(uBefore, vUv).rgb, uHeld);
            gl_FragColor = vec4(c, 1.0);
          }
        `,
        {
          uPicture: any(), uBeams: any(), uHaze: { value: 1 }, uGlowing: any(), uSoft: any(), uLens: { value: 0 }, uGlowPower: { value: 0.1 }, uExposure: { value: 1 }, uTime: lighting.uniforms.uTime,
          uFade: { value: 1 }, uPage: { value: new Vector3() }, uView: texel(), uFlip: lighting.uniforms.uFlip, uBefore: any(), uHeld: { value: 0 }, uLived: { value: 1 },
        },
      ),
      dark: pass("void main() { gl_FragColor = vec4(0.0); }", {}),
    };
    this.renderer.toneMapping = NoToneMapping;
  }

  size(wide: number, high: number) {
    this.wide = wide;
    this.high = high;
    const half = (n: number, by: number) => Math.max(2, Math.round(n / by));
    this.picture.setSize(wide, high);
    this.mirror?.setSize(half(wide, 2), half(high, 2));
    for (const target of this.beams) target.setSize(half(wide, 2), half(high, 2));
    for (const target of this.soft) target.setSize(half(wide, 1.5), half(high, 1.5));
    this.down.forEach((target, i) => target.setSize(half(wide, 2 ** (i + 1)), half(high, 2 ** (i + 1))));
  }

  private run(material: ShaderMaterial, to: WebGLRenderTarget | null) {
    this.sheet.material = material;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.scene, this.camera);
  }

  /** Keeps the last picture and lays it over the next ones. `held` then says how much of it is still seen. */
  hold() {
    const [next] = this.kept;
    if (next.width !== this.wide || next.height !== this.high) next.setSize(this.wide, this.high);
    this.run(this.passes.print, next);
    this.kept.reverse();
    this.passes.print.uniforms.uBefore.value = next.texture;
    this.held = 1;
  }

  /** Develops the picture, onto the page or onto another target. */
  develop(camera: PerspectiveCamera, to: WebGLRenderTarget | null = null) {
    const { passes, lighting, picture } = this;
    const step = (target: WebGLRenderTarget) => [1 / target.width, 1 / target.height] as const;

    if (this.look.shafts && this.full.shafts && lighting.hasSun) {
      const u = passes.beams.uniforms;
      u.uDepth.value = picture.depthTexture;
      u.uBack.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
      camera.getWorldPosition(u.uEye.value);
      this.run(passes.beams, this.beams[0]);
      const b = passes.blur.uniforms;
      const [x, y] = step(this.beams[0]);
      for (const wider of [1, 2.2]) {
        b.uFrom.value = this.beams[0].texture;
        b.uStep.value.set(x * wider, 0);
        this.run(passes.blur, this.beams[1]);
        b.uFrom.value = this.beams[1].texture;
        b.uStep.value.set(0, y * wider);
        this.run(passes.blur, this.beams[0]);
      }
    } else this.run(passes.dark, this.beams[0]);

    if (this.look.bloom) {
      const u = passes.halve.uniforms;
      let from = picture;
      this.down.forEach((target, i) => {
        u.uFrom.value = from.texture;
        u.uStep.value.set(...step(from));
        u.uFirst.value = i ? 0 : 1;
        this.run(passes.halve, target);
        from = target;
      });
      // Back up again: each size adds its own ring to the glow.
      const d = passes.double.uniforms;
      for (let i = LEVELS - 2; i >= 0; i--) {
        d.uFrom.value = this.down[i + 1].texture;
        d.uOver.value = null;
        d.uStep.value.set(...step(this.down[i + 1]));
        this.sheet.material = passes.double;
        // The size below is added on top of what is already there.
        d.uOver.value = this.copy(this.down[i]);
        this.run(passes.double, this.down[i]);
      }
    }

    const lens = this.focus.blur > 0.001 && this.full.lens;
    if (lens) {
      const u = passes.lens.uniforms;
      u.uFrom.value = picture.texture;
      u.uDepth.value = picture.depthTexture;
      u.uStep.value.set(1.5 / this.wide, 1.5 / this.high).multiplyScalar(this.high / 900);
      u.uRange.value.set(camera.near, camera.far);
      u.uFocus.value.set(this.focus.at, this.focus.blur);
      this.run(passes.lens, this.soft[0]);
    }

    const u = passes.print.uniforms;
    u.uPicture.value = picture.texture;
    u.uBeams.value = this.beams[0].texture;
    u.uHaze.value = this.haze;
    u.uGlowing.value = this.look.bloom ? this.down[0].texture : this.beams[0].texture;
    u.uGlowPower.value = this.look.bloom ? 0.13 * this.glow : 0;
    u.uSoft.value = this.soft[0].texture;
    u.uLens.value = lens ? 1 : 0;
    u.uExposure.value = lighting.sky.exposure;
    u.uFade.value = this.fade;
    u.uLived.value = this.clean ? 0 : 1;
    u.uHeld.value = this.held * this.held * (3 - 2 * this.held);
    u.uPage.value.set(lighting.sky.ground.r, lighting.sky.ground.g, lighting.sky.ground.b);
    u.uView.value.set(this.wide, this.high);
    this.run(passes.print, to);
  }

  private readonly copies = new Map<WebGLRenderTarget, WebGLRenderTarget>();

  /** A picture cannot be read while it is written, so what is there already is kept beside it. */
  private copy(target: WebGLRenderTarget) {
    let kept = this.copies.get(target);
    if (!kept) this.copies.set(target, (kept = colourTarget()));
    if (kept.width !== target.width || kept.height !== target.height) kept.setSize(target.width, target.height);
    const { blur } = this.passes;
    const material = this.sheet.material;
    blur.uniforms.uFrom.value = target.texture;
    blur.uniforms.uStep.value.set(0, 0);
    this.run(blur, kept);
    this.sheet.material = material;
    return kept.texture;
  }

  dispose() {
    for (const target of [this.picture, this.mirror, ...this.beams, ...this.down, ...this.soft, ...this.kept, ...this.copies.values()]) target?.dispose();
    for (const material of Object.values(this.passes)) material.dispose();
    this.sheet.geometry.dispose();
  }
}
