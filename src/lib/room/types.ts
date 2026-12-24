import type { Pack } from "./pack";

export type Triple = [number, number, number];

/** What scripts/room/finish.py says about the room. */
export interface RoomAbout {
  prints: Record<string, [x: number, y: number, wide: number, high: number]>;
  printSize: Record<string, [wide: number, high: number]>;
  /** Runs of triangles that are drawn together: the group they belong to, how they are drawn, the first index, and how many. */
  big: [group: string, kind: "plain" | "floor" | "print", first: number, count: number][];
  small: [group: string, kind: "plain" | "glass", first: number, count: number, part: number][];
  smallParts: { first: number; count: number }[];
  ceiling: { first: number; count: number };
  screens: Record<string, { corner: Triple; right: Triple; up: Triple; front: Triple }>;
  moves: Record<string, { at: Triple; axis: Triple }>;
  palette: { name: string; color: string; rough: number; metal: number; sheet: number; scale: number; glow: number }[];
  map: [wide: number, high: number];
  fine: number;
  lights: Record<string, number>;
  grid: { low: Triple; high: Triple; count: Triple; lights: string[] };
  /** The squares of the floor that somebody can walk on. */
  walk: { cell: number; low: [x: number, z: number]; count: [wide: number, deep: number] };
  window: { wide: number; high: number; middle: number; sill: number; deep: number; arches: number[]; width: number; spring: number; rise: number };
  places: {
    desk: { x: number; z: number; top: number };
    chair: { x: number; z: number };
    door: { x: number; width: number; height: number };
    table: { x: number; z: number; high: number; radius: number };
    player: { x: number; y: number; z: number };
    shelf: { y: number; z: number; long: number; deep: number };
    seat: { z: number; long: number; deep: number; high: number };
    pendant: { x: number; y: number; z: number };
    sideboard: { x: number; z: number; long: number; deep: number; high: number };
    sign: { x: number; y: number; width: number };
    books: [thick: number, high: number, color: string][];
    frames: Record<string, [along: number, y: number, wide: number, high: number]>;
  };
  colours: Record<string, string>;
}

export type RoomPack = Pack<RoomAbout>;
