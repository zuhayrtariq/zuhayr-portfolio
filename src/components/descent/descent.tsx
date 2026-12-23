"use client";

import { SiteLink } from "@/components/site/audience";
import { useEffect, useRef, type ReactNode } from "react";
import styles from "./descent.module.css";
import { COLUMNS, drawPets } from "./dots";
import { LAST_STOP, poseAt } from "./pose";
import Stack from "./stack";

const LAYERS = [
  {
    name: "The website",
    text: "You describe the pet you want in your own words, such as “calm lap cat”, and Yip ranks the listings by how well they fit your home. Everything on this screen is a Next.js app.",
  },
  {
    name: "Accounts",
    text: "People sign in with Apple, Google or an email address. From there they save favourites, message the shelter and send their application without leaving Yip.",
  },
  {
    name: "The API",
    text: "A separate service on Google Cloud Run does the work behind the page. Sentry watches it and tells me when something fails, so I don’t have to hear it from a user.",
  },
  {
    name: "The listings",
    text: "Yip had 48,300 pets on it when I took these screenshots, all brought in from shelters’ own data feeds. There is one dot here for each of them. Together they draw Pippa, that day’s pet of the day.",
  },
];

const FIRST = poseAt(0);

/**
 * The opening of the home page: a product Zuhayr built alone, taken apart. Scrolling goes down
 * through it, from the page people see to the records it stands on.
 */
const Descent = ({ children }: { children: ReactNode }) => {
  const section = useRef<HTMLElement>(null);
  const camera = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = camera.current!.querySelector("canvas")!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      void drawPets(canvas, 6);
      return;
    }
    const root = section.current!;
    const slabs = [...camera.current!.querySelectorAll<HTMLElement>("[data-slab]")].reverse();
    const texts = [...words.current!.querySelectorAll<HTMLElement>("[data-words]")];

    let frame = 0;
    let last = 0;
    let shown = -1;
    let drawn = 0;
    let view = { cover: 1, coverBelow: 0 };
    const now = { progress: 0, x: 0, y: 0 };
    const goal = { progress: 0, x: 0, y: 0 };

    const measure = () => {
      const { width, height } = root.firstElementChild!.getBoundingClientRect();
      const slab = slabs[0].offsetWidth;
      const narrow = width < 900;
      // On a phone the last layer takes the part of the window under its words. Its middle is then
      // 23% of the height below the window's middle, which is what --dy is there.
      const top = narrow ? height * 0.46 : 0;
      const zoom = Math.max(width / slab, (height - top) / (slab * 0.625));
      // The dots come out sharp when each one is a whole number of the screen's own pixels wide.
      const dot = Math.ceil((slab * zoom * devicePixelRatio) / COLUMNS);
      const pitch = dot > 12 ? dot / 2 : dot;
      if (pitch !== drawn) void drawPets(canvas, pitch);
      drawn = pitch;
      view = {
        cover: (dot * COLUMNS) / (slab * devicePixelRatio),
        coverBelow: narrow ? 1 : 0,
      };
      shown = -1;
      read();
    };

    const draw = (time: number) => {
      const step = 1 - Math.exp(-(last ? Math.min(time - last, 60) : 16) / 90);
      last = time;
      let moving = false;
      for (const key of ["progress", "x", "y"] as const) {
        const left = goal[key] - now[key];
        if (Math.abs(left) < 0.0005) now[key] = goal[key];
        else {
          now[key] += left * step;
          moving = true;
        }
      }
      const pose = poseAt(now.progress, { ...view, leanX: now.x * 5, leanY: now.y * -4 });
      camera.current!.style.transform = pose.camera;
      slabs.forEach((slab, index) => {
        const { transform, gone, shade } = pose.slabs[index];
        slab.style.transform = transform;
        slab.style.visibility = gone ? "hidden" : "";
        slab.style.setProperty("--shade", String(shade));
      });
      if (shown !== now.progress) {
        texts.forEach((text, index) => {
          const amount = pose.words[index];
          text.style.opacity = String(amount);
          // Words out of sight stay on the page for screen readers and the Tab key; only the mouse passes through.
          text.style.pointerEvents = amount > 0.5 ? "auto" : "none";
          text.style.transform = `translateY(${((index - now.progress) * 56).toFixed(1)}px)`;
        });
        shown = now.progress;
      }
      frame = moving ? requestAnimationFrame(draw) : 0;
      if (!moving) last = 0;
    };

    const wake = () => {
      frame ||= requestAnimationFrame(draw);
    };

    const read = () => {
      const { top, height } = root.getBoundingClientRect();
      const travel = height - innerHeight;
      goal.progress = Math.min(1, Math.max(0, -top / travel)) * LAST_STOP;
      wake();
    };

    /** Tabbing to a link in words that are out of sight goes to the stop where they show. */
    const reveal = ({ target }: FocusEvent) => {
      const index = texts.findIndex((text) => text.contains(target as Node));
      if (index < 0 || Math.abs(goal.progress - index) < 0.2) return;
      const top = root.getBoundingClientRect().top + scrollY;
      scrollTo({ top: top + ((root.offsetHeight - innerHeight) * index) / LAST_STOP });
    };

    const lean = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      goal.x = event.clientX / innerWidth - 0.5;
      goal.y = event.clientY / innerHeight - 0.5;
      wake();
    };

    measure();
    // Arriving part of the way down, by a reload or the back button, starts there.
    now.progress = goal.progress;
    addEventListener("scroll", read, { passive: true });
    addEventListener("resize", measure);
    root.addEventListener("pointermove", lean);
    root.addEventListener("focusin", reveal);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", read);
      removeEventListener("resize", measure);
      root.removeEventListener("pointermove", lean);
      root.removeEventListener("focusin", reveal);
    };
  }, []);

  return (
    <section ref={section} className={styles.descent}>
      <div className={styles.stage}>
        <Stack cameraRef={camera} camera={FIRST.camera} slabs={FIRST.slabs.map((slab) => slab.transform)} />
        <div ref={words} className={`${styles.words} shell`}>
          <div data-words className={styles.intro}>
            {children}
          </div>
          <div className={styles.captions}>
            {LAYERS.map(({ name, text }, index) => (
              <div key={name} data-words className={`${styles.caption} ${index === LAYERS.length - 1 ? styles.last : ""}`}>
                <h2 className="text-h2">{name}</h2>
                <p className="mt-5">{text}</p>
                {index === LAYERS.length - 1 && (
                  <p className="mt-5">
                    <SiteLink href="/work/yip" className="link">
                      Read how I built Yip
                    </SiteLink>
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Descent;
