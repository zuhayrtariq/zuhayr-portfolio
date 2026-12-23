"use client";

import { switchZ, useZ } from "@/components/site/z-site";
import { zName, type ZName } from "@/lib/z-name";
import { useState } from "react";

const TRY = ["Netflix", "Uber", "Google Maps", "Spotify"];

const remarkOn = (typed: string, { name, like }: ZName) => {
  if (/^zuhayr/i.test(typed.trim())) return "That one’s taken.";
  if (/^z/i.test(typed.trim())) return "It has a Z already. I’d leave it alone.";
  if (like) return `The same thing I did for ${like}.`;
  return `I haven’t done one like ${name} yet.`;
};

/** Roughly how wide a name is set in the display type, in ems. */
const widthOf = (name: string) =>
  [...name].reduce((sum, letter) => sum + (/[mwMW]/.test(letter) ? 1.06 : /[iljfrt.'’ I]/.test(letter) ? 0.42 : /[A-Z]/.test(letter) ? 0.8 : 0.68), 0);

/** Renames whatever the visitor types the way Zuhayr names his own projects. */
const ZNamer = () => {
  const [typed, setTyped] = useState(TRY[0]);
  const result = zName(typed);
  const everywhere = useZ();

  return (
    <section aria-labelledby="z-title" className="overflow-clip bg-second">
      <div className="shell py-20 lg:py-28">
        <div className="grid gap-x-12 gap-y-9 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <h2 id="z-title" className="text-h2">
              I put a Z on things
            </h2>
            <p className="mt-6 max-w-[44ch]">
              ZFit, ZeeTube, Zee Docs and Zee Store are all real names of things I’ve built. Type the name of any app,
              or of the one you’re planning, and this is what I’d have called it.
            </p>
          </div>
          <div className="lg:col-span-5 lg:col-start-8 lg:self-end">
            <label htmlFor="z-name" className="font-semibold">
              Name of the app
            </label>
            <input
              id="z-name"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              onFocus={(event) => event.target.select()}
              maxLength={28}
              autoComplete="off"
              spellCheck={false}
              className="mt-2 block w-full border-2 border-ink bg-white px-4 py-3.5 text-lead"
            />
            <p className="mt-3 flex flex-wrap gap-x-5 text-small">
              {TRY.map((name) => (
                <button key={name} type="button" onClick={() => setTyped(name)} className="link py-1.5">
                  {name}
                </button>
              ))}
            </p>
          </div>
        </div>
        <output htmlFor="z-name" aria-live="polite" className="@container mt-10 block lg:mt-14">
          <span
            className="block min-h-[1.1em] font-display leading-[1.1] tracking-tight whitespace-nowrap"
            style={{ fontSize: `min(19rem, ${(96 / widthOf(result?.name ?? "Zee")).toFixed(2)}cqw)` }}
          >
            {result?.name ?? "Zee"}
          </span>
          <span className="mt-3 block text-lead">{result ? remarkOn(typed, result) : "Type something and it gets a Z."}</span>
        </output>
        <p className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3">
          <button type="button" onClick={() => switchZ(!everywhere)} className="button">
            {everywhere ? "Take the Zs off my site" : "Put a Z on my whole site"}
          </button>
          <span className="max-w-[34ch] text-small">
            {everywhere ? "Have a look around. It stays on until you close the tab." : "Every page, every project, every button."}
          </span>
        </p>
      </div>
    </section>
  );
};

export default ZNamer;
