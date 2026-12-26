"use client";

import { useLook } from "@/components/site/look";
import Rocker from "@/components/site/rocker";
import type { Stop, StopId } from "@/constants/tour";
import type { Experience } from "@/lib/room/experience";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import still from "../../../public/room/still.webp";
import Inside, { type Way } from "./inside";
import styles from "./tour.module.css";

const REDUCED = "(prefers-reduced-motion: reduce)";

/** How often the room is loaded again by itself after the graphics card has dropped it. */
const TRIES = 2;

/** The parts whose names do not read well after "Start with". */
const STARTS: Partial<Record<StopId, string>> = { why: "Start with my strengths", contact: "Start with how to hire me" };

/** The part of the address after the #, which only the browser knows. */
const watchHash = (changed: () => void) => {
  addEventListener("hashchange", changed);
  return () => removeEventListener("hashchange", changed);
};

/** Whether to wait with the download until somebody asks for the tour. */
const waits = () => matchMedia(REDUCED).matches || Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);

/**
 * The room as a place to walk through: a visitor comes in, and Zuhayr shows them around. The words are on the page
 * before the 3D is, and stay there where a browser cannot draw it.
 */
const Tour = ({ stops, children }: { stops: Stop[]; children: ReactNode }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const picture = useRef<HTMLImageElement>(null);
  const opening = useRef<AbortController>(undefined);
  const ears = useRef<AudioContext>(undefined);
  const [room, setRoom] = useState<Experience>();
  const [share, setShare] = useState(0);
  const [failed, setFailed] = useState(false);
  const [dropped, setDropped] = useState(0);
  const [sound, setSound] = useState(true);
  const [way, setWay] = useState<Way>();
  const look = useLook();
  // An address such as /room#cv starts with that part, and the button says so.
  const hash = useSyncExternalStore(watchHash, () => location.hash, () => "");
  const first = stops.find(({ id }, index) => index > 0 && `#${id}` === hash);
  // The address /room#muezza leads to her, and leaves out the tour.
  const cat = hash === "#muezza";
  const start = cat ? "Meet Muezza" : first ? (STARTS[first.id] ?? `Start with ${first.name[0].toLowerCase()}${first.name.slice(1)}`) : "Start the tour";

  /** Fetches the room and starts to draw it. */
  const open = useCallback(async () => {
    if (opening.current) return;
    const control = (opening.current = new AbortController());
    const { signal } = control;
    try {
      const [{ Experience }, { loadFonts, siteFonts }] = await Promise.all([import("@/lib/room/experience"), import("@/lib/room/pen")]);
      const fonts = siteFonts();
      await loadFonts(fonts);
      signal.throwIfAborted();
      const made = await Experience.open(canvas.current!, { base: "/room", stops, fonts, progress: setShare, signal });
      signal.addEventListener("abort", () => made.dispose());
      made.whenLost(() => {
        control.abort();
        opening.current = undefined;
        setRoom(undefined);
        setWay(undefined);
        setDropped((times) => times + 1);
      });
      made.start();
      setRoom(made);
    } catch (why) {
      if (signal.aborted) return;
      console.error(why);
      opening.current = undefined;
      setWay(undefined);
      setFailed(true);
    }
  }, [stops]);

  // A phone may drop the picture while another page is open. Then the room is loaded again, on a new canvas, once somebody is back.
  useEffect(() => {
    let begun = waits() || dropped > TRIES;
    const begin = () => {
      if (begun || document.hidden) return;
      begun = true;
      void open();
    };
    begin();
    document.addEventListener("visibilitychange", begin);
    return () => {
      document.removeEventListener("visibilitychange", begin);
      opening.current?.abort();
      opening.current = undefined;
    };
  }, [open, dropped]);

  useEffect(() => room?.wear(look), [room, look]);

  // Until the tour starts, the room stands beside the words, exactly where its picture is.
  useEffect(() => {
    if (!room || way) return;
    const box = picture.current!;
    const place = () => room.rest(box);
    place();
    const watch = new ResizeObserver(place);
    watch.observe(box);
    watch.observe(box.closest("section")!);
    return () => watch.disconnect();
  }, [room, way, look]);

  // The recordings are fetched last, because the room can do without them.
  useEffect(() => {
    if (room && sound && !waits()) room.sound.fetch().catch(() => {});
  }, [room, sound]);

  /** A page may only make sounds after somebody has pressed something, so this cannot wait until the room is there. */
  const listen = (on: boolean) => {
    if (on) {
      ears.current ??= new AudioContext();
      void ears.current.resume();
    } else {
      void ears.current?.close();
      ears.current = undefined;
    }
  };

  const go = (next: Way) => {
    listen(sound);
    setFailed(false);
    setWay(next);
    void open();
  };

  const inside = room && way;
  const loading = way && !room;

  return (
    <section aria-label="My room in 3D" className={styles.tour} data-live={room ? "" : undefined} data-inside={inside ? "" : undefined}>
      <div aria-hidden="true" className={styles.still}>
        <Image ref={picture} src={still} alt="" priority sizes="(max-aspect-ratio: 1 / 1) 100vw, 90vw" />
      </div>
      <canvas key={dropped} ref={canvas} aria-hidden="true" className={styles.canvas} />
      {inside ? (
        <Inside room={room} way={way} stops={stops} ears={ears} />
      ) : (
        <div className={`${styles.words} shell`}>
          <div>
            {children}
            <div className={styles.start}>
              <button type="button" className={`button ${styles.enter}`} aria-disabled={loading ? true : undefined} style={{ "--share": loading ? share : 1 } as React.CSSProperties} onClick={() => !loading && go(cat ? "free" : "tour")}>
                {loading ? `Loading the room, ${Math.round(share * 100)}%` : start}
              </button>
              <Rocker
                on={sound}
                onSwitch={(on) => {
                  setSound(on);
                  if (loading) listen(on);
                }}
                className={styles.sound}
              >
                Sound
              </Rocker>
            </div>
            <p className={styles.others}>
              <button type="button" className="link py-2 font-semibold" disabled={Boolean(loading)} onClick={() => go("free")}>
                Look around by yourself
              </button>
              <a href="#words" className="link py-2 font-semibold">
                Read it instead
              </a>
            </p>
            <p role="status" className={failed ? styles.failed : "sr-only"}>
              {failed ? "The room could not be shown in 3D in this browser. The whole tour is written out below, with a picture of each part." : loading ? "Loading the room." : ""}
            </p>
          </div>
        </div>
      )}
    </section>
  );
};

export default Tour;
