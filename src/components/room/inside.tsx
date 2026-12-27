"use client";

import LocalTime from "@/components/home/local-time";
import { SiteLink, useAudience } from "@/components/site/audience";
import Rocker from "@/components/site/rocker";
import { CARE, DOORS, FULL, THINGS, type Beat, type Care, type Stop, type ThingId, type ThingWords } from "@/constants/tour";
import type { Experience } from "@/lib/room/experience";
import { printPhoto } from "@/lib/room/print";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type RefObject } from "react";
import { useCinema } from "./cinema";
import Photo, { TITLE } from "./photo";
import styles from "./tour.module.css";

/** What a visitor can do: follow the tour, or walk around alone. */
export type Way = "tour" | "free";

const IDS = Object.keys(THINGS) as ThingId[];

const CARES = Object.keys(CARE) as Care[];

/** The things beside whose text one can change the time of day. */
const OF_THE_HOUR: (ThingId | null)[] = [null, "window", "clock", "lamp", "sign"];

const HOURS = ["Afternoon", "Evening", "Night"];

/** The part of the day in words, for people who cannot see the light change. */
const partOf = (hour: number) => HOURS[hour < 0.25 ? 0 : hour < 0.62 ? 1 : 2];

/** What is said about something, with the words of a client if there are any. */
const Words = ({ text, quote }: Pick<Beat, "text" | "quote">) => (
  <>
    {text && <p>{text}</p>}
    {quote && (
      <blockquote>
        <p>“{quote.text}”</p>
        <footer>{quote.from}</footer>
      </blockquote>
    )}
  </>
);

