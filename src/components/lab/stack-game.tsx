"use client";

import { useLook } from "@/components/site/look";
import { PILE } from "@/constants/pile";
import { LAPTOP_HEIGHT } from "@/lib/desk/sizes";
import { domMax, LazyMotion, MotionConfig } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Landing, StackScene } from "./stack-scene";

const BEST = "best-stack";

const remarkFor = ({ height, lean }: Landing) => {
  if (height > PILE.length) return "Every project is on the stack. The blank laptops are for what comes next.";
  return `${PILE[Math.max(0, height - 1)].line}${lean > 0.82 ? " The stack is close to falling." : ""}`;
};

/** Where it stopped, in terms of what is next in the pile. */
const fallenAt = (height: number) => {
  const next = PILE[height];
  if (!next) return `The stack fell after all ${PILE.length} projects.`;
  return `The stack fell at ${next.title}, with ${PILE.length - height} to go.`;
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
  const look = useLook();
  const wears = useRef(look);

  useLayoutEffect(() => {
    wears.current = look;
    scene.current?.setLook(look);
  }, [look]);

  useEffect(() => {
    const surface = canvas.current!;
    let left = false;
    const recall = requestAnimationFrame(() => setBest(Number(localStorage.getItem(BEST)) || 0));
    const resize = new ResizeObserver(() => scene.current?.resize());
    const watch = new IntersectionObserver(([entry]) => scene.current?.setActive(entry.isIntersecting));
    // The names on the lids are drawn in the site's own type.
    Promise.all([import("./stack-scene"), document.fonts.ready])
      .then(([{ createStackScene }]) => {
        if (left) return;
        scene.current = createStackScene(surface, {
          lids: PILE,
          // A phone gives a small knock as each one lands.
          onLand: (landing) => {
            setPile(landing);
            if (landing.height > 1) navigator.vibrate?.(12);
          },
          onFall: (height) => {
            // The one that brought it down doesn't count.
            const score = height - 1;
            setPile({ height: score, lean: 0 });
            setState("fallen");
            navigator.vibrate?.([30, 50, 80]);
            setBest((record) => {
              if (score > record) localStorage.setItem(BEST, String(score));
              return Math.max(record, score);
            });
          },
        });
        scene.current.setLook(wears.current);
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
      cancelAnimationFrame(recall);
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
    loading: "Loading…",
    ready: `An experiment with balance, drawn in three.js. Each laptop is one of my projects, oldest first. The stack stands for as long as the centre of its weight stays over every laptop below.`,
    playing: remarkFor(pile),
    fallen: fallenAt(pile.height),
    unavailable: "This experiment needs 3D graphics, which your browser does not support.",
  }[state];

  return (
    <section aria-labelledby="stack-title" className="relative overflow-clip">
      <canvas
        ref={canvas}
        aria-hidden="true"
        onPointerDown={() => state === "playing" && press()}
        className="block h-[92svh] max-h-[60rem] min-h-[38rem] w-full touch-manipulation select-none max-lg:h-[calc(100svh-11rem)] max-lg:min-h-[26rem]"
      />
      {/* On a phone, the button and the score stand on the floor under the table. */}
      <div className="h-44 bg-pale lg:hidden" />
      <div className="shell pointer-events-none absolute inset-0 flex flex-col pt-20 sm:max-lg:pt-24 pb-24 lg:justify-center lg:pt-24 lg:pb-16">
        <div className="lg:max-w-[38rem]">
          <h2 id="stack-title" className="text-h2 max-sm:text-[clamp(2.125rem,10.4vw,2.625rem)]">
            {PILE.length} projects in balance
          </h2>
          <p aria-live="polite" className="mt-5 max-w-[42ch] max-sm:mt-3 max-sm:text-[1.1875rem] max-sm:leading-[1.3] lg:min-h-28 lg:text-lead">
            {words}
          </p>
          <div hidden={state === "unavailable"}>
            <LazyMotion features={domMax} strict>
              <MotionConfig reducedMotion="user">
                <p className="mt-5 flex items-baseline gap-4 max-lg:absolute max-lg:right-[clamp(20px,4.4vw,72px)] max-lg:bottom-24 max-lg:mt-0 max-lg:h-14 max-lg:items-center max-lg:gap-3">
                  <span className="font-display text-[clamp(3.25rem,1rem+10vw,9rem)] leading-[0.8] tracking-tight max-lg:translate-y-1.5">
                    <span className="sr-only">Laptops on the stack: </span>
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
                  <span className="text-small font-semibold max-lg:leading-tight">
                    of {PILE.length}, {heightOf(pile.height)} tall
                    <br />
                    {best ? `Your best: ${best}` : "No result yet"}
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
                className="button pointer-events-auto min-w-36 touch-manipulation lg:min-w-44 select-none"
              >
                {state === "playing" ? "Drop" : state === "fallen" ? "Try again" : "Start"}
              </button>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default StackGame;
