import { BackSide, Color, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from "three";
import { common } from "./glsl";
import type { Lighting } from "./lighting";
import type { RoomAbout } from "./types";

/** What the window looks out on: the Margalla Hills, the Faisal Mosque in front of them, and the lights of Islamabad at night. */
export const outside = (about: RoomAbout, lighting: Lighting) => {
  const { window: opening } = about;
  const own = {
    uSky: { value: [new Color(), new Color(), new Color()] },
    uHills: { value: [new Color(), new Color()] },
    uCity: { value: 0 },
    uStars: { value: 0 },
    uSunWay: { value: new Vector3() },
    uSunLight: { value: new Vector3() },
    uMiddle: { value: new Vector3(-3, opening.sill + 0.78, opening.middle) },
    uTime: lighting.uniforms.uTime,
    uFlip: lighting.uniforms.uFlip,
  };
  const material = new ShaderMaterial({
    side: BackSide,
    uniforms: own,
    vertexShader: "varying vec3 vPlace; uniform float uFlip; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vPlace = w.xyz * vec3(1.0, uFlip, 1.0); gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: /* glsl */ `
      varying vec3 vPlace;
      uniform vec3 uSky[3];
      uniform vec3 uHills[2];
      uniform float uCity;
      uniform float uStars;
      uniform vec3 uSunWay;
      uniform vec3 uSunLight;
      uniform float uTime;
      uniform vec3 uMiddle;
      ${common}
      float noise(float x) { float i = floor(x); float f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash(vec2(i, 7.0)), hash(vec2(i + 1.0, 7.0)), f); }
      float ridge(float x) { return noise(x * 2.1) * 0.5 + noise(x * 5.3 + 3.0) * 0.27 + noise(x * 12.7 + 8.0) * 0.13 + noise(x * 31.0) * 0.06; }
      float below(float y, float line, float soft) { return 1.0 - smoothstep(line - soft, line + soft, y); }

      void main() {
        // From far away or from above one would only see the ground, so the view never moves by more than a few steps.
        vec3 eye = EYE - uMiddle;
        eye *= min(1.0, 2.6 / length(eye));
        eye.y = clamp(eye.y, -0.45, 0.3);
        vec3 d = normalize(vPlace - uMiddle - eye);
        // The place in the view: across, and up from the horizon, which lies in the clear part of the window.
        float x = d.z / max(-d.x, 0.05);
        float y = d.y / max(-d.x, 0.05) + 0.21;
        float soft = fwidth(y) * 0.8 + 0.0015;
        vec3 c = mix(uSky[2], uSky[1], smoothstep(0.06, 0.38, y));
        c = mix(c, uSky[0], smoothstep(0.3, 1.0, y));
        // The sun itself stands above the view, but its glow does not.
        float glow = pow(max(dot(d, -uSunWay), 0.0), 5.0);
        c += uSunLight * glow * 0.05;
        // Thin clouds.
        float cloud = noise(x * 3.0 + y * 5.0 + uTime * 0.004) * noise(x * 7.0 - y * 14.0 + 11.0) * smoothstep(0.2, 0.36, y) * smoothstep(0.8, 0.45, y);
        c += (uSky[2] * 0.6 + uSunLight * 0.03) * cloud * 0.5;
        // Stars.
        vec2 cell = floor(vec2(x, y) * 60.0);
        float star = step(0.985, hash(cell)) * smoothstep(0.35, 0.05, length(fract(vec2(x, y) * 60.0) - 0.5 - 0.25 * (vec2(hash(cell + 3.0), hash(cell + 9.0)) - 0.5)));
        c += uStars * star * smoothstep(0.24, 0.5, y) * (0.5 + 0.5 * sin(uTime * (1.0 + 2.0 * hash(cell + 1.0)) + 20.0 * hash(cell))) * 0.9;

        // Two rows of hills, paler the further away they are, with folds where the light does not reach.
        float far = 0.15 + 0.13 * ridge(x * 0.9 + 4.0);
        float mid = 0.075 + 0.125 * ridge(x * 1.2 + 21.0);
        float fold = noise(x * 26.0 + (far - y) * 60.0) * 0.6 + noise(x * 61.0 - (far - y) * 90.0) * 0.4;
        c = mix(c, mix(uHills[0], uSky[2], 0.42) * (0.93 + 0.12 * fold), below(y, far, soft));
        fold = noise(x * 19.0 - (mid - y) * 75.0 + 5.0) * 0.6 + noise(x * 47.0 + (mid - y) * 120.0) * 0.4;
        c = mix(c, mix(uHills[0], uHills[1], 0.45) * (0.82 + 0.34 * fold), below(y, mid, soft));

        // The mosque: a tent of concrete between four thin minarets.
        vec2 m = vec2(x - 0.1, y - 0.03) / 0.66;
        float s = soft / 0.66;
        float ax = abs(m.x);
        float tent = below(m.y, 0.122 * (1.0 - ax / 0.108), s) * step(ax, 0.108);
        tent = max(tent, below(m.y, 0.068 * (1.0 - abs(ax - 0.078) / 0.072), s) * step(abs(ax - 0.078), 0.072));
        tent *= step(-0.02, m.y);
        float tower = 0.0;
        for (int i = 0; i < 2; i++) {
          float at = i == 0 ? 0.158 : 0.124;
          float tall = i == 0 ? 0.245 : 0.215;
          float w = 0.0052 * (m.y > tall * 0.86 ? max(0.0, (tall - m.y) / (tall * 0.14)) : 1.0);
          tower = max(tower, (1.0 - smoothstep(w - s * 0.4, w + s, abs(ax - at))) * step(m.y, tall) * step(-0.02, m.y));
        }
        vec3 stone = mix(vec3(0.98, 0.95, 0.9) * (uSky[1] * 0.8 + uSky[2] * 0.4), vec3(1.0, 0.86, 0.6) * 0.72, uCity * 0.9);
        // The folds of the tent: one half of each looks away from the sun.
        float side_ = ax < 0.04 ? step(0.0, m.x) : step(0.078, ax) * step(0.0, m.x) + step(ax, 0.078) * step(m.x, 0.0);
        stone *= mix(1.0, 0.8, side_ * (1.0 - tower));
        c = mix(c, stone, max(tent, tower));

        // The city: white houses between trees by day, lights at night.
        float edge = 0.045 + 0.018 * ridge(x * 3.0 + 53.0);
        float down = below(y, edge, soft);
        float depth_ = clamp((edge - y) / 0.5, 0.0, 1.0);
        vec2 grove = vec2(x, y * 1.7) * mix(44.0, 15.0, sqrt(depth_));
        vec2 g = floor(grove);
        float crown = 0.0;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
          vec2 o = vec2(i, j);
          vec2 q = fract(grove) - o - 0.5 - 0.5 * (vec2(hash(g + o), hash(g + o + 17.0)) - 0.5);
          crown = max(crown, (0.62 - length(q)) * (0.6 + 0.4 * hash(g + o + 4.0)) + q.y * 0.18);
        }
        vec3 green = uHills[1] * (0.45 + 1.5 * clamp(crown, 0.0, 1.0)) * mix(1.15, 0.85, depth_);
        green = mix(green, mix(uHills[0], uSky[2], 0.3), (1.0 - depth_) * (1.0 - depth_) * 0.3);
        vec2 street = vec2(x, y) * vec2(30.0, 52.0);
        vec2 plot = floor(street);
        vec2 in_ = fract(street) - 0.5;
        float house = step(0.74, hash(plot + 31.0)) * step(abs(in_.x), 0.3) * step(abs(in_.y), 0.22) * (1.0 - smoothstep(0.25, 0.6, depth_));
        green = mix(green, (uSky[2] * 0.7 + uSky[1] * 0.25) * (in_.y > 0.1 ? 0.75 : 1.0), house * (1.0 - uCity) * 0.8);
        c = mix(c, green, down);
        // Lamps stand along the roads, and windows are lit here and there.
        vec2 block = vec2(x, y) * vec2(74.0, 128.0) * mix(1.25, 0.6, depth_);
        vec2 id = floor(block);
        float busy = noise(id.x * 0.13 + id.y * 0.31) * noise(id.y * 0.23 + 9.0);
        float on = step(0.9 - 0.42 * busy, hash(id + 5.0));
        vec2 lampAt = fract(block) - 0.5 - 0.5 * (vec2(hash(id + 11.0), hash(id + 13.0)) - 0.5);
        float spark = smoothstep(0.2, 0.05, length(lampAt)) + 0.25 * smoothstep(0.5, 0.0, length(lampAt));
        float road = smoothstep(0.012, 0.0, abs(y - (0.012 - 0.34 * abs(x + 0.55)))) + smoothstep(0.01, 0.0, abs(y - (-0.05 - 0.22 * abs(x - 0.75))));
        float beads = road * smoothstep(0.35, 0.1, abs(fract(x * 46.0) - 0.5));
        vec3 lamp = mix(vec3(1.0, 0.66, 0.32), vec3(0.95, 0.9, 0.8), step(0.75, hash(id + 2.0)));
        c += down * (on * spark * lamp * (0.6 + 0.4 * sin(uTime * 1.3 + 40.0 * hash(id))) * 1.1 + beads * vec3(1.0, 0.62, 0.28) * 0.9) * uCity;
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  });
  const sheet = new Mesh(new PlaneGeometry(3.7, 2.3), material);
  sheet.rotation.y = -Math.PI / 2;
  sheet.position.set(-3 - opening.deep - 0.32, opening.sill + 0.6, opening.middle);
  sheet.updateMatrixWorld();
  return {
    mesh: sheet,
    update() {
      const { sky } = lighting;
      own.uSky.value.forEach((color, i) => color.copy(sky.sky[i]));
      own.uHills.value.forEach((color, i) => color.copy(sky.hills[i]));
      own.uCity.value = sky.city;
      own.uStars.value = sky.stars;
      own.uSunWay.value.copy(sky.way);
      own.uSunLight.value.set(sky.sun.r, sky.sun.g, sky.sun.b);
    },
  };
};
