import { AdditiveBlending, BufferAttribute, BufferGeometry, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Points, ShaderMaterial, Vector3, type IUniform } from "three";
import { common, shine, sunIn } from "./glsl";
import { random } from "./numbers";

/** How many specks of dust there are, and the part of the room that the sun shines into. */
const SPECKS = 520;
const LOW = new Vector3(-2.85, 0.08, -2.15);
const SIZE = new Vector3(3.9, 2.35, 3.5);

/** What is hot: the visitor's tea and the mug on the desk. The last number is how wide the steam is. */
const HOT = [
  [-1.92, 0.548, 0.5, 0.05],
  [-0.912, 0.815, -1.877, 0.062],
];

/** Dust that drifts through the sunbeams. Where there is no sun, nobody sees it. */
const dust = (uniforms: Record<string, IUniform>) => {
  const next = random(11);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(Float32Array.from({ length: SPECKS * 3 }, next), 3));
  geometry.setAttribute("own", new BufferAttribute(Float32Array.from({ length: SPECKS * 2 }, next), 2));
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { ...uniforms, uLow: { value: LOW }, uSize: { value: SIZE } },
    vertexShader: /* glsl */ `
      attribute vec2 own;
      uniform float uTime;
      uniform vec2 uView;
      uniform vec3 uLow;
      uniform vec3 uSize;
      varying vec3 vLight;
      ${common}
      ${sunIn}
      void main() {
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        gl_PointSize = 1.0;
        vLight = vec3(0.0);
        // The dull mirror in the floor is too dull for dust.
        if (uFlip < 0.0 || uSun.r < 0.001) return;
        float t = uTime * mix(0.6, 1.4, own.x);
        vec3 p = uLow + uSize * fract(position + vec3(0.0021, -0.0016, 0.0013) * t);
        p += vec3(sin(t * 0.31 + own.y * 40.0), sin(t * 0.23 + own.x * 50.0), cos(t * 0.27 + own.y * 60.0)) * 0.07;
        float open_ = throughWindow(p, 2.0);
        if (open_ < 0.02) return;
        vec4 s = uShadeMatrix * vec4(p, 1.0);
        vec3 at = s.xyz * 0.5 + 0.5;
        open_ *= min(texture(uShadeStill, vec3(at.xy, at.z - 0.002)), texture(uShadePeople, vec3(at.xy, at.z - 0.002)));
        if (open_ < 0.02) return;
        vec4 world = modelMatrix * vec4(p, 1.0);
        vec3 to = world.xyz - cameraPosition;
        float far = length(to);
        gl_Position = projectionMatrix * viewMatrix * world;
        // Close to the camera a speck is out of focus: large and faint. On a tall window the room is small, and so is the dust.
        float lens = uView.y * projectionMatrix[1][1] * 0.5;
        float least = uView.y / 540.0 * min(1.0, 0.9 * projectionMatrix[1][1] / projectionMatrix[0][0]);
        float wide = max(mix(0.0011, 0.0024, own.y) * lens / far, least) + lens * 0.0075 * smoothstep(1.5, 0.3, far);
        gl_PointSize = min(wide, uView.y * 0.06);
        float sharp = least / gl_PointSize;
        // Dust shines most against the sun.
        float against = 0.35 + 0.65 * pow(max(dot(to / far, -uWay), 0.0), 2.0);
        float turning = 0.55 + 0.45 * sin(t * (0.9 + own.x) + own.y * 90.0);
        vLight = uSun * open_ * against * turning * min(1.0, sharp * sharp * 2.5) * 16.0 * smoothstep(0.12, 0.4, far);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vLight;
      void main() {
        float far = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(vLight * smoothstep(1.0, 0.55, far), 1.0);
      }
    `,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 4;
  return points;
};

/** Steam: a thin sheet over everything hot, which always turns to the camera. Each hot thing is a place in the room, and how wide its steam is. */
export const steam = (uniforms: Record<string, IUniform>, hot = HOT) => {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute("spot", new InstancedBufferAttribute(new Float32Array(hot.flat()), 4));
  geometry.instanceCount = hot.length;
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec4 spot;
      varying vec2 vAt;
      varying float vSeed;
      varying vec3 vLight;
      ${common}
      ${sunIn}
      ${shine}
      void main() {
        vAt = position.xy;
        vSeed = spot.x * 7.3 + spot.z * 3.1;
        vec3 middle = (modelMatrix * vec4(spot.xyz, 1.0)).xyz;
        vec3 to = cameraPosition - middle;
        vec3 side = normalize(vec3(to.z, 0.0, -to.x));
        vec3 p = spot.xyz + side * position.x * spot.w + vec3(0.0, position.y * spot.w * 3.6, 0.0);
        // It is lit by the room, and by the sun if it stands in it.
        vec3 inSun = uSun.r > 0.001 ? uSun * throughWindow(spot.xyz + vec3(0.0, 0.07, 0.0), 3.0) : vec3(0.0);
        vLight = roomTowards(vec3(0.0, 1.0, 0.0)) * 0.9 + inSun * 0.12;
        gl_Position = uFlip < 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vAt;
      varying float vSeed;
      varying vec3 vLight;
      uniform float uTime;
      ${common}
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0)), f.x), f.y);
      }
      void main() {
        float y = vAt.y;
        float t = uTime * 0.42;
        // The higher it gets, the further it sways and the thinner it is.
        float x = vAt.x + (noise(vec2(y * 2.1 - t, vSeed)) - 0.5) * 1.1 * y + (noise(vec2(y * 5.3 - t * 1.7, vSeed + 9.0)) - 0.5) * 0.4 * y;
        float wide = mix(0.3, 0.62, y);
        float body = exp(-x * x / (wide * wide) * 2.6);
        float threads = noise(vec2(x / wide * 1.5 + vSeed, y * 2.6 - t * 1.5)) * 0.62 + noise(vec2(x / wide * 3.4 - vSeed, y * 5.0 - t * 2.4)) * 0.38;
        float there = body * smoothstep(0.34, 0.78, threads) * smoothstep(0.0, 0.12, y) * (1.0 - y) * (1.0 - y) * smoothstep(1.0, 0.8, abs(vAt.x));
        gl_FragColor = vec4(vLight * there, 1.0);
      }
    `,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
};

/** What moves in the air of the room by itself. */
export const air = (uniforms: Record<string, IUniform>) => new Group().add(dust(uniforms), steam(uniforms));