/** Everything around the picture while the visitor is in the room: the words, the controls, and the names of the things. */
const Inside = ({ room, way, stops, ears }: { room: Experience; way: Way; stops: Stop[]; ears: RefObject<AudioContext | undefined> }) => {
  const { director, sound, hands } = room;
  const { mode, stop, beat, playing, over, card, item, doing, count, full, hour, lamps, sign } = useSyncExternalStore(director.scene.subscribe, director.scene.get);
  const { on, piece } = useSyncExternalStore(sound.state.subscribe, sound.state.get);
  const [pointed, setPointed] = useState<ThingId | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLElement>(null);
  const tags = useRef<HTMLDivElement>(null);
  const free = mode === "free";
  const { wide, idle, turn } = useCinema();
  const direct = useAudience() === "direct";
  const [print, setPrint] = useState<HTMLCanvasElement | null>(null);
  /** The photo from the end of the tour. It waits until somebody asks for it. */
  const [kept, keep] = useState<HTMLCanvasElement | null>(null);
  /** Everybody comes together for a photo, and nothing may stand in front of them. */
  const posing = doing === "photo" && !print;

  useEffect(() => {
    scrollTo({ top: 0, behavior: "instant" });
    panel.current?.focus({ preventScroll: true });
    if (ears.current) sound.turn(true, ears.current);
    if (way === "free") {
      director.explore();
      const door = DOORS[location.hash.slice(1)];
      if (door) director.use(door.thing);
      return;
    }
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
      // Muezza sits at the lower edge of the photo, and the countdown stands under her. An upright phone has room for it anyway.
      if (posing) room.frame(0, innerWidth < innerHeight * 0.65 ? 0.04 : 0.25);
      else if (wide) room.frame(0, ((innerHeight - top) / innerHeight) * (innerWidth < innerHeight || innerHeight < 500 ? 0.85 : 0.42));
      else if (width > innerWidth * 0.7) room.frame(0, (innerHeight - top) / innerHeight - 0.06);
      else room.frame(((left + right) / innerWidth) * 0.42 + 0.02, (below / innerHeight) * 0.35);
    };
    const watch = new ResizeObserver(place);
    watch.observe(box);
    watch.observe(root.current!);
    return () => watch.disconnect();
  }, [room, wide, posing]);

  // The photo is taken by the room, at the end of the countdown.
  useEffect(() => {
    director.whenPhoto(() => {
      room.world.play("shutter");
      const photo = printPhoto(room, TITLE, direct ? "zuhayrr.com/room" : undefined);
      if (director.scene.get().mode === "free") setPrint(photo);
      else keep(photo);
    });
    return () => director.whenPhoto(() => {});
  }, [room, director, direct]);

  // What changes with every picture goes past React: how much of the time for the words is over, and where the names are.
  useEffect(
    () =>
      room.watch(() => {
        panel.current?.style.setProperty("--read", director.progress.toFixed(3));
        const box = tags.current;
        if (!box) return;
        const { clientWidth: wide, clientHeight: high } = box;
        // Whoever has their hands full does not reach for anything else.
        const near = director.scene.get().doing ? null : director.near;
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

  const { title, text, quote, link, leave } = stops[stop].beats[beat];
  const last = stop === stops.length - 1 && beat === stops[stop].beats.length - 1;

  /** What pressing a thing a second time does. */
  const again = card && { player: on ? "Play the next record" : "Play the music", lamp: `Switch the lamps ${lamps ? "off" : "on"}`, sign: `Switch the sign ${sign ? "off" : "on"}`, globe: "Turn the globe", padel: "Throw the ball for Muezza", medal: "Turn the medal" }[card as string];
  /** Where one can check what a thing says, on a page of this site. */
  const words: ThingWords | null = card ? THINGS[card] : null;
  /** What an opened thing has to choose from, and what is said about the part that is shown. */
  const items = item === null ? [] : (words?.items ?? []);
  const part = item === null || !words ? null : (items[item] ?? words);
  const proof = (part ?? words)?.link;
  /** What the visitor does for Muezza while her card is open. */
  const care: Care | null = card !== "cat" ? null : doing === "feed" || doing === "play" ? doing : "stroke";
  /** During the tour only Muezza has a name in the picture, while somebody points at her. */
  const names = free ? (item === null ? IDS : []) : pointed === "cat" ? (["cat"] as const) : [];

  return (
    <div ref={root} className={styles.inside} data-pointed={pointed ? "" : undefined} data-free={free ? "" : undefined} data-wide={wide ? "" : undefined} data-idle={idle ? "" : undefined} data-posing={posing ? "" : undefined}>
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
            <span className={styles.short}>Sound</span>
          </Rocker>
          <button type="button" className={`${styles.tool} ${styles.full}`} aria-pressed={wide} title="Full screen (F)" onClick={() => turn(!wide)}>
            <svg aria-hidden="true" viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d={wide ? "M7 1v6H1M13 1v6h6M7 19v-6H1M13 19v-6h6" : "M1 7V1.5h6M19 7V1.5h-6M1 13v5.5h6M19 13v5.5h-6"} />
            </svg>
            <span className="sr-only">Full screen</span>
          </button>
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
            <div key={`${care ?? card} ${item}`} className={styles.says}>
              <h2 className="text-h3">{part ? part.title : care ? CARE[care].title : card ? THINGS[card].title : "Look around"}</h2>
              {part ? (
                <Words {...part} />
              ) : care ? (
                <p>{care === "feed" && full ? FULL : CARE[care].text}</p>
              ) : card === "clock" ? (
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
              <Words text={text} quote={quote} />
            </div>
          )}
        </div>

        {free ? (
          <>
            {proof && (
              <p className={styles.link}>
                <SiteLink href={proof.href} className="link font-semibold">
                  {proof.name}
                </SiteLink>
              </p>
            )}
            {items.length > 0 && card && (
              <ul aria-label={THINGS[card].name} className={styles.choices}>
                {items.map(({ title }, index) => (
                  <li key={title}>
                    <button type="button" aria-current={index === item ? "true" : undefined} onClick={() => director.open(card, index)}>
                      {title}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {care ? (
              <p className={styles.controls}>
                {CARES.map((one) => (
                  <button key={one} type="button" className={one === care ? "button" : styles.control} disabled={one === "feed" && full} onClick={() => director.care(one)}>
                    {CARE[one].name}
                  </button>
                ))}
                <button type="button" className={styles.control} onClick={() => director.close()}>
                  Close
                </button>
              </p>
            ) : !card ? (
              <p className={`${styles.controls} ${styles.ideas}`}>
                <button type="button" className={styles.control} disabled={full} onClick={() => director.care("feed")}>
                  Feed Muezza
                </button>
                <button type="button" className={styles.control} onClick={() => director.care("play")}>
                  Throw her the ball
                </button>
                <button type="button" className={styles.control} onClick={() => director.photo()}>
                  Take a photo
                </button>
              </p>
            ) : (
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
            {OF_THE_HOUR.includes(card) && (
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
            )}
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
            {leave && (
              <p className={styles.link}>
                <button type="button" className="button" onClick={() => director.explore()}>
                  {leave}
                </button>
              </p>
            )}
            <p className={styles.controls}>
              <button type="button" className={styles.control} disabled={!stop && !beat} onClick={() => director.back()}>
                Back
              </button>
              {last ? (
                <>
                  {kept && (
                    <button type="button" className={styles.control} onClick={() => setPrint(kept)}>
                      See our photo
                    </button>
                  )}
                  <button type="button" className={styles.control} disabled={!over && !kept} onClick={() => director.explore()}>
                    Look around
                  </button>
                </>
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

      {names.length > 0 && (
        <div ref={tags} className={styles.tags}>
          {names.map((id) => (
            <button
              key={id}
              type="button"
              tabIndex={free ? undefined : -1}
              data-thing={id}
              data-away=""
              data-pointed={pointed === id ? "" : undefined}
              aria-current={card === id ? "true" : undefined}
              className={styles.tag}
              onClick={() => use(id)}
              onFocus={(event) => event.currentTarget.matches(":focus-visible") && director.turnTo(id)}
            >
              {id === "cat" ? (
                <svg aria-hidden="true" viewBox="0 0 24 24" className={styles.paw}>
                  <path d="M12 11.2c-3 0-6.4 3.6-6.4 6.6 0 1.8 1.3 2.7 2.9 2.7 1.4 0 2.2-.7 3.5-.7s2.1.7 3.5.7c1.6 0 2.9-.9 2.9-2.7 0-3-3.4-6.6-6.4-6.6z" />
                  <ellipse cx="4.2" cy="10.8" rx="2" ry="2.7" transform="rotate(-24 4.2 10.8)" />
                  <ellipse cx="9" cy="6" rx="2.1" ry="3" transform="rotate(-8 9 6)" />
                  <ellipse cx="15" cy="6" rx="2.1" ry="3" transform="rotate(8 15 6)" />
                  <ellipse cx="19.8" cy="10.8" rx="2" ry="2.7" transform="rotate(24 19.8 10.8)" />
                </svg>
              ) : (
                <span aria-hidden="true" className={styles.dot} />
              )}
              <span className={styles.label}>{free ? THINGS[id].name : "Stroke Muezza"}</span>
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

      {posing && (
        <div role="status" className={styles.posing}>
          {count ? (
            <span key={count} className={styles.count}>
              {count}
            </span>
          ) : (
            <span className={styles.ask}>Everybody is getting ready for the photo.</span>
          )}
        </div>
      )}
      {(print ?? kept) && <div key={kept && !print ? "kept" : "print"} aria-hidden="true" className={styles.flash} />}
      {print && (
        <Photo
          print={print}
          onClose={() => {
            setPrint(null);
            if (doing === "photo") director.close();
            panel.current?.focus({ preventScroll: true });
          }}
          onAgain={() => {
            setPrint(null);
            director.close();
            director.photo();
          }}
        />
      )}
    </div>
  );
};

export default Inside;
