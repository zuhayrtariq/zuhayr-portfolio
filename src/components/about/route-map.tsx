import { Clock } from "@/components/home/local-time";
import { LAND, MOVES, PLACES, type Place } from "@/constants/places";
import type { CSSProperties } from "react";
import styles from "./route-map.module.css";

/** A line between two places that bows to one side, so that the way there and the way back are two lines. */
const line = (from: Place, to: Place) => {
  const bow = 0.13;
  const x = (from.x + to.x) / 2 + (to.y - from.y) * bow;
  const y = (from.y + to.y) / 2 - (to.x - from.x) * bow;
  return `M${from.x} ${from.y}Q${x.toFixed(0)} ${y.toFixed(0)} ${to.x} ${to.y}`;
};

/** Karachi, Istanbul, Karachi again and Islamabad, on a small printed map. */
const RouteMap = () => (
  <div className={styles.map}>
    <svg aria-hidden="true" viewBox="0 0 800 560" className={styles.sheet}>
      <path d={LAND} className={styles.land} />
      {MOVES.map(([from, to], index) => (
        <path key={index} d={line(from, to)} pathLength={1} className={styles.move} style={{ "--turn": index } as CSSProperties} />
      ))}
      {PLACES.map(({ name, x, y }) => (
        <circle key={name} cx={x} cy={y} r="8" className={styles.dot} />
      ))}
    </svg>
    <ul>
      {PLACES.map(({ name, note, x, y }) => (
        <li key={name} data-place={name} className={styles.place} style={{ left: `${x / 8}%`, top: `${y / 5.6}%` }}>
          <span className={styles.name}>{name}</span>
          <span className={styles.note}>{name === "Islamabad" ? <Clock /> : note}</span>
        </li>
      ))}
    </ul>
  </div>
);

export default RouteMap;
