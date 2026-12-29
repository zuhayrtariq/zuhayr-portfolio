import { Color, Mesh, PlaneGeometry, ShaderMaterial, Vector3, Vector4, type IUniform, type PointLight } from "three";
import { SPOTS } from "@/lib/room/glsl";
import type { Cube } from "@/lib/room/lighting";
import { clamp, mix } from "@/lib/room/numbers";
import { DESK_COLOURS } from "./colours";
import { FLOOR } from "./room";
import { SUN, type createStudio } from "./studio";

// What Zuhayr and Muezza share in the room on the home page: the light that falls on them, and the shadows they throw.

/** Both are measured in metres, and this room in tenths of a metre. */
export const SIZE = 10;
/** The top of the rug, which they walk on. */
export const GROUND = FLOOR + 0.04;

const TO_SUN = SUN.clone().normalize();
/** How strong the sun is by day (see createLights). */
export const DAY = 1.7;
const SIDES = [new Vector3(1, 0, 0), new Vector3(-1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, -1, 0), new Vector3(0, 0, 1), new Vector3(0, 0, -1)];

/** The light that comes from the surroundings of the desk (see createStudio) towards each of the six sides, as a white wall there would show it. */
const surroundings = () => {
  const [above, below] = [new Color(DESK_COLOURS.above), new Color(DESK_COLOURS.below)];
  const windows = [
    { way: new Vector3(-16, 16, 10).normalize(), strength: 0.7 },
    { way: new Vector3(20, 8, 6).normalize(), strength: 0.27 },
  ];
  return SIDES.map((side) => {
    const sky = below.clone().lerp(above, side.y > 0 ? 0.93 : side.y < 0 ? 0.05 : 0.4);
    const white = windows.reduce((sum, { way, strength }) => sum + strength * Math.max(0, way.dot(side)), 0);
    return sky.add(new Color(white, white, white));
  });
};

export type Studio = Pick<ReturnType<typeof createStudio>, "scene" | "sun" | "sky">;

/** How much more of the light somebody needs than what stands around them, of the sun and in the dark. */
export interface Gain {
  sun: number;
  dark: number;
}

/** What lights them: the same lights as the rest of the room. */
export class HomeLight {
  readonly uniforms: Record<string, IUniform> & { uSun: IUniform<Vector3>; uSpot: IUniform<Vector4[]>; uSpotLight: IUniform<Vector3[]>; uRoom: IUniform<Vector3[]> } = {
    uFlip: { value: 1 },
    uWay: { value: TO_SUN.clone().negate() },
    uSun: { value: new Vector3() },
    uSpot: { value: Array.from({ length: SPOTS }, () => new Vector4()) },
    uSpotLight: { value: Array.from({ length: SPOTS }, () => new Vector3()) },
    uRoom: { value: Array.from({ length: 6 }, () => new Vector3()) },
  };
  private readonly around = surroundings();
  private readonly to = new Vector3();

  constructor(
    private readonly studio: Studio,
    private readonly lamps: PointLight[],
    private readonly gain: Gain
  ) {}

  cubeAt(x: number, y: number, z: number, out: Cube) {
    const { scene, sky, sun } = this.studio;
    const { uSun, uSpot, uSpotLight, uRoom } = this.uniforms;
    const more = mix(1, this.gain.dark, clamp(1 - sun.intensity / DAY));
    uSun.value.setFromColor(sun.color).multiplyScalar((sun.intensity / Math.PI) * this.gain.sun);
    const all = scene.environmentIntensity * more;
    const from = (sky.intensity / Math.PI) * more;
    SIDES.forEach((side, i) => {
      const { r, g, b } = this.around[i];
      const up = side.y * 0.5 + 0.5;
      const { color, groundColor } = sky;
      out[i * 3] = r * all + from * (color.r * up + groundColor.r * (1 - up));
      out[i * 3 + 1] = g * all + from * (color.g * up + groundColor.g * (1 - up));
      out[i * 3 + 2] = b * all + from * (color.b * up + groundColor.b * (1 - up));
      uRoom.value[i].fromArray(out, i * 3);
    });
    this.lamps.forEach((lamp, k) => {
      const to = lamp.getWorldPosition(this.to);
      uSpot.value[k].set(to.x, to.y, to.z, 1);
      to.x -= x;
      to.y -= y;
      to.z -= z;
      const far = to.length();
      // As three.js lets the light of a lamp fall off.
      const end = lamp.distance ? clamp(1 - (far / lamp.distance) ** 4) ** 2 : 1;
      const strength = (lamp.intensity * end) / far ** lamp.decay / Math.PI;
      uSpotLight.value[k].setFromColor(lamp.color).multiplyScalar(strength * far * far);
      SIDES.forEach((side, i) => {
        const falls = (strength * Math.max(0, side.dot(to))) / far;
        out[i * 3] += lamp.color.r * falls;
        out[i * 3 + 1] += lamp.color.g * falls;
        out[i * 3 + 2] += lamp.color.b * falls;
      });
    });
    return out;
  }
}

