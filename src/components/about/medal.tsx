"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import medal from "../../../public/images/medal.webp";

/** How hard its weight pulls the medal back to the middle, and how soon it comes to rest. */
const PULL = 27;
const REST = 1.35;
/** In degrees a second. A faster push would turn it over. */
const FASTEST = 78;

/** The gold medal on its ribbon, drawn by `npm run medal`. It swings when it comes into the window and when it is touched. */
const Medal = ({ alt, sizes, className = "" }: { alt: string; sizes: string; className?: string }) => {
  const ribbon = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const element = ribbon.current!;
    let angle = 0;
    let speed = 0;
    let last = 0;
    let next = 0;

    const swing = (now: number) => {
      const passed = Math.min(0.03, (now - last) / 1000);
      last = now;
      speed -= (PULL * angle + REST * speed) * passed;
      angle += speed * passed;
      const rests = Math.abs(angle) < 0.05 && Math.abs(speed) < 0.4;
      element.style.rotate = rests ? "" : `${angle.toFixed(2)}deg`;
      next = rests ? 0 : requestAnimationFrame(swing);
    };
    const push = (by: number) => {
      speed = Math.max(-FASTEST, Math.min(FASTEST, speed + by));
      if (next) return;
      last = performance.now();
      next = requestAnimationFrame(swing);
    };
    // It goes the way the pointer goes. What is left of it hangs below the ribbon, so its angle grows to the left.
    const touch = ({ movementX, pointerType }: PointerEvent) => push(pointerType === "touch" ? 40 : movementX * -1.6);

    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        push(32);
        watch.disconnect();
      },
      { threshold: 0.6 },
    );
    watch.observe(element);
    element.addEventListener("pointermove", touch);
    element.addEventListener("pointerdown", touch);
    return () => {
      watch.disconnect();
      cancelAnimationFrame(next);
      element.removeEventListener("pointermove", touch);
      element.removeEventListener("pointerdown", touch);
    };
  }, []);

  return (
    <div ref={ribbon} className={`origin-top ${className}`}>
      <Image src={medal} alt={alt} sizes={sizes} draggable={false} className="h-auto w-full" />
    </div>
  );
};

export default Medal;
