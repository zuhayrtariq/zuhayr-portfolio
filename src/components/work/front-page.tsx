"use client";

import Image from "next/image";
import { createContext, use, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode, type RefObject } from "react";
import styles from "./front-page.module.css";

type Picture = { src: string; width: number; height: number };

const Closer = createContext<{ picture: Picture; small?: RefObject<HTMLAnchorElement | null>; open?: (event: MouseEvent) => void }>({
  picture: { src: "", width: 1, height: 1 },
});

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Lets a visitor read a product's front page at its real size. The picture on the page grows from where it is, around
 * the spot that was pressed, and can then be scrolled, or dragged with a mouse. A press anywhere puts it back.
 * Without JavaScript the links open the picture file.
 */
const FrontPage = ({ picture, title, children }: { picture: Picture; title: string; children: ReactNode }) => {
  const small = useRef<HTMLAnchorElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const large = useRef<HTMLDivElement>(null);
  const held = useRef<{ x: number; y: number; moved: boolean }>(undefined);
  const leaving = useRef(false);
  /** The file that is already on the page. It stands in until the large one has come. */
  const [standIn, setStandIn] = useState<string>();

  /** Where the large picture has to be drawn to cover the small one. */
  const onSmall = () => {
    const from = small.current!.getBoundingClientRect();
    const to = large.current!.getBoundingClientRect();
    return `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})`;
  };

  const open = (event: MouseEvent) => {
    // A new tab or a download is still a new tab or a download.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    setStandIn(small.current!.querySelector("img")!.currentSrc);

    // The spot that stays still: the one that was pressed, or the middle of what can be seen of the picture.
    const from = small.current!.getBoundingClientRect();
    const pressed = event.detail > 0 && small.current!.contains(event.target as Node);
    const top = Math.max(from.top, 0);
    const bottom = Math.min(from.bottom, innerHeight);
    const x = pressed ? event.clientX : from.left + from.width / 2;
    const y = pressed ? event.clientY : bottom > top ? (top + bottom) / 2 : from.top;

    const box = dialog.current!;
    box.showModal();
    // From here the arrow keys and Page Down scroll the picture. Close is one Tab further, and Escape works everywhere.
    large.current!.focus({ preventScroll: true });
    box.scrollTo(0, 0);
    const to = large.current!.getBoundingClientRect();
    box.scrollTo(
      to.left + ((x - from.left) / from.width) * to.width - x,
      to.top + ((y - from.top) / from.height) * to.height - y,
    );

    if (calm()) return;
    box.animate([{ backgroundColor: "transparent", offset: 0 }], { duration: 200 });
    large.current!.animate([{ transform: onSmall() }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(0.2, 0.7, 0.1, 1)" });
  };

  const close = async () => {
    const box = dialog.current!;
    if (leaving.current) return;
    if (!calm()) {
      leaving.current = true;
      box.dataset.leaving = "";
      const timing: KeyframeAnimationOptions = { duration: 260, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "forwards" };
      const back = [
        large.current!.animate([{ transform: onSmall() }], timing),
        box.animate([{ backgroundColor: "transparent" }], timing),
      ];
      await Promise.allSettled(back.map((animation) => animation.finished));
      box.close();
      back.forEach((animation) => animation.cancel());
      delete box.dataset.leaving;
      leaving.current = false;
    } else box.close();
  };

  const grab = (event: PointerEvent<HTMLDialogElement>) => {
    const { currentTarget: box, clientX: x, clientY: y } = event;
    held.current = { x, y, moved: false };
    // A finger scrolls by itself, and the scroll bars keep working.
    if (event.pointerType === "touch" || event.button || x >= box.clientWidth || y >= box.clientHeight) return;
    box.setPointerCapture(event.pointerId);
  };

  const drag = ({ currentTarget: box, clientX: x, clientY: y, pointerId }: PointerEvent<HTMLDialogElement>) => {
    if (!held.current || !box.hasPointerCapture(pointerId)) return;
    const { x: wasX, y: wasY, moved } = held.current;
    if (!moved && Math.hypot(x - wasX, y - wasY) < 5) return;
    box.scrollBy(wasX - x, wasY - y);
    held.current = { x, y, moved: true };
  };

  return (
    <Closer value={{ picture, small, open }}>
      {children}
      <dialog
        ref={dialog}
        aria-label={`The front page of ${title}, up close`}
        className={`band ${styles.box}`}
        onPointerDown={grab}
        onPointerMove={drag}
        // The end of a drag is a click too, and that one leaves the picture open.
        onClick={() => {
          if (!held.current?.moved) close();
          held.current = undefined;
        }}
        onCancel={(event) => {
          event.preventDefault();
          close();
        }}
      >
        <div
          ref={large}
          tabIndex={-1}
          className={styles.large}
          style={{ aspectRatio: `${picture.width} / ${picture.height}`, backgroundImage: standIn && `url("${standIn}")` }}
        >
          {standIn && (
            <Image
              src={picture.src}
              alt={`The front page of ${title}, from top to bottom.`}
              width={picture.width}
              height={picture.height}
              loading="eager"
              draggable={false}
              sizes="(max-width: 556px) 230vw, 1280px"
              className="h-auto w-full"
            />
          )}
        </div>
        <button type="button" className={`button ${styles.close}`}>
          Close
        </button>
      </dialog>
    </Closer>
  );
};

/** The picture on the page. */
export const SmallFrontPage = ({ children }: { children: ReactNode }) => {
  const { picture, small, open } = use(Closer);
  return (
    <a ref={small} href={picture.src} onClick={open} className={styles.small}>
      {children}
    </a>
  );
};

/** The same in words, for somebody who doesn't think of pressing the picture. */
export const SeeFrontPage = ({ children }: { children: ReactNode }) => {
  const { picture, open } = use(Closer);
  return (
    <a href={picture.src} onClick={open} className="link">
      {children}
    </a>
  );
};

export default FrontPage;
