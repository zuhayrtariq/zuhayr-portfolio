import Desk, { type ScreenProject } from "@/components/desk/desk";
import Showcase from "@/components/plain/showcase";
import Who from "@/components/plain/who";
import { SiteLink } from "@/components/site/audience";
import Hello from "@/components/site/hello";
import type { Focus } from "@/constants/focus";
import { CASES } from "@/constants/projects";
import { RECORD } from "@/constants/record";
import { HIRE_LABEL, SHORT_HIRE_LABEL } from "@/constants/site";
import type { Audience } from "@/lib/audience";
import About from "./about";
import BookCall from "./book-call";
import Contact from "./contact";
import ContactUpwork from "./contact-upwork";
import Record from "./record";
import RoomTeaser from "./room-teaser";
import SmallMe from "./small-me";

/** The products on the five screens, in the order the opening visits them. */
const ON_THE_DESK = ["starling-mx", "runes", "analytra", "hypecaster", "yip"];

/**
 * Both looks of the home page. Each has sections of its own, marked with `data-only`, and they share the ones that
 * hold what a visitor has filled in. Sections with the same `data-part` say the same thing in the two looks.
 */
const Home = ({ audience, focus }: { audience: Audience; focus?: Focus }) => {
  const order = [...new Set([...(focus?.order ?? []), ...ON_THE_DESK])];
  const products = order.map((slug) => CASES.find((project) => project.slug === slug)!);
  const screens = products.map(({ slug, title, summary, image, page }): ScreenProject => ({ slug, title, summary, image: image!, picture: page!.src }));

  return (
    <main id="main">
      <Desk projects={screens}>
        <h1 className="max-w-[5.6em] text-h1 max-sm:max-w-none">
          I’m Zuhayr. <span className="whitespace-nowrap">This is</span> <span className="whitespace-nowrap">my desk</span>
        </h1>
        <p className="mt-7 max-w-[28ch] text-lead max-sm:mt-5 lg:max-xl:max-w-[26ch]">
          {/* On a phone there are two lines for this, or it runs into the name on the wall. */}
          <Hello className="max-sm:hidden" />
          {focus ? (
            <>
              <span className="max-sm:hidden">I’m a full-stack developer in Karachi. </span>
              {focus.intro}
            </>
          ) : (
            <>
              I’m a full-stack developer in Karachi.{" "}
              <span className="max-sm:hidden">The screens show five products I built or lead.</span>
              <span className="sm:hidden">I built or lead what’s on these screens.</span>
            </>
          )}
        </p>
        <p className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-4 max-sm:mt-6 max-sm:gap-x-5">
          <SiteLink href="/room" className="button">
            Take the 3D tour
          </SiteLink>
          <a href="#contact" className="link py-3 font-semibold">
            <span className="max-sm:hidden">{HIRE_LABEL[audience]}</span>
            <span className="sm:hidden">{SHORT_HIRE_LABEL[audience]}</span>
          </a>
        </p>
      </Desk>
      <Showcase projects={products.map(({ slug, title, kind, page }) => ({ slug, title, kind, page: page! }))}>
        <h1 className="text-h1">
          I’m Zuhayr Tariq. I&nbsp;build web apps and AI&nbsp;products
        </h1>
        <div className="mt-6 flex flex-wrap items-end justify-between gap-x-16 gap-y-7 lg:flex-nowrap">
          <p className="max-w-[52ch] text-lead">
            <Hello />
            I’m the lead developer at Starling MX, and I’ve worked more than {RECORD.hours} hours for clients on Upwork since April 2025.{" "}
            {focus ? focus.intro : "All five of these are live."}
          </p>
          <p className="flex shrink-0 items-center gap-x-7 max-sm:gap-x-5">
            <a href="#contact" className="button">
              {HIRE_LABEL[audience]}
            </a>
            <SiteLink href="/room" className="link py-3 font-semibold">
              <span className="max-sm:sr-only">Take the </span>3D tour
            </SiteLink>
            <a href="#call" className="link py-3 font-semibold max-sm:hidden">
              Book a call
            </a>
          </p>
        </div>
      </Showcase>

      <RoomTeaser />

      <Record />
      <About />
      <Who />
      <BookCall />
      {audience === "upwork" ? <ContactUpwork /> : <Contact />}
      <SmallMe />
    </main>
  );
};

export default Home;
