import { BufferAttribute, BufferGeometry } from "three";

/** One table of numbers in a pack, as scripts/room/pack.py wrote it. */
interface Table {
  kind: "u8" | "u16";
  rows: number;
  columns: number;
  at: number;
  /** Whether each number is stored as the difference to the one before it. */
  delta: boolean;
  low?: number[];
  high?: number[];
}

interface About {
  tables: Record<string, Table>;
}

/** Reads a file of meshes. The file is zipped on its own, so that it stays small whatever the server does. */
export class Pack<More = unknown> {
  readonly about: About & More;
  private readonly bytes: Uint8Array;

  constructor(data: ArrayBuffer) {
    const length = new DataView(data).getUint32(0, true);
    this.about = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, length)));
    this.bytes = new Uint8Array(data, 4 + length);
  }

  static async load<More>(href: string, signal?: AbortSignal) {
    const reply = await fetch(href, { signal });
    if (!reply.ok || !reply.body) throw new Error(`${href}: ${reply.status}`);
    const data = await new Response(reply.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
    return new Pack<More>(data);
  }

  has = (name: string) => name in this.about.tables;

  /** The whole numbers of a table, row by row. */
  whole(name: string) {
    const { kind, rows, columns, at, delta } = this.about.tables[name];
    const count = rows * columns;
    const out = kind === "u8" ? new Uint8Array(count) : new Uint16Array(count);
    const most = kind === "u8" ? 255 : 65535;
    for (let column = 0; column < columns; column++) {
      let last = 0;
      for (let row = 0; row < rows; row++) {
        const from = at + column * rows + row;
        const stored = kind === "u8" ? this.bytes[from] : this.bytes[from] | (this.bytes[from + count] << 8);
        last = delta ? (last + (stored & 1 ? -((stored + 1) >> 1) : stored >> 1)) & most : stored;
        out[row * columns + column] = last;
      }
    }
    return out;
  }

  /** A table as numbers in the range it was fitted into. */
  numbers(name: string) {
    const { kind, columns, low, high } = this.about.tables[name];
    const whole = this.whole(name);
    const out = new Float32Array(whole.length);
    const most = kind === "u8" ? 255 : 65535;
    for (let i = 0; i < whole.length; i++) {
      const column = i % columns;
      out[i] = low && high ? low[column] + (whole[i] / most) * (high[column] - low[column]) : whole[i];
    }
    return out;
  }

  /** The directions of a table, which stores the ball folded onto a square. */
  normals(name: string) {
    const flat = this.numbers(name);
    const out = new Float32Array((flat.length / 2) * 3);
    for (let i = 0, j = 0; i < flat.length; i += 2, j += 3) {
      let x = flat[i];
      let y = flat[i + 1];
      const z = 1 - Math.abs(x) - Math.abs(y);
      if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x >= 0 ? 1 : -1), (1 - Math.abs(x)) * (y >= 0 ? 1 : -1)];
      const long = Math.hypot(x, y, z);
      out[j] = x / long;
      out[j + 1] = y / long;
      out[j + 2] = z / long;
    }
    return out;
  }

  /** A mesh with its places, normals and triangles. */
  geometry(name: string) {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(this.numbers(`${name}/place`), 3));
    geometry.setAttribute("normal", new BufferAttribute(this.normals(`${name}/normal`), 3));
    geometry.setIndex(new BufferAttribute(this.whole(`${name}/face`), 1));
    return geometry;
  }

  /** A table as an attribute. Whole numbers stay as they are, others become fractions. */
  attribute(name: string) {
    const { columns, low } = this.about.tables[name];
    return new BufferAttribute(low ? this.numbers(name) : this.whole(name), columns);
  }
}
