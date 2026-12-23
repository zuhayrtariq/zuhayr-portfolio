"use client";

import { DESIGNS } from "@/constants/designs";
import Image from "next/image";
import { useState } from "react";
import styles from "./past-designs.module.css";

/** How each print lies in the pile: turned by some degrees and pushed a little, as a share of its size. */
const LIE = [
  [-2.4, -1.5, 1.2],
  [1.8, 1.6, -1],
  [-1.1, 0.8, 1.8],
  [2.6, -1, -1.6],
  [-1.9, 1.4, 0.4],
  [1.2, -1.8, 1],
  [0.9, 1.2, -0.6],
  [-0.7, 0, 0],
];

/** The site's earlier designs as a pile of prints. Picking one puts it on top. */
const PastDesigns = () => {
  // The order of the pile, from the bottom to the top.
  const [order, setOrder] = useState(DESIGNS.map(({ slug }) => slug));
  const [moved, setMoved] = useState(false);
  const top = order.at(-1);

  return (
    <section aria-labelledby="designs-title" className="overflow-clip bg-ink text-white">
      <div className="shell grid gap-x-16 gap-y-10 py-20 lg:grid-cols-12 lg:items-center lg:py-28">
        <div className="lg:order-2 lg:col-span-7">
          <div className={styles.pile} data-moved={moved || undefined}>
            {DESIGNS.map(({ slug, when }, index) => {
              const [turn, x, y] = LIE[index];
              return (
                <Image
                  key={slug}
                  src={`/designs/${slug}.webp`}
                  alt={slug === top ? `The front page of this site in ${when}.` : ""}
                  width={1440}
                  height={900}
                  sizes="(min-width: 1024px) 54vw, 92vw"
                  data-top={slug === top || undefined}
                  className={styles.print}
                  style={{ zIndex: order.indexOf(slug), rotate: `${turn}deg`, translate: `${x}% ${y}%` }}
                />
              );
            })}
          </div>
        </div>
        <div className="lg:col-span-5">
          <h2 id="designs-title" className="text-h2">
            Eight designs I threw away
          </h2>
          <p className="mt-6 max-w-[44ch]">
            The first one lasted more than a year and a half. Then I went through seven in under two months. You’re on
            number nine.
          </p>
          <fieldset className="mt-8">
            <legend className="sr-only">Pick a design to put it on top of the pile</legend>
            {DESIGNS.map(({ slug, when, what }) => (
              <label key={slug} className={styles.row}>
                <input
                  type="radio"
                  name="design"
                  value={slug}
                  checked={slug === top}
                  onChange={() => {
                    setMoved(true);
                    setOrder((pile) => [...pile.filter((item) => item !== slug), slug]);
                  }}
                />
                <span>
                  <strong className="font-semibold">{when}.</strong> {what}
                </span>
              </label>
            ))}
          </fieldset>
        </div>
      </div>
    </section>
  );
};

export default PastDesigns;
