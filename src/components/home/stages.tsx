"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { laptop, laptopAt, OPEN, place, READ, RISE, SHEET, SHUT } from "./laptops";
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

/** The stages of a project, each with a laptop that is open further than the one before it. */
const Stages = ({ stages, children }: { stages: Stage[]; children: ReactNode }) => {
  const [chosen, setChosen] = useState<number>();
  const drawing = useRef<SVGSVGElement>(null);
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
      const paths = drawing.current!.querySelectorAll(`[data-laptop="${index}"] path`);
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

  const point = ({ currentTarget, clientX, clientY }: PointerEvent<SVGSVGElement>) => {
    const { left, top, width } = currentTarget.getBoundingClientRect();
    const scale = SHEET.wide / width;
    setChosen(laptopAt([(clientX - left) * scale, (clientY - top) * scale]));
  };
  /** A finger that lifts has not left, so what it chose stays. */
  const leave = ({ pointerType }: PointerEvent) => pointerType !== "touch" && setChosen(undefined);

  return (
    <div className="grid gap-x-16 gap-y-12 lg:grid-cols-12 lg:items-center">
      <div className="lg:col-span-6">
        {children}
        <svg
          ref={drawing}
          aria-hidden="true"
          viewBox={`0 0 ${SHEET.wide} ${SHEET.high}`}
          className={`${styles.drawing} mt-10 lg:mt-14`}
          onPointerDown={point}
          onPointerMove={(event) => event.pointerType !== "touch" && point(event)}
          onPointerLeave={leave}
        >
          {OPEN.map((angle, index) => {
            const lines = laptop(index, angle, 0);
            const lit = index === (chosen ?? OPEN.length - 1);
            return (
              <g key={angle}>
                <path className={styles.place} d={place(index)} />
                <g data-laptop={index}>
                  <path d={lines.body} />
                  <path className={styles.detail} d={lines.keys} />
                  <path d={lines.lid} />
                  <path className={lit ? styles.chosen : undefined} d={lines.face} />
                  <path className={styles.detail} d={lines.page} />
                </g>
              </g>
            );
          })}
        </svg>
      </div>
      <ol className="border-t border-ink/25 lg:col-span-6">
        {stages.map(({ name, says }, index) => (
          <li
            key={name}
            data-chosen={index === chosen || undefined}
            onPointerEnter={() => setChosen(index)}
            onPointerLeave={leave}
            className={`${styles.stage} border-b border-ink/25 py-6 lg:py-7`}
          >
            <h3 className="text-h3">{name}</h3>
            <p className="mt-2 max-w-[56ch]">{says}</p>
          </li>
        ))}
      </ol>
    </div>
  );
};

export default Stages;
