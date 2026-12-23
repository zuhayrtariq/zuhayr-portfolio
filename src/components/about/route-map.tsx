import { MOVES, PARIS, PLACES, type Place } from "@/constants/places";
import { Clock } from "@/components/home/local-time";
import type { CSSProperties } from "react";
import styles from "./route-map.module.css";

/** A line between two places that bows to one side, so that the way there and the way back are two lines. */
const line = (from: Place, to: Place) => {
  const bow = 0.14;
  const x = (from.x + to.x) / 2 + (to.y - from.y) * bow;
  const y = (from.y + to.y) / 2 - (to.x - from.x) * bow;
  return `M${from.x} ${from.y}Q${x.toFixed(0)} ${y.toFixed(0)} ${to.x} ${to.y}`;
};

/** Karachi, Istanbul, Karachi again and Islamabad, drawn on a map. A line from Paris runs down to the photo under it. */
const RouteMap = () => (
  <div className={styles.map}>
    <div className={styles.sheet}>
      <div aria-hidden="true" className={styles.land} />
      <svg aria-hidden="true" viewBox="0 0 1600 900" className={styles.lines}>
        <path d={`M${PARIS.x} ${PARIS.y}V900`} className={styles.string} />
        {MOVES.map(([from, to], index) => (
          <path key={index} d={line(from, to)} pathLength={1} className={styles.move} style={{ "--turn": index } as CSSProperties} />
        ))}
      </svg>
      <ul>
        {PLACES.map(({ name, note, x, y }) => (
          <li key={name} data-place={name} className={styles.place} style={{ "--x": x / 16, "--y": y / 9 } as CSSProperties}>
            <span className={styles.name}>{name}</span>
            {note && <span className={styles.note}>{name === "Islamabad" ? <Clock /> : note}</span>}
          </li>
        ))}
      </ul>
    </div>
  </div>
);

export default RouteMap;
