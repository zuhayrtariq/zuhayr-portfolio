import type { CSSProperties, ReactNode } from "react";
import styles from "./slab.module.css";

export const k = (n: number) => `calc(var(--k) * ${n})`;

export type Vars = CSSProperties & Partial<Record<`--${string}`, string>>;

export interface SlabColors {
  top: string;
  south: string;
  west: string;
  /** The words along the front edge. */
  spine: string;
  /** The shadow that a slab above throws on this one. Left out when nothing is above it. */
  dark?: string;
}

/** A thick slab with something printed on top, and its name along the front edge. */
export const Slab = ({
  name,
  transform,
  colors,
  face,
  children,
}: {
  name: string;
  transform?: string;
  colors: SlabColors;
  face?: ReactNode;
  children?: ReactNode;
}) => (
  <div
    data-slab
    className={styles.slab}
    style={
      {
        "--top": colors.top,
        "--south": colors.south,
        "--west": colors.west,
        "--spine": colors.spine,
        transform,
      } as Vars
    }
  >
    <div className={styles.face}>
      {face}
      {colors.dark && <div className={styles.shade} style={{ background: colors.dark }} />}
    </div>
    <div className={styles.west} />
    <div className={styles.east} />
    <div className={styles.south}>
      <div className={styles.spine}>{name}</div>
    </div>
    {children}
  </div>
);

/** A box standing on a slab. Position and size are in hundredths of the slab's width. */
export const Block = ({
  x,
  y,
  w,
  h,
  tall,
  colors: [top, south, west, on],
  size = 3,
  children,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  tall: number;
  colors: [top: string, south: string, west: string, on: string];
  size?: number;
  children?: ReactNode;
}) => (
  <div
    className={styles.block}
    style={
      {
        left: k(x),
        top: k(y),
        width: k(w),
        height: k(h),
        transform: `translateZ(${k(tall)})`,
        "--tall": k(tall),
        "--top": top,
        "--south": south,
        "--west": west,
        "--on": on,
      } as Vars
    }
  >
    <div className={styles.face} style={{ fontSize: k(size) }}>
      {children}
    </div>
    <div className={styles.south} />
    <div className={styles.west} />
    <div className={styles.east} />
  </div>
);

/** A picture that covers the top of a slab. */
export const Print = ({ src, priority }: { src: string; priority?: boolean }) => (
  // eslint-disable-next-line @next/next/no-img-element -- drawn in 3D at its own size, and already compressed
  <img
    src={src}
    alt=""
    width={1600}
    height={1000}
    loading={priority ? "eager" : "lazy"}
    fetchPriority={priority ? "high" : "auto"}
    className={styles.photo}
  />
);

export const slabPhoto = styles.photo;
