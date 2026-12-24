"use client";

import Image, { type StaticImageData } from "next/image";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import styles from "./film.module.css";

/** The seconds of the film that show one part of the tour. */
export interface Seconds {
  from: number;
  to: number;
}

interface FilmProps {
  /** What is there before the film plays, and where it cannot. */
  still: StaticImageData;
  alt: string;
  sizes: string;
  /** The part that plays again and again. Without it the whole film does. */
  part?: Seconds;
  /** Says how far the film is, for every picture that is drawn while it plays. */
  onTime?: (time: number) => void;
}

/** Whether the film waits until somebody asks for it. */
const waits = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches || Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);

const outside = (time: number, { from, to }: Seconds) => time < from || time > to - 0.08;

/** A silent film of the 3D tour that plays while it is in the window. `npm run trailer` makes it. */
const Film = ({ still, alt, sizes, part, onTime }: FilmProps) => {
  const film = useRef<HTMLVideoElement>(null);
  /** What the visitor has asked for with the button, if anything. */
  const asked = useRef<boolean>(undefined);
  const settle = useRef(() => {});
  const [playing, setPlaying] = useState(false);
  /** Whether it has a picture of its own to show. */
  const [live, setLive] = useState(false);

  const follow = useEffectEvent(() => {
    const video = film.current!;
    const time = video.currentTime;
    if (part && outside(time, part)) video.currentTime = part.from + 0.02;
    else if (!video.seeking && video.readyState > 1) setLive(true);
    onTime?.(time);
  });

  useEffect(() => {
    const video = film.current!;
    let near = false;
    let next = 0;

    const draw = () => {
      follow();
      next = video.paused ? 0 : requestAnimationFrame(draw);
    };
    settle.current = () => {
      if (near && !document.hidden && (asked.current ?? !waits())) video.play().catch(() => {});
      else video.pause();
    };
    const begin = () => {
      setPlaying(true);
      if (!next) draw();
    };
    const end = () => setPlaying(false);
    const seen = () => follow();
    const turn = () => settle.current();

    const watch = new IntersectionObserver(
      ([entry]) => {
        near = entry.isIntersecting;
        video.toggleAttribute("data-near", near);
        settle.current();
      },
      { threshold: 0.25 },
    );
    watch.observe(video);
    video.addEventListener("playing", begin);
    video.addEventListener("pause", end);
    video.addEventListener("seeked", seen);
    document.addEventListener("visibilitychange", turn);
    return () => {
      watch.disconnect();
      cancelAnimationFrame(next);
      video.removeEventListener("playing", begin);
      video.removeEventListener("pause", end);
      video.removeEventListener("seeked", seen);
      document.removeEventListener("visibilitychange", turn);
      video.pause();
    };
  }, []);

  useEffect(() => {
    const video = film.current!;
    // A film that stands still shows the middle of the part that is asked for.
    if (part && live && outside(video.currentTime, part)) video.currentTime = video.paused ? (part.from + part.to) / 2 : part.from + 0.02;
  }, [part, live]);

  return (
    <>
      <Image src={still} alt={alt} sizes={sizes} className={styles.picture} />
      <video
        ref={film}
        muted
        loop
        playsInline
        disablePictureInPicture
        disableRemotePlayback
        preload="none"
        aria-hidden="true"
        tabIndex={-1}
        data-live={live || undefined}
        className={`${styles.picture} ${styles.film}`}
      >
        <source src="/room/trailer.webm" type="video/webm; codecs=av01.0.08M.08" media="(min-width: 900px)" />
        <source src="/room/trailer.mp4" type="video/mp4" media="(min-width: 900px)" />
        <source src="/room/trailer-small.webm" type="video/webm; codecs=av01.0.04M.08" />
        <source src="/room/trailer-small.mp4" type="video/mp4" />
      </video>
      <button
        type="button"
        className={styles.pause}
        onClick={() => {
          asked.current = !playing;
          settle.current();
        }}
      >
        {playing ? "Pause" : "Play"}
        <span className="sr-only"> the film of the tour</span>
      </button>
    </>
  );
};

export default Film;
