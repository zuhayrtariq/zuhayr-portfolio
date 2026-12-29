"use client";

import { SiteLink } from "@/components/site/audience";
import { useIsCasual } from "@/components/site/look";
import type { SmallZuhayr } from "@/lib/desk/small";
import { SENT } from "@/lib/sent";
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type MouseEvent } from "react";
import styles from "./small-me.module.css";

/** What Zuhayr says beside each part of the home page, by the name of the part. Where there is no line, they stay away. */
const LINES: Record<string, { says: string; link?: { href: string; label: string } }> = {
  record: { says: "Each bar is one contract, drawn as long as it ran." },
  about: { says: "That’s me by the sea, and in Paris at night.", link: { href: "/about", label: "More about me" } },
  call: { says: "Not sure yet? Ask me on a call first." },
  contact: { says: "Pick what fits, and the first lines write themselves." },
};

/** The line stays up this long, in milliseconds, unless the pointer is on it. */
const STAYS = 7000;
/** And the words on the way back stay beside their button this long, after somebody has sent them away. */
const NAMED = 6000;
/** What can be pressed on a page. When one of these lies under the figure, a press on the figure is a press on it. */
const PRESSED = "a, button, input, label, select, textarea, summary, [role=radio], [role=checkbox], [role=switch], [role=tab], [role=button]";

// Whether the visitor has sent them away. It is kept on this device, like the look.
const KEY = "small-me";
const watchers = new Set<() => void>();
let away: boolean | undefined;
const isAway = () => {
  if (away === undefined) {
    try {
      away = localStorage.getItem(KEY) === "away";
    } catch {
      away = false;
    }
  }
  return away;
};
const setAway = (next: boolean) => {
  away = next;
  try {
    if (next) localStorage.setItem(KEY, "away");
    else localStorage.removeItem(KEY);
  } catch {
    // It is still remembered until the page is left.
  }
  for (const watcher of watchers) watcher();
};
const watchAway = (watcher: () => void) => {
  watchers.add(watcher);
  return () => void watchers.delete(watcher);
};

const watchMotion = (watcher: () => void) => {
  const query = matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", watcher);
  return () => query.removeEventListener("change", watcher);
};

/**
 * Zuhayr in 3D once more, small, in the corner of the home page below the room and the film. They walk in, say a line about
 * the part of the page that is in view, and can be sent away. Only in the casual look, as the room is.
 */