/** How many balls stand in for one of them when they throw a shadow. */
export const BALLS = 14;

/** The shadow of one of them, on the floor and on the chair: soft, like the ones that were drawn ahead of time for everything that stands still. */
export const createShade = (balls: Vector4[], lamp: PointLight) => {
  const shared = {
    uBall: { value: balls },
    uToSun: { value: TO_SUN },
    uLamp: { value: new Vector3() },
    /** How strong the shadow of the sun is, that of the lamp, and the shade right under her. */
    uStrong: { value: new Vector3() },
    uTint: { value: new Color(DESK_COLOURS.shadow) },
  };
  /** A piece of ground that takes the shadow, which ends `reach` away from its middle. */
  const ground = (reach: number) => {
    const plane = new Mesh(
      new PlaneGeometry(2 * reach, 2 * reach).rotateX(-Math.PI / 2),
      new ShaderMaterial({
        uniforms: { ...shared, uReach: { value: reach } },
        transparent: true,
        depthWrite: false,
        vertexShader: /* glsl */ `
          varying vec3 vPlace;
          varying vec2 vOut;
          void main() {
            vOut = position.xz;
            vPlace = (modelMatrix * vec4(position, 1.0)).xyz;
            gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec3 vPlace;
          varying vec2 vOut;
          uniform vec4 uBall[${BALLS}];
          uniform vec3 uToSun;
          uniform vec3 uLamp;
          uniform vec3 uStrong;
          uniform vec3 uTint;
          uniform float uReach;
          /** How much light passes a ball. Further from the ground its shadow is softer. */
          float passes(vec4 ball, vec3 way, float size) {
            vec3 to = ball.xyz - vPlace;
            float far = max(dot(to, way), 0.0);
            float off = length(to - way * far);
            float soft = ball.w * 0.4 + far * size;
            return smoothstep(ball.w - soft, ball.w + soft, off);
          }
          void main() {
            vec3 toLamp = normalize(uLamp - vPlace);
            vec3 open_ = vec3(1.0);
            for (int i = 0; i < ${BALLS}; i++) {
              if (uBall[i].w <= 0.0) continue;
              vec3 to = uBall[i].xyz - vPlace;
              float d2 = dot(to, to);
              open_.x = min(open_.x, passes(uBall[i], uToSun, 0.16));
              open_.y = min(open_.y, passes(uBall[i], toLamp, 0.1));
              open_.z *= 1.0 - max(to.y, 0.0) / sqrt(d2) * pow(min(uBall[i].w * uBall[i].w / d2, 1.0), 1.25);
            }
            vec3 light = 1.0 - uStrong * (1.0 - open_);
            float inside = 1.0 - smoothstep(uReach * 0.72, uReach, length(vOut));
            gl_FragColor = vec4(uTint, (1.0 - light.x * light.y * light.z) * inside);
            #include <colorspace_fragment>
          }
        `,
      })
    );
    plane.raycast = () => {};
    return plane;
  };
  const [floor, seat] = [ground(11), ground(2.3)];
  floor.position.y = GROUND + 0.02;
  return {
    planes: [floor, seat],
    /** `onSeat` is whether they are on the chair itself, which then takes a shadow too. */
    update: ({ x, z, ground: high }: { x: number; z: number; ground: number }, sun: number, onSeat = high > 0.4) => {
      floor.position.setX(x * SIZE).setZ(z * SIZE);
      seat.visible = onSeat;
      seat.position.set(x * SIZE, GROUND + high * SIZE + 0.03, z * SIZE);
      lamp.getWorldPosition(shared.uLamp.value);
      shared.uStrong.value.set(0.62 * sun, clamp(lamp.intensity / 62) * (1 - sun) * 0.6, 0.75);
    },
  };
};
