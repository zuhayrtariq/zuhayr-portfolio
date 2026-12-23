import Say from "@/components/site/say";
import { RUNS_ON, STICKERS, UPDATED } from "@/constants/stickers";
import Lid from "./lid";

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const list = new Intl.ListFormat("en-GB", { type: "conjunction" });

/** What Zuhayr builds with, and how new it is. */
const Tools = () => (
  <section id="tools" aria-labelledby="tools-title" className="overflow-clip bg-ground">
    <div className="shell py-20 lg:py-32">
      <Lid stickers={STICKERS}>
        <h2 id="tools-title" className="text-h2 casual:max-w-[11ch]">
          What I build with
        </h2>
        <p className="mt-7 max-w-[34ch] text-lead">
          <Say
            casual="If I put a sticker on a laptop for every tool I use, it would look like this. Press one and I’ll tell you what it’s for."
            professional="These are the tools I use most. Press one to see what I use it for."
          />
        </p>
      </Lid>
      <p className="mt-12 max-w-[62ch] lg:mt-16">
        I keep it all current. The site you’re on runs on {list.format(RUNS_ON.map(({ name, version }) => `${name} ${version}`))}
        , and I last updated it on {day.format(new Date(UPDATED))}.
      </p>
    </div>
  </section>
);

export default Tools;
