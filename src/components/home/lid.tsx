"use client";

import type { Sticker } from "@/constants/stickers";
import { useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import styles from "./lid.module.css";

/** How large the letters are, as a part of the sticker's width, so that a long name still fits beside or under its mark. */
const letterOf = ({ name, shape }: Sticker) => (shape === "strip" ? Math.min(0.15, 1.24 / name.length) : Math.min(0.165, 1.5 / name.length));

/** The tools Zuhayr builds with, stuck on the back of a laptop. Pressing one says what it is for, and a mouse can move them. */
const Lid = ({ stickers, children }: { stickers: Sticker[]; children: ReactNode }) => {
  const [chosen, setChosen] = useState(0);
  /** The order they were last touched in, so that the newest lies on top. */
  const top = useRef(stickers.length);
  const held = useRef<{ x: number; y: number }>(undefined);

  const grab = (event: PointerEvent<HTMLButtonElement>, index: number) => {
    const { currentTarget: sticker, clientX, clientY, pointerType } = event;
    sticker.style.zIndex = String(++top.current);
    setChosen(index);
    // A finger on a sticker scrolls the page, so only a mouse or a pen moves one.
    if (pointerType === "touch") return;
    sticker.setPointerCapture(event.pointerId);
    held.current = { x: clientX - Number(sticker.dataset.dx ?? 0), y: clientY - Number(sticker.dataset.dy ?? 0) };
  };

  const drag = ({ currentTarget: sticker, clientX, clientY }: PointerEvent<HTMLButtonElement>) => {
    if (!held.current) return;
    const lid = sticker.parentElement!;
    // Its middle stays on the lid.
    const keep = (moved: number, start: number, size: number) => Math.min(size - start, Math.max(-start, moved));
    const dx = keep(clientX - held.current.x, sticker.offsetLeft, lid.clientWidth);
    const dy = keep(clientY - held.current.y, sticker.offsetTop, lid.clientHeight);
    Object.assign(sticker.dataset, { dx, dy });
    sticker.style.setProperty("--dx", `${dx}px`);
    sticker.style.setProperty("--dy", `${dy}px`);
  };

  const { name, says } = stickers[chosen];

  return (
    <div className="grid gap-x-16 gap-y-10 lg:grid-cols-12 lg:items-center">
      <div className="lg:col-span-5">
        {children}
        <div aria-live="polite" className="mt-9 min-h-36 max-w-[34ch]">
          <h3 className="text-h3">{name}</h3>
          <p className="mt-2">{says}</p>
        </div>
      </div>
      <div className="lg:col-span-7">
        <div className={styles.lid}>
          {stickers.map((sticker, index) => {
            const { name, icon, ground, text, mark, shape, x, y, size, turn } = sticker;
            return (
              <button
                key={name}
                type="button"
                aria-pressed={index === chosen}
                onPointerDown={(event) => grab(event, index)}
                onPointerMove={drag}
                onPointerUp={() => (held.current = undefined)}
                onPointerCancel={() => (held.current = undefined)}
                onClick={() => setChosen(index)}
                className={`${styles.sticker} ${styles[shape]}`}
                style={{ "--x": x, "--y": y, "--size": size, "--turn": turn, "--letter": letterOf(sticker), "--sticker": ground, "--print": text } as CSSProperties}
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" fill={mark}>
                  <path d={icon} />
                </svg>
                {name}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default Lid;
