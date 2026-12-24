"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { laptop, OPEN, place, READ, RISE, SHUT, viewOf } from "./laptops";
import styles from "./stages.module.css";

const PARTS = ["body", "keys", "lid", "face", "page"] as const;
/** How long a lid takes, and how much later it starts for each laptop between it and the chosen one, in milliseconds. */
const [TAKES, LATER] = [640, 55];

/** Quick to start and slow to settle. */
const ease = (part: number) => 1 - (1 - part) ** 4;

/** How each laptop stands while one of them is chosen: that one rises, the ones after it close, and the rest stay as they are. */
const poseOf = (index: number, chosen: number | undefined) => ({
  angle: chosen === undefined || index < chosen ? OPEN[index] : index > chosen ? SHUT : Math.max(OPEN[index], READ),
  up: index === chosen ? RISE : 0,
});

interface Stage {
  name: string;
  says: string;
}

/** The stages of a project from left to right, each under a laptop that is open further than the one before it. */
const Stages = ({ stages, children }: { stages: Stage[]; children: ReactNode }) => {
  const [chosen, setChosen] = useState<number>();
  const row = useRef<HTMLOListElement>(null);
  const poses = useRef(OPEN.map((angle) => ({ angle, up: 0 })));
  /** The laptop that the others wait for, so that the lids move outwards from it. */
  const last = useRef(0);

  useEffect(() => {
    const from = chosen ?? last.current;
    last.current = from;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const moves = poses.current.flatMap((pose, index) => {
      const start = { ...pose };
      const end = poseOf(index, chosen);
      if (start.angle === end.angle && start.up === end.up) return [];
      const paths = row.current!.querySelectorAll(`[data-laptop="${index}"] path`);
      return [{ pose, index, start, end, paths, wait: Math.abs(index - from) * LATER }];
    });
    if (!moves.length) return;

    const began = performance.now();
    let frame = 0;
    const move = (now: number) => {
      let left = false;
      for (const { pose, index, start, end, paths, wait } of moves) {
        const part = still ? 1 : Math.min(1, Math.max(0, (now - began - wait) / TAKES));
        left ||= part < 1;
        pose.angle = start.angle + (end.angle - start.angle) * ease(part);
        pose.up = start.up + (end.up - start.up) * ease(part);
        const lines = laptop(index, pose.angle, pose.up);
        PARTS.forEach((name, order) => paths[order].setAttribute("d", lines[name]));
      }
      if (left) frame = requestAnimationFrame(move);
    };
    frame = requestAnimationFrame(move);
    return () => cancelAnimationFrame(frame);
  }, [chosen]);

  /** A finger that lifts has not left, so what it chose stays. */
  const leave = ({ pointerType }: PointerEvent) => pointerType !== "touch" && setChosen(undefined);

  return (
    <>
      {children}
      <ol ref={row} className={styles.stages}>
        {stages.map(({ name, says }, index) => {
          const lines = laptop(index, OPEN[index], 0);
          const lit = index === (chosen ?? OPEN.length - 1);
          return (
            <li key={name} onPointerEnter={() => setChosen(index)} onPointerLeave={leave}>
              <svg aria-hidden="true" viewBox={viewOf(index)} className={styles.drawing}>
                <path className={styles.place} d={place(index)} />
                <g data-laptop={index}>
                  <path d={lines.body} />
                  <path className={styles.detail} d={lines.keys} />
                  <path d={lines.lid} />
                  <path className={lit ? styles.chosen : undefined} d={lines.face} />
                  <path className={styles.detail} d={lines.page} />
                </g>
              </svg>
              <div>
                <h3 className="text-h3">{name}</h3>
                <p className="mt-3">{says}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
};

export default Stages;
