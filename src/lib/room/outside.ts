import { BackSide, Color, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from "three";
import { common } from "./glsl";
import type { Lighting } from "./lighting";
import type { RoomAbout } from "./types";

/** What the window looks out on: Karachi, with the white dome of the Mazar-e-Quaid, the Arabian Sea behind it, and the lights of the city at night. */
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

        // The Arabian Sea: pale at the horizon, darker towards the shore, with small waves that the light runs along.
        float level = 0.15;
        float sea = below(y, level, soft);
        float near = clamp((level - y) / 0.13, 0.0, 1.0);
        vec3 water = mix(mix(uHills[0], uSky[2], 0.55), mix(uHills[0], uSky[1], 0.2) * 0.86, sqrt(near));
        float swell = noise(y * mix(900.0, 330.0, near) + 5.0 * noise(x * 6.0) + 1.6 * noise(x * 27.0 + uTime * 0.05) - uTime * 0.25);
        water *= 0.96 + 0.08 * swell;
        water += (uSunLight * 0.045 + uSky[2] * 0.16) * smoothstep(0.55, 0.95, swell) * exp(-pow((x + 0.05) / 0.22, 2.0)) * (0.4 + 0.6 * noise(x * 90.0 + y * 200.0));
        c = mix(c, water, sea);
        // Two ships that wait for the harbour, and their lamps at night.
        for (int i = 0; i < 2; i++) {
          vec2 q = vec2(x - (i == 0 ? 0.02 : 0.46) - uTime * (i == 0 ? 0.00022 : -0.00016), y - level + 0.004) / (i == 0 ? 1.0 : 0.72);
          float hull = step(abs(q.x), 0.034 + q.y * 0.5) * step(0.0, q.y) * step(q.y, 0.0085);
          hull = max(hull, step(abs(q.x + 0.02), 0.007) * step(0.0, q.y) * step(q.y, 0.022));
          c = mix(c, mix(uHills[1], uHills[0], 0.35) * 0.8, hull);
          c += uCity * vec3(1.0, 0.75, 0.4) * smoothstep(0.005, 0.001, length(q - vec2(-0.02, 0.025)));
        }

        // The towers of the city along the shore, on both sides of the dome, with some windows lit in the evening.
        float lot = floor(x * 21.0);
        float beside = smoothstep(0.2, 0.36, abs((lot + 0.5) / 21.0 + 0.24));
        float tall = 0.055 + (0.02 + 0.17 * pow(hash(vec2(lot, 3.0)), 2.2)) * beside;
        float wall_ = step(abs(fract(x * 21.0) - 0.5), 0.3 + 0.18 * hash(vec2(lot, 8.0))) * below(y, tall, soft);
        vec3 tower = mix(mix(uHills[0], uSky[2], 0.5), uHills[1], 0.12 + 0.3 * hash(vec2(lot, 5.0)));
        tower *= fract(x * 21.0) > 0.55 ? 0.86 : 1.0;
        vec2 pane = floor(vec2(x * 168.0, y * 130.0));
        vec2 inPane = abs(fract(vec2(x * 168.0, y * 130.0)) - 0.5);
        float glass_ = step(inPane.x, 0.28) * step(inPane.y, 0.26);
        tower *= 1.0 - 0.07 * (1.0 - uCity) * step(0.5, fract(y * 65.0));
        tower += glass_ * step(0.62, hash(pane + 2.0)) * uCity * vec3(1.0, 0.72, 0.38) * 0.7;
        c = mix(c, tower, wall_);

        // The Mazar-e-Quaid: walls that lean inwards, a pointed arch and a white dome, on a wide terrace.
        vec2 m = vec2(x + 0.24, y - 0.03) / 0.95;
        float s = soft / 0.95;
        float ax = abs(m.x);
        float body = step(ax, 0.098 - 0.17 * m.y) * below(m.y, 0.108, s) * step(-0.03, m.y);
        float dome = 1.0 - smoothstep(0.066 - s, 0.066 + s, length(vec2(m.x, max(0.0, m.y - 0.112) * 0.92)));
        dome *= step(0.106, m.y);
        float terrace = step(ax, 0.185 - m.y * 0.6) * below(m.y, 0.014, s) * step(-0.05, m.y);
        float arch = step(ax, 0.032 * sqrt(clamp((0.086 - m.y) / 0.03, 0.0, 1.0))) * step(0.014, m.y) * step(m.y, 0.086);
        vec3 stone = mix(vec3(0.98, 0.95, 0.9) * (uSky[1] * 0.8 + uSky[2] * 0.4), vec3(1.0, 0.86, 0.6) * 0.78, uCity * 0.9);
        // The side that looks away from the sun, and the line under the dome.
        vec3 lit_ = stone * mix(1.0, 0.8, dome * smoothstep(-0.01, 0.06, m.x) + body * step(0.052, m.x));
        lit_ *= 1.0 - 0.14 * step(abs(m.y - 0.108), 0.0035) * step(ax, 0.082);
        c = mix(c, stone * 0.9, terrace);
        c = mix(c, lit_, max(body, dome));
        c = mix(c, mix(stone * 0.34, vec3(1.0, 0.68, 0.3) * 0.85, uCity), arch);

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
        float house = step(0.62, hash(plot + 31.0)) * step(abs(in_.x), 0.3) * step(abs(in_.y), 0.22) * (1.0 - smoothstep(0.25, 0.6, depth_));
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
