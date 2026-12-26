"use client";

import Film, { type Seconds } from "@/components/room/film";
import { SiteLink } from "@/components/site/audience";
import { useRef, useState, type ReactNode } from "react";
import evening from "../../../public/room/evening.webp";
import styles from "./room-preview.module.css";

interface Part extends Seconds {
  id: string;
  name: string;
  says: string;
}

/**
 * The film of the tour, with the parts of the tour under it, like the strip in the tour itself. A stroke of the brush goes
 * along with the film, and a part that is pointed at is the one that plays.
 */
const RoomPreview = ({ parts, children }: { parts: Part[]; children: ReactNode }) => {
  const strip = useRef<HTMLOListElement>(null);
  const [held, hold] = useState<Part>();
  const letGo = () => hold(undefined);

  const paint = (time: number) =>
    parts.forEach(({ from, to }, index) => {
      const share = time >= from && time < to ? (time - from) / (to - from) : 0;
      (strip.current!.children[index] as HTMLElement).style.setProperty("--done", share.toFixed(3));
    });

  return (
    <section id="tour" aria-labelledby="tour-title" className={styles.band}>
      <div className={styles.screen}>
        <Film
          still={evening}
          alt="Zuhayr’s room in 3D at sunset. Zuhayr and a visitor in a blue jacket stand between the window and the desk, and Muezza, a golden Persian cat, sits on the table in front."
          sizes="(min-width: 900px) 100vw, 160vw"
          part={held}
          onTime={paint}
        />
      </div>
      <div className={`shell ${styles.words}`}>
        <div className={styles.card}>{children}</div>
      </div>
      <div className={styles.strip}>
        <ol ref={strip} aria-label="Parts of the tour" className="shell">
          {parts.map((part) => (
            <li key={part.id}>
              <SiteLink href={`/room#${part.id}`} onPointerEnter={() => hold(part)} onPointerLeave={letGo} onFocus={() => hold(part)} onBlur={letGo}>
                <span className={styles.name}>
                  <span>{part.name}</span>
                </span>
                <span className={styles.says}>{part.says}</span>
              </SiteLink>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
};

export default RoomPreview;
