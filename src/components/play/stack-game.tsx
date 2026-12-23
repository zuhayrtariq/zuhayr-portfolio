"use client";

import { LAPTOP_HEIGHT } from "@/lib/desk/sizes";
import { domMax, LazyMotion, MotionConfig } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useRef, useState } from "react";
import type { Landing, StackScene } from "./stack-scene";

const BEST = "best-stack";

/** What there is to say about a pile of a given height. The last one it has reached is shown. */
const REMARKS: [number, string][] = [
  [1, "Two. Still a normal desk."],
  [3, "Three. That’s all of mine. The rest are borrowed."],
  [6, "It’s taller than my coffee mug now."],
  [9, "I’d stop here. You won’t."],
  [12, "Nobody can reach the bottom one any more."],
  [17, "A foot of laptops."],
  [24, "You could do this for a living."],
  [32, "It has passed the top of my monitors."],
];

const remarkFor = ({ height, lean }: Landing) =>
  lean > 0.82 ? "Careful. It’s leaning." : REMARKS.findLast(([from]) => height >= from)![1];

const heightOf = (laptops: number) => `${Math.round(laptops * LAPTOP_HEIGHT * 10)} cm`;

/** Pile up laptops until they fall. Pressing anywhere on the picture, the button or the space bar drops one. */
const StackGame = () => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const scene = useRef<StackScene | null>(null);
  const pressedAt = useRef(0);
  const [state, setState] = useState<"loading" | "ready" | "playing" | "fallen" | "unavailable">("loading");
  const [pile, setPile] = useState<Landing>({ height: 0, lean: 0 });
  const [best, setBest] = useState(0);

  useEffect(() => {
    const surface = canvas.current!;
    let left = false;
    setBest(Number(localStorage.getItem(BEST)) || 0);
    const resize = new ResizeObserver(() => scene.current?.resize());
    const watch = new IntersectionObserver(([entry]) => scene.current?.setActive(entry.isIntersecting));
    import("./stack-scene")
      .then(({ createStackScene }) => {
        if (left) return;
        scene.current = createStackScene(surface, {
          onLand: setPile,
          onFall: (height) => {
            // The one that brought it down doesn't count.
            const score = height - 1;
            setPile({ height: score, lean: 0 });
            setState("fallen");
            setBest((record) => {
              if (score > record) localStorage.setItem(BEST, String(score));
              return Math.max(record, score);
            });
          },
        });
        resize.observe(surface);
        watch.observe(surface);
        setState("ready");
      })
      .catch((error) => {
        console.error(error);
        setState("unavailable");
      });
    return () => {
      left = true;
      resize.disconnect();
      watch.disconnect();
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  const press = () => {
    pressedAt.current = performance.now();
    if (state === "playing") return scene.current?.drop();
    if (state !== "ready" && state !== "fallen") return;
    setState("playing");
    scene.current?.start();
    button.current?.focus({ preventScroll: true });
  };

  const words = {
    loading: "Fetching the laptops…",
    ready: "Drop each laptop on the one below it. The pile falls when its weight goes over an edge.",
    playing: pile.height > 1 ? remarkFor(pile) : "Press when the next one is over the first.",
    fallen: `It fell after ${pile.height} ${pile.height === 1 ? "laptop" : "laptops"}.`,
    unavailable: "Your browser can’t draw this in 3D, so there’s no game here. Sorry.",
  }[state];

  return (
    <section aria-labelledby="stack-title" className="relative overflow-clip">
      <canvas
        ref={canvas}
        aria-hidden="true"
        onPointerDown={() => state === "playing" && press()}
        className="block h-[92svh] max-h-[60rem] min-h-[38rem] w-full touch-manipulation select-none max-lg:h-[100svh]"
      />
      <div className="shell pointer-events-none absolute inset-0 flex flex-col pt-28 pb-24 lg:justify-center lg:pt-24 lg:pb-16">
        <div className="lg:max-w-[34rem]">
          <h1 id="stack-title" className="text-h2">
            How many laptops can you stack?
          </h1>
          <p aria-live="polite" className="mt-5 max-w-[42ch] lg:min-h-28 lg:text-lead">
            {words}
          </p>
          <div hidden={state === "unavailable"}>
            <LazyMotion features={domMax} strict>
              <MotionConfig reducedMotion="user">
                <p className="mt-5 flex items-baseline gap-4 max-lg:absolute max-lg:bottom-44 max-lg:mt-0 max-lg:w-[calc(100%-2*clamp(20px,4.4vw,72px))] max-lg:justify-between max-lg:text-right">
                  <span className="font-display text-[clamp(4rem,2rem+9vw,9rem)] leading-[0.8] tracking-tight">
                    <span className="sr-only">Laptops in the pile: </span>
                    <m.span
                      key={pile.height}
                      initial={{ y: -14 }}
                      animate={{ y: 0 }}
                      transition={{ type: "spring", duration: 0.35, bounce: 0.5 }}
                      className="inline-block"
                    >
                      {pile.height}
                    </m.span>
                  </span>
                  <span className="text-small font-semibold">
                    {heightOf(pile.height)} tall
                    <br />
                    {best ? `Your best is ${best}` : "No best yet"}
                  </span>
                </p>
              </MotionConfig>
            </LazyMotion>
            <p className="mt-9 max-lg:absolute max-lg:bottom-24">
              <button
                ref={button}
                type="button"
                // Pressing, not letting go, is what counts in a game about timing.
                onPointerDown={(event) => event.button === 0 && press()}
                onKeyDown={(event) => {
                  if (event.repeat || (event.key !== " " && event.key !== "Enter")) return;
                  event.preventDefault();
                  press();
                }}
                // Voice control and screen readers only send a click. After a key press, one can follow that is not another press.
                onClick={(event) => event.detail === 0 && performance.now() - pressedAt.current > 600 && press()}
                disabled={state === "loading"}
                className="button pointer-events-auto min-w-44 touch-manipulation select-none"
              >
                {state === "playing" ? "Drop it" : state === "fallen" ? "Try again" : "Start"}
              </button>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default StackGame;
