"use client";

import { GROUND_KEY, GROUNDS } from "@/constants/grounds";
import { switchLook } from "@/components/site/look";
import Say from "@/components/site/say";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { useEffect, useRef, useState } from "react";

/** Repaints the whole site, and remembers the colour on this device. */
const PaintPots = () => {
  const [chosen, setChosen] = useState(GROUNDS[0].name);
  const pots = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const now = getComputedStyle(document.documentElement).getPropertyValue("--paint-ground").trim().toLowerCase();
    const pot = GROUNDS.find(({ ground }) => ground === now);
    // The colour from an earlier visit is already on the page. The picker catches up with it.
    const frame = requestAnimationFrame(() => pot && setChosen(pot.name));
    return () => cancelAnimationFrame(frame);
  }, []);

  const paint = (name: string) => {
    const { ground, pale } = GROUNDS.find((pot) => pot.name === name)!;
    const { style } = document.documentElement;
    style.setProperty("--paint-ground", ground);
    style.setProperty("--paint-pale", pale);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", ground);
    setChosen(name);
    void switchLook("casual", pots.current!);
    if (name === GROUNDS[0].name) localStorage.removeItem(GROUND_KEY);
    else localStorage.setItem(GROUND_KEY, JSON.stringify({ ground, pale }));
  };

  return (
    <section aria-labelledby="paint-title" className="bg-ground transition-colors duration-500 ease-out">
      <div className="shell grid gap-x-12 gap-y-10 py-20 lg:grid-cols-12 lg:py-28">
        <div className="lg:col-span-5">
          <h2 id="paint-title" className="text-h2 lg:text-[3.25rem]">
            Repaint the place
          </h2>
          <p className="mt-6 max-w-[40ch]">
            <Say
              casual="I went with marigold. If you’d have gone with something else, change it. The whole site keeps your colour until you pick another."
              professional="The professional version keeps to its own colours. Pick one of these and the site goes casual again, in that colour."
            />
          </p>
        </div>
        <RadioGroup
          ref={pots}
          aria-labelledby="paint-title"
          value={chosen}
          onValueChange={(value) => paint(value as string)}
          className="grid grid-cols-3 gap-3 lg:col-span-7 lg:gap-4"
        >
          {GROUNDS.map(({ name, ground }) => (
            <Radio.Root
              key={name}
              value={name}
              aria-label={name}
              className="group flex aspect-[4/3] flex-col justify-end border-2 border-ink/30 p-3 text-left transition-[border-color,scale] duration-150 ease-out hover:border-ink active:scale-98 data-checked:border-ink lg:p-4"
              style={{ background: ground }}
            >
              <span className="font-semibold decoration-2 underline-offset-4 group-data-checked:underline">{name}</span>
            </Radio.Root>
          ))}
        </RadioGroup>
      </div>
    </section>
  );
};

export default PaintPots;