const SmallMe = () => {
  const all = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const note = useRef<HTMLDivElement>(null);
  const scene = useRef<SmallZuhayr>(undefined);
  const making = useRef<Promise<SmallZuhayr>>(undefined);
  /** Whether they stand there already, so that a new line is something to tell and not something to walk in with. */
  const arrived = useRef(false);
  const id = useId();
  const casual = useIsCasual();
  const sentAway = useSyncExternalStore(watchAway, isAway, () => false);
  const still = useSyncExternalStore(watchMotion, () => matchMedia("(prefers-reduced-motion: reduce)").matches, () => true);
  /** The part of the page that lies across the middle of the window. */
  const [part, setPart] = useState<string>();
  /** Whether they are on the page, or on their way in or out. */
  const [shown, setShown] = useState(false);
  /** The part whose line is up. It comes down by itself when another part comes into view. */
  const [saidOf, setSaidOf] = useState<string>();
  const open = saidOf !== undefined && saidOf === part;
  /** Whether the visitor has closed a line themselves. After that, no line opens by itself. */
  const quiet = useRef(false);
  /** The parts whose line has opened by itself. Each does that once, and after that it waits to be asked for. */
  const told = useRef(new Set<string>());
  const here = useRef(part);
  /** Whether they were sent away a moment ago, which is when the way back says what it is. */
  const [fresh, setFresh] = useState(false);

  const line = part ? LINES[part] : undefined;
  const wanted = casual && !still && Boolean(line);
  const present = wanted && !sentAway;

  useEffect(() => {
    const parts = document.querySelectorAll<HTMLElement>("main > [id], main > [data-part]");
    const watch = new IntersectionObserver(
      (entries) => {
        for (const { isIntersecting, target } of entries) {
          if (!isIntersecting) continue;
          const next = target.id || (target as HTMLElement).dataset.part;
          setPart(next);
          // A line that was up belongs to the part that has gone, and does not wait there for the visitor to come back.
          setSaidOf((was) => (was === next ? was : undefined));
        }
      },
      { rootMargin: "-55% 0px -45% 0px" }
    );
    for (const each of parts) watch.observe(each);
    return () => watch.disconnect();
  }, [casual]);

  useEffect(() => {
    here.current = part;
  }, [part]);

  /** Opens the line of the part in view, if it has something new to say. */
  const speak = useCallback(() => {
    const now = here.current;
    if (quiet.current || !now || told.current.has(now)) return false;
    told.current.add(now);
    setSaidOf(now);
    return true;
  }, []);

  // They come when there is something to say, and go when there is not.
  useEffect(() => {
    if (!present) return;
    let left = false;
    const enter = async () => {
      making.current ??= import("@/lib/desk/small").then(({ createSmallZuhayr }) => createSmallZuhayr(canvas.current!));
      const made = (scene.current = await making.current);
      if (left) return;
      setShown(true);
      await made.come();
      if (left) return;
      arrived.current = true;
      speak();
    };
    // Without 3D there is nobody, and nothing is missing from the page.
    enter().catch(() => (making.current = undefined));
    return () => {
      left = true;
      arrived.current = false;
      setSaidOf(undefined);
      void scene.current?.leave().then((out) => out && setShown(false));
    };
  }, [present, speak]);

  // A new part of the page: they point at it and say its line, the first time.
  useEffect(() => {
    if (!arrived.current || !line) return;
    if (speak()) scene.current?.tell();
  }, [line, speak]);

  useEffect(() => {
    if (!open) return;
    const timer = setInterval(() => {
      if (!note.current?.matches(":hover, :focus-within")) setSaidOf(undefined);
    }, STAYS);
    return () => clearInterval(timer);
  }, [open, line]);

  useEffect(() => {
    if (!shown) return;
    const follow = (event: PointerEvent) => scene.current?.follow(event.clientX, event.clientY);
    const resize = new ResizeObserver(() => scene.current?.resize());
    resize.observe(canvas.current!);
    addEventListener("pointermove", follow, { passive: true });
    return () => {
      resize.disconnect();
      removeEventListener("pointermove", follow);
    };
  }, [shown]);

  useEffect(
    () => () => {
      void making.current?.then((made) => made.dispose()).catch(() => {});
    },
    []
  );

  // A message or a request for a call has reached Zuhayr, and they are glad of it.
  useEffect(() => {
    const cheer = () => {
      // The line was about the form, which has gone.
      setSaidOf(undefined);
      scene.current?.cheer();
    };
    addEventListener(SENT, cheer);
    return () => removeEventListener(SENT, cheer);
  }, []);

  useEffect(() => {
    if (!fresh) return;
    const timer = setTimeout(() => setFresh(false), NAMED);
    return () => clearTimeout(timer);
  }, [fresh]);

  const press = (event: MouseEvent) => {
    // They stand on the page, so a link or a box can lie under them. It still answers.
    const under = event.detail ? document.elementsFromPoint(event.clientX, event.clientY).find((each) => !all.current?.contains(each)) : undefined;
    const meant = under?.closest<HTMLElement>(PRESSED);
    if (meant) return meant.click();
    quiet.current = open;
    if (!open) scene.current?.wave();
    setSaidOf(open ? undefined : part);
  };

  const hide = () => {
    setFresh(true);
    setAway(true);
  };

  const bringBack = () => {
    quiet.current = false;
    if (part) told.current.delete(part);
    setAway(false);
  };

  return (
    <aside ref={all} aria-label="Zuhayr, in small" className={styles.small} data-shown={shown || undefined}>
      <canvas ref={canvas} aria-hidden="true" className={styles.stage} />
      {shown && present && (
        <button type="button" aria-expanded={open} aria-controls={id} onClick={press} className={styles.figure}>
          <span className="sr-only">What I say about this part of the page</span>
        </button>
      )}
      {open && line && (
        <div ref={note} id={id} className={styles.note}>
          <p>{line.says}</p>
          <p className={styles.ways}>
            {line.link && (
              <SiteLink href={line.link.href} className="link font-semibold">
                {line.link.label}
              </SiteLink>
            )}
            <button type="button" onClick={hide} className="link">
              Hide me
            </button>
          </p>
        </div>
      )}
      {wanted && sentAway && !shown && (
        <button type="button" onClick={bringBack} className={styles.back} data-fresh={fresh || undefined}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <circle cx="12" cy="8" r="3.6" />
            <path d="M4.5 20.5c.9-4 3.8-6 7.5-6s6.6 2 7.5 6" />
          </svg>
          <span className={styles.name}>Bring me back</span>
        </button>
      )}
    </aside>
  );
};

export default SmallMe;
