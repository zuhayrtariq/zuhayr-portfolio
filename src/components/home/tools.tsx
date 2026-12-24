import { SiteLink } from "@/components/site/audience";
import { RUNS_ON, STICKERS, UPDATED } from "@/constants/stickers";
import Lid from "./lid";

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const list = new Intl.ListFormat("en-GB", { type: "conjunction" });

/** What Zuhayr builds with, and how new it is. */
const Tools = () => (
  <section data-only="casual" data-part="tools" aria-labelledby="tools-title" className="overflow-clip bg-ground">
    <div className="shell py-20 lg:py-32">
      <Lid stickers={STICKERS}>
        <h2 id="tools-title" className="max-w-[11ch] text-h2">
          What I build with
        </h2>
        <p className="mt-7 max-w-[34ch] text-lead">
          I compare the tools before each project, so you get the ones that fit the job and your budget. Select one to see what I use it for.
        </p>
      </Lid>
      <p className="mt-12 max-w-[62ch] lg:mt-16">
        I follow new releases and keep my projects up to date. This site runs on {list.format(RUNS_ON.map(({ name, version }) => `${name} ${version}`))}
        , and I last updated it on {day.format(new Date(UPDATED))}.{" "}
        <SiteLink href="/room#claude" className="link font-semibold">
          Watch me build a feature with Claude Code in the 3D tour
        </SiteLink>
      </p>
    </div>
  </section>
);

export default Tools;
