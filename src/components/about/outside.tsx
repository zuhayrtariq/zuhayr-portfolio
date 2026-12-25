import { COUNTRIES, TRAVELS } from "@/constants/outside";
import Image from "next/image";
import type { CSSProperties } from "react";
import paris from "../../../public/images/zuhayr-paris.jpg";
import styles from "./outside.module.css";

/** The holes of a padel racket: rows of them, fewer towards the top and the bottom. */
const HOLES = [4, 5, 6, 7, 6, 7, 6, 5, 4].flatMap((count, row) => Array.from({ length: count }, (_, index) => ({ x: 60 + (index - (count - 1) / 2) * 11.5, y: 20 + row * 10.4 })));

/** A padel racket and its ball. */
const Racket = () => (
  <svg aria-hidden="true" viewBox="0 0 166 232" className={styles.racket}>
    <path className={styles.rim} d="M60 2C96 2 116 28 116 62C116 96 96 116 82 136L71 154H49L38 136C24 116 4 96 4 62C4 28 24 2 60 2Z" />
    <path className={styles.face} d="M60 9C91 9 109 32 109 62C109 90 91 109 78 124H42C29 109 11 90 11 62C11 32 29 9 60 9Z" />
    <path className={styles.gap} d="M47 130H73L63 146H57Z" />
    {HOLES.map(({ x, y }) => (
      <circle key={`${x} ${y}`} className={styles.hole} cx={x} cy={y} r="2.7" />
    ))}
    <rect className={styles.grip} x="50.5" y="152" width="19" height="66" rx="4" />
    {[164, 176, 188, 200].map((y) => (
      <path key={y} className={styles.wrap} d={`M50.5 ${y + 5}L69.5 ${y - 3}`} />
    ))}
    <rect className={styles.rim} x="48" y="214" width="24" height="9" rx="3" />
    <circle className={styles.ball} cx="136" cy="204" r="19" />
    <path className={styles.seam} d="M121 192C131 197 134 207 129 221.500M151 192.500C143 198 141 207 146 220" />
  </svg>
);

/** What Zuhayr does when they are not working. The casual look has a suitcase with a sticker for every country, and the professional one a sentence. */
const Outside = () => (
  <section id="outside" aria-labelledby="outside-title" className="overflow-clip bg-pale professional:bg-white">
    <div className="shell grid gap-x-16 gap-y-14 py-20 lg:grid-cols-12 lg:items-center lg:py-32 professional:lg:items-start">
      <div className="lg:col-span-5">
        <h2 id="outside-title" className="text-h2">
          Outside work
        </h2>
        <p className="mt-7 max-w-[32ch] text-lead">I play padel, and I like to travel. So far I have been to {TRAVELS.length} countries.</p>
        <p className="mt-5 max-w-[46ch]">
          One of my laptops comes along, so clients can still reach me. At home in Karachi, my Persian cat Muezza keeps me company.
        </p>
        <div data-only="casual" className="mt-10 flex items-end gap-10">
          <Racket />
          <Image
            src={paris}
            alt="Zuhayr leaning on a railing at night in a dark brown jumper, with the Eiffel Tower lit up blue and orange behind."
            sizes="160px"
            className="w-[clamp(7rem,30vw,10rem)] rotate-3 border-6 border-white"
          />
        </div>
      </div>
      <p data-only="professional" className="text-[clamp(1.375rem,1rem+1.35vw,2.25rem)] leading-[1.38] tracking-[-0.012em] lg:col-span-7 lg:pt-3">
        {COUNTRIES[0].toUpperCase() + COUNTRIES.slice(1)}.
      </p>
      <div data-only="casual" className={`${styles.case} lg:col-span-7`}>
        <ul aria-label="Places I have travelled to" className={styles.side}>
          {TRAVELS.map(({ name, ground, text, shape, x, y, size, turn }) => (
            <li
              key={name}
              data-shape={shape}
              style={
                {
                  "--x": x,
                  "--y": y,
                  "--size": size,
                  "--turn": turn,
                  "--letter": shape === "round" ? Math.min(0.24, 1.28 / name.length) : Math.min(0.19, 1.55 / name.length),
                  "--ground": ground,
                  "--print": text,
                } as CSSProperties
              }
            >
              {name}
            </li>
          ))}
        </ul>
      </div>
    </div>
  </section>
);

export default Outside;
