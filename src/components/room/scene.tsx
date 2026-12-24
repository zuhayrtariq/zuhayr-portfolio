import { SiteLink } from "@/components/site/audience";
import type { StopId } from "@/constants/tour";
import { secondsOf } from "@/constants/trailer";
import type { StaticImageData } from "next/image";
import type { ReactNode } from "react";
import Film from "./film";
import styles from "./scene.module.css";

interface SceneProps {
  /** The part of the tour that is shown and led to. Without it, that is the whole tour. */
  part?: StopId;
  still: StaticImageData;
  alt: string;
  sizes: string;
  /** What the link says. */
  children: ReactNode;
  className?: string;
}

/** A window on the 3D tour: the film of one part of it, and the way to that part. */
const Scene = ({ part, still, alt, sizes, children, className = "" }: SceneProps) => (
  <div className={`${styles.scene} ${className}`}>
    <Film still={still} alt={alt} sizes={sizes} part={part && secondsOf(part)} />
    <SiteLink href={part ? `/room#${part}` : "/room"} className={styles.way}>
      <span>{children}</span>
    </SiteLink>
  </div>
);

export default Scene;
