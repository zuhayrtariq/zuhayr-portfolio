/*
 * Line drawings of solid things, seen from above at an angle.
 *
 * The part of Hairline's core (https://github.com/lucasmarkes/hairline) that this site's figure uses, written out in
 * TypeScript. Hairline is under the MIT licence, which asks for the following to be kept with it.
 *
 * MIT License
 *
 * Copyright (c) 2026 Lucas Marques
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

export type Point = [number, number];
type Solid = [number, number, number];

/** A point on the edge of a rounded shape, and the way that the edge faces there. */
interface Edge {
  u: number;
  v: number;
  nu: number;
  nv: number;
}

export interface Camera {
  az: number;
  /** The sine of how high it looks down from. */
  k: number;
  scale: number;
  x: number;
  y: number;
}

/** Where a point of the world lands in the drawing. z is up. */
export type Project = (x: number, y: number, z: number) => Point;

export const rad = (degrees: number) => (degrees * Math.PI) / 180;

const round = (n: number) => Math.round(n * 100) / 100;
const write = (points: Point[]) => `M${points.map(([x, y]) => `${round(x)} ${round(y)}`).join("L")}`;

export const poly = (points: Point[]) => `${write(points)}Z`;
export const open = (points: Point[]) => (points.length < 2 ? "" : write(points));

export const camera = (degrees: number, k: number, scale: number): Camera => ({ az: rad(degrees), k, scale, x: 0, y: 0 });

export const project = ({ az, k, scale, x: left, y: top }: Camera): Project => {
  const [c, s, up] = [Math.cos(az), Math.sin(az), Math.sqrt(1 - k * k)];
  return (x, y, z) => [left + scale * (x * c - y * s), top + scale * ((x * s + y * c) * k - z * up)];
};

/** Moves the camera so that these points are drawn around (x, y). */
export const fit = (cam: Camera, points: Solid[], x: number, y: number) => {
  const drawn = points.map((point) => project({ ...cam, x: 0, y: 0 })(...point));
  const middle = (axis: 0 | 1) => {
    const values = drawn.map((point) => point[axis]);
    return (Math.min(...values) + Math.max(...values)) / 2;
  };
  return { ...cam, x: x - middle(0), y: y - middle(1) };
};

/** A rectangle with round corners. */
export const roundRect = (u0: number, v0: number, u1: number, v1: number, radius: number, steps = 4): Edge[] => {
  const r = Math.max(0, Math.min(radius, (u1 - u0) / 2, (v1 - v0) / 2));
  const corners = [
    [u1 - r, v1 - r, 0],
    [u0 + r, v1 - r, 90],
    [u0 + r, v0 + r, 180],
    [u1 - r, v0 + r, 270],
  ];
  return corners.flatMap(([u, v, from]) =>
    Array.from({ length: steps + 1 }, (_, step) => {
      const angle = rad(from + (90 * step) / steps);
      const [nu, nv] = [Math.cos(angle), Math.sin(angle)];
      return { u: u + r * nu, v: v + r * nv, nu, nv };
    })
  );
};

/** The outline around a set of points. */
export const hull = (points: Point[]) => {
  const sorted = points.toSorted((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o: Point, a: Point, b: Point) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const side = (from: Point[]) => {
    const line: Point[] = [];
    for (const point of from) {
      while (line.length > 1 && turn(line[line.length - 2], line[line.length - 1], point) <= 0) line.pop();
      line.push(point);
    }
    return line.slice(0, -1);
  };
  return [...side(sorted), ...side(sorted.toReversed())];
};

export const ringAt = (at: Project, ring: Edge[], z: number) => ring.map(({ u, v }) => at(u, v, z));

/** The unbroken part of a ring that faces the camera. */
const facing = (ring: Edge[], { az }: Camera) => {
  const seen = ({ nu, nv }: Edge) => nu * Math.sin(az) + nv * Math.cos(az) >= -1e-6;
  const start = ring.findIndex((edge, index) => seen(edge) && !seen(ring.at(index - 1)!));
  const turned = [...ring.slice(start), ...ring.slice(0, start)];
  const end = turned.findIndex((edge) => !seen(edge));
  return turned.slice(0, end);
};

/** A rounded block that stands from z0 to z1: its outline, and the fold along its nearest edge, `bevel` in from it. */
export const block = (cam: Camera, [u0, v0, u1, v1]: [number, number, number, number], radius: number, bevel: number, z0: number, z1: number) => {
  const at = project(cam);
  const ring = roundRect(u0, v0, u1, v1, radius);
  const inner = roundRect(u0 + bevel, v0 + bevel, u1 - bevel, v1 - bevel, Math.max(0.3, radius - bevel));
  return { outline: poly(hull([...ringAt(at, ring, z1), ...ringAt(at, ring, z0)])), fold: open(ringAt(at, facing(inner, cam), z1)) };
};
