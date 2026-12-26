import { BufferAttribute, BufferGeometry, Color, Mesh, ShaderMaterial, type IUniform, type Vector3 } from "three";
import type { Cube } from "./lighting";

/** Shapes for the small things that are made on the page and not baked with the room. */

export interface Stuff {
  colour: string;
  rough: number;
  metal?: number;
}

/** Tells the room's material what a shape is made of. */
export const made = (geometry: BufferGeometry, { colour, rough, metal = 0 }: Stuff) => {
  const count = geometry.getAttribute("position").count;
  const { r, g, b } = new Color(colour);
  const [tint, stuff] = [new Float32Array(count * 3), new Float32Array(count * 4)];
  for (let i = 0; i < count; i++) {
    tint.set([r, g, b], i * 3);
    stuff.set([rough, metal, 0, 0], i * 4);
  }
  geometry.setAttribute("tint", new BufferAttribute(tint, 3));
  geometry.setAttribute("stuff", new BufferAttribute(stuff, 4));
  geometry.setAttribute("shade", new BufferAttribute(new Float32Array(count).fill(1), 1));
  return geometry;
};

/**
 * A shape turned on a lathe. Its outline goes from the axis outwards along the bottom, up the side and back to the axis:
 * each point is how far it is from the axis and how high. Two points at the same place make an edge.
 */
export const turned = (outline: [r: number, y: number][], steps: number) => {
  const rings = outline.length;
  const [place, normal, uv, index]: number[][] = [[], [], [], []];
  for (let i = 0; i < rings; i++) {
    const [r, y] = outline[i];
    const [before, after] = [outline[Math.max(0, i - 1)], outline[Math.min(rings - 1, i + 1)]];
    const [out, up] = [after[1] - before[1], before[0] - after[0]];
    const long = Math.hypot(out, up) || 1;
    for (let j = 0; j <= steps; j++) {
      const angle = (j / steps) * Math.PI * 2;
      const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
      place.push(r * sin, y, r * cos);
      normal.push((out / long) * sin, up / long, (out / long) * cos);
      uv.push(j / steps, i / (rings - 1));
      if (i === rings - 1 || j === steps) continue;
      const k = i * (steps + 1) + j;
      index.push(k, k + 1, k + steps + 1, k + 1, k + steps + 2, k + steps + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(place), 3));
  geometry.setAttribute("normal", new BufferAttribute(new Float32Array(normal), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  geometry.setIndex(index);
  return geometry;
};

/** Part of a circle as points of an outline: around a middle, from one angle to another. */
export const bend = (r: number, y: number, size: number, from: number, to: number, steps = 6): [number, number][] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const angle = from + ((to - from) * i) / steps;
    return [r + Math.cos(angle) * size, y + Math.sin(angle) * size];
  });

/** A soft shade on the wall or the shelf behind something that was not there when the light of the room was worked out. */
export const shadeBehind = (uniforms: Record<string, IUniform>, wide: number, high: number, dark: number) => {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0].map((value, i) => value * [wide, high, 0][i % 3] * 0.5)), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const mesh = new Mesh(
    geometry,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { ...uniforms, uDark: { value: dark } },
      // The dull mirror in the floor does without it.
      vertexShader: "varying vec2 vAt; uniform float uFlip; void main() { vAt = uv; gl_Position = uFlip < 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "varying vec2 vAt; uniform float uDark; void main() { float far = length(vAt); gl_FragColor = vec4(0.05, 0.015, 0.0, uDark * (1.0 - smoothstep(0.25, 1.0, far)) * (1.0 - smoothstep(0.25, 1.0, far))); }",
    }),
  );
  mesh.renderOrder = 1;
  return mesh;
};

/** The side that most of the light comes from. Light from above and from below says less about where the lamp or the window is. */
export const brightest = (light: Cube, out: Vector3) => {
  const from = (side: number) => 0.3 * light[side * 3] + 0.6 * light[side * 3 + 1] + 0.1 * light[side * 3 + 2];
  out.set(from(0) - from(1), 0.4 * (from(2) - from(3)), from(4) - from(5));
  if (out.lengthSq() < 1e-8) out.set(-1, 0, 0);
  return out.normalize();
};
