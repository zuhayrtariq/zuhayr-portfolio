"use client";

import LocalTime from "@/components/home/local-time";
import { SiteLink, useAudience } from "@/components/site/audience";
import Rocker from "@/components/site/rocker";
import { THINGS, type Stop, type ThingId, type ThingWords } from "@/constants/tour";
import type { Experience } from "@/lib/room/experience";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type RefObject } from "react";
import styles from "./tour.module.css";

/** What a visitor can do: follow the tour, or walk around alone. */
export type Way = "tour" | "free";

const IDS = Object.keys(THINGS) as ThingId[];

const HOURS = ["Afternoon", "Evening", "Night"];

/** The part of the day in words, for people who cannot see the light change. */
const partOf = (hour: number) => HOURS[hour < 0.25 ? 0 : hour < 0.62 ? 1 : 2];

/** Everything around the picture while the visitor is in the room: the words, the controls, and the names of the things. */
const Inside = ({ room, way, stops, ears }: { room: Experience; way: Way; stops: Stop[]; ears: RefObject<AudioContext | undefined> }) => {
  const { director, sound, hands } = room;
  const { mode, stop, beat, playing, over, card, hour, lamps, sign } = useSyncExternalStore(director.scene.subscribe, director.scene.get);
  const { on, piece } = useSyncExternalStore(sound.state.subscribe, sound.state.get);
  const [pointed, setPointed] = useState<ThingId | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLElement>(null);
  const tags = useRef<HTMLDivElement>(null);
  const free = mode === "free";
  const audience = useAudience();

  useEffect(() => {
    scrollTo({ top: 0, behavior: "instant" });
    panel.current?.focus({ preventScroll: true });
    if (ears.current) sound.turn(true, ears.current);
    if (way === "free") return director.explore();
    // An address such as /room#claude starts with that part.
    const wanted = stops.findIndex(({ id }) => `#${id}` === location.hash);
    director.show(Math.max(0, wanted));
  }, [director, sound, way, stops, ears]);

  // The picture moves out of the way of the words.
  useEffect(() => {
    const box = panel.current!;
    const place = () => {
      const { left, right, top, width } = box.getBoundingClientRect();
      const below = innerHeight - strip.current!.getBoundingClientRect().top;
      if (width > innerWidth * 0.7) room.frame(0, (innerHeight - top) / innerHeight - 0.06);
      else room.frame(((left + right) / innerWidth) * 0.42 + 0.02, (below / innerHeight) * 0.35);
    };
    const watch = new ResizeObserver(place);
    watch.observe(box);
    watch.observe(root.current!);
    return () => watch.disconnect();
  }, [room]);

  // What changes with every picture goes past React: how much of the time for the words is over, and where the names are.
  useEffect(
    () =>
      room.watch(() => {
        panel.current?.style.setProperty("--read", director.progress.toFixed(3));
        const box = tags.current;
        if (!box) return;
        const { clientWidth: wide, clientHeight: high } = box;
        const { near } = director;
        for (const tag of box.children as HTMLCollectionOf<HTMLElement>) {
          const id = tag.dataset.thing as ThingId;
          const place = director.mark(id);
          tag.toggleAttribute("data-away", !place);
          tag.toggleAttribute("data-near", id === near);
          if (!place) continue;
          tag.style.translate = `${(place.x * wide).toFixed(1)}px ${(place.y * high).toFixed(1)}px`;
          // Close to the top of the window there is no space above the dot.
          tag.toggleAttribute("data-under", place.y * high < 112);
        }
      }),
    [room, director],
  );

  // On a phone the strip is wider than the window, and follows the tour.
  useEffect(() => {
    const bar = strip.current!;
    const now = bar.querySelector<HTMLElement>("[aria-current]");
    if (now) bar.scrollTo({ left: now.offsetLeft - (bar.clientWidth - now.offsetWidth) / 2, behavior: "smooth" });
  }, [stop, free]);

  const use = useCallback(
    (id: ThingId) => {
      if (id === "player" && !sound.state.get().on) sound.turn(true);
      director.use(id);
    },
    [director, sound],
  );

  useEffect(() => hands.tell(setPointed, use), [hands, use]);

  const { title, text, quote, link } = stops[stop].beats[beat];
  const last = stop === stops.length - 1 && beat === stops[stop].beats.length - 1;

  /** What pressing a thing a second time does. */
  const again = card && { player: on ? "Play the next record" : "Play the music", lamp: `Switch the lamps ${lamps ? "off" : "on"}`, sign: `Switch the sign ${sign ? "off" : "on"}`, globe: "Turn the globe", cat: "Stroke Muezza", medal: "Turn the medal" }[card as string];
  /** Where one can check what a thing says. The copy of the site for Upwork has no links that lead away from it. */
  const words: ThingWords | null = card ? THINGS[card] : null;
  const proof = audience === "direct" ? words?.link : undefined;

  return (
    <div ref={root} className={styles.inside} data-pointed={free && pointed ? "" : undefined} data-free={free ? "" : undefined}>
      <h1 className="sr-only">My room in 3D</h1>
      <div className={styles.top}>
        <SiteLink href="/" className={styles.name}>
          Zuhayr<span className="max-sm:sr-only"> Tariq</span>
        </SiteLink>
        <div className={styles.tools}>
          <button type="button" className={styles.tool} onClick={() => (free ? director.resume() : director.explore())}>
            <span>
              {free ? "Continue the tour" : "Look around"}
              {!free && <span className="max-sm:sr-only"> by yourself</span>}
            </span>
          </button>
          <Rocker on={on} onSwitch={(next) => sound.turn(next)} className={styles.tool}>
            Sound
          </Rocker>
          {on && (
            <p className={styles.record}>
              <span aria-hidden="true" className={styles.disc} />
              <span className="sr-only">The record that plays is </span>
              <span key={piece}>{piece}</span>
            </p>
          )}
        </div>
      </div>

      <div ref={panel} tabIndex={-1} className={styles.panel}>
        <div aria-live="polite">
          {free ? (
            <div key={card ?? "none"} className={styles.says}>
              <h2 className="text-h3">{card ? THINGS[card].title : "Look around"}</h2>
              {card === "clock" ? (
                <p>
                  <LocalTime />
                </p>
              ) : card ? (
                <p>{THINGS[card].text}</p>
              ) : (
                <>
                  <p className={styles.mouse}>Click the floor to walk there, or use the arrow keys. Drag to turn the view, and scroll to come closer. Click a thing to find out what it is.</p>
                  <p className={styles.finger}>Tap the floor to walk there. Drag to turn the view, and pinch to come closer. Tap a thing to find out what it is.</p>
                </>
              )}
            </div>
          ) : (
            <div key={`${stop}-${beat}`} className={styles.says}>
              <h2 className="text-h3">{title}</h2>
              {text && <p>{text}</p>}
              {quote && (
                <blockquote>
                  <p>“{quote.text}”</p>
                  <footer>{quote.from}</footer>
                </blockquote>
              )}
            </div>
          )}
        </div>

        {free ? (
          <>
            {proof && (
              <p className={styles.link}>
                <a href={proof.href} target="_blank" rel="noopener noreferrer" className="link font-semibold">
                  {proof.name}
                </a>
              </p>
            )}
            {card && (
              <p className={styles.controls}>
                {again && (
                  <button type="button" className="button" onClick={() => use(card)}>
                    {again}
                  </button>
                )}
                {card === "chair" && (
                  <a href="#ask" className="button">
                    Ask a question
                  </a>
                )}
                <button type="button" className={styles.control} onClick={() => director.close()}>
                  Close
                </button>
              </p>
            )}
            <label className={styles.hour}>
              <span>Time of day</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(hour * 100)}
                aria-valuetext={partOf(hour)}
                onChange={(event) => director.setHour(Number(event.target.value) / 100)}
                style={{ "--hour": hour } as CSSProperties}
              />
              <span aria-hidden="true" className={styles.hours}>
                {HOURS.map((name) => (
                  <span key={name}>{name}</span>
                ))}
              </span>
            </label>
          </>
        ) : (
          <>
            {link && (
              <p className={styles.link}>
                {link.href.startsWith("http") || link.href.endsWith(".pdf") ? (
                  <a href={link.href} target="_blank" rel="noopener noreferrer" className={last ? "button" : "link font-semibold"}>
                    {link.name}
                  </a>
                ) : (
                  <SiteLink href={link.href} className={last ? "button" : "link font-semibold"}>
                    {link.name}
                  </SiteLink>
                )}
              </p>
            )}
            <p className={styles.controls}>
              <button type="button" className={styles.control} disabled={!stop && !beat} onClick={() => director.back()}>
                Back
              </button>
              {last ? (
                <button type="button" className={styles.control} disabled={!over} onClick={() => director.show(0)}>
                  Watch again
                </button>
              ) : (
                <>
                  <button type="button" className={styles.control} onClick={() => director.play(!playing)}>
                    {playing ? "Pause" : "Play"}
                  </button>
                  <button type="button" className={styles.control} data-next="" onClick={() => director.next()}>
                    Next
                  </button>
                </>
              )}
            </p>
          </>
        )}
      </div>

      {free && (
        <div ref={tags} className={styles.tags}>
          {IDS.map((id) => (
            <button
              key={id}
              type="button"
              data-thing={id}
              data-away=""
              data-pointed={pointed === id ? "" : undefined}
              aria-current={card === id ? "true" : undefined}
              className={styles.tag}
              onClick={() => use(id)}
              onFocus={(event) => event.currentTarget.matches(":focus-visible") && director.turnTo(id)}
            >
              <span aria-hidden="true" className={styles.dot} />
              <span className={styles.label}>{THINGS[id].name}</span>
            </button>
          ))}
        </div>
      )}

      <nav ref={strip} aria-label="Parts of the tour" className={styles.strip}>
        {stops.map(({ id, name, beats }, index) => {
          const now = !free && index === stop;
          return (
            <button key={id} type="button" aria-current={now ? "step" : undefined} style={{ "--done": now ? (beat + 1) / beats.length : 0 } as CSSProperties} onClick={() => director.show(index)}>
              <span>{name}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};

export default Inside;
