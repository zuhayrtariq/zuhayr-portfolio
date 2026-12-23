"use client";

import { PILE } from "@/constants/pile";
import { LAPTOP_HEIGHT } from "@/lib/desk/sizes";
import { domMax, LazyMotion, MotionConfig } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useRef, useState } from "react";
import type { Landing, StackScene } from "./stack-scene";

const BEST = "best-stack";

const remarkFor = ({ height, lean }: Landing) => {
  if (height > PILE.length) return "That’s everything I’ve built so far. The blank ones are for what comes next.";
  return `${PILE[Math.max(0, height - 1)].line}${lean > 0.82 ? " Careful, it’s leaning." : ""}`;
};

/** Where it stopped, in terms of what is next in the pile. */
const fallenAt = (height: number) => {
  const next = PILE[height];
  if (!next) return `It fell, but you got through all ${PILE.length}. I didn’t think anyone would.`;
  return `It fell on ${next.title}. ${PILE.length - height} to go.`;
};

const heightOf = (laptops: number) => `${Math.round(laptops * LAPTOP_HEIGHT * 10)} cm`;

/** Pile up laptops, each with one of Zuhayr's projects on it, until they fall. Pressing anywhere on the picture, the button or the space bar drops one. */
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
    // The names on the lids are drawn in the site's own type.
    Promise.all([import("./stack-scene"), document.fonts.ready])
      .then(([{ createStackScene }]) => {
        if (left) return;
        scene.current = createStackScene(surface, {
          lids: PILE,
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
    ready: `Each laptop is one thing I’ve made, oldest first. There are ${PILE.length}. Drop each one on the one below it, and don’t let the pile lean too far.`,
    playing: remarkFor(pile),
    fallen: fallenAt(pile.height),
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
        <div className="lg:max-w-[38rem]">
          <h1 id="stack-title" className="text-h2">
            Can you stack everything I’ve built?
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
                    of {PILE.length}, {heightOf(pile.height)} tall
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
