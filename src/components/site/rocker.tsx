import type { ButtonHTMLAttributes, ReactNode } from "react";
import styles from "./rocker.module.css";

/** A switch that looks like the ones on a wall. The light in the room is on one, and so are the savings on the AI bill. */
const Rocker = ({
  on,
  onSwitch,
  children,
  ...rest
}: { on: boolean; onSwitch: (on: boolean) => void; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button type="button" role="switch" aria-checked={on} onClick={() => onSwitch(!on)} {...rest}>
    <span aria-hidden="true" className={styles.rocker} />
    {children}
  </button>
);

export default Rocker;
