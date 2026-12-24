import Desk, { type ScreenProject } from "@/components/desk/desk";
import Contracts from "@/components/plain/contracts";
import MoreWork from "@/components/plain/more-work";
import Process from "@/components/plain/process";
import Reviews from "@/components/plain/reviews";
import Showcase from "@/components/plain/showcase";
import Toolbox from "@/components/plain/toolbox";
import Who from "@/components/plain/who";
import Reasons from "@/components/plain/reasons";
import { SiteLink } from "@/components/site/audience";
import ProjectRows from "@/components/work/project-rows";
import type { Focus } from "@/constants/focus";
import { CASES } from "@/constants/projects";
import { RECORD } from "@/constants/record";
import { HIRE_LABEL, SHORT_HIRE_LABEL } from "@/constants/site";
import type { Audience } from "@/lib/audience";
import About from "./about";
import AiBill from "./ai-bill";
import BookCall from "./book-call";
import Clients from "./clients";
import Contact from "./contact";
import ContactUpwork from "./contact-upwork";
import LabTeaser from "./lab-teaser";
import Letter from "./letter";
import RoomTeaser from "./room-teaser";
import Tools from "./tools";
import Why from "./why";

/** The products on the five screens, in the order the opening visits them. */
const ON_THE_DESK = ["starling-mx", "runes", "analytra", "hypecaster", "yip"];

/**
 * Both looks of the home page. Each has sections of its own, marked with `data-only`, and they share the ones that
 * hold what a visitor has filled in. Sections with the same `data-part` say the same thing in the two looks.
 */
const Home = ({ audience, focus }: { audience: Audience; focus?: Focus }) => {
  const order = [...new Set([...(focus?.order ?? []), ...ON_THE_DESK])];
  const products = order.map((slug) => CASES.find((project) => project.slug === slug)!);
  const others = CASES.filter(({ slug }) => !order.includes(slug));
  const screens = products.map(({ slug, title, summary, image, page }): ScreenProject => ({ slug, title, summary, image: image!, picture: page!.src }));

  return (
    <main id="main">
      <Desk projects={screens}>
        <h1 className="text-h1">
          Come in and see how I would build your&nbsp;product
        </h1>
        <p className="mt-7 max-w-[28ch] text-lead max-sm:mt-5 lg:max-xl:max-w-[26ch]">
          {/* On a phone there are two lines for this, or it runs into the name on the wall. */}
          {focus ? (
            <>
              <span className="max-sm:hidden">I’m Zuhayr Tariq, a full-stack developer. </span>
              {focus.intro}
            </>
          ) : (
            <>
              I’m Zuhayr Tariq, a full-stack developer
              <span className="max-sm:hidden"> for web apps and AI features. My Job Success Score on Upwork is {RECORD.jobSuccess}.</span>
              <span className="sm:hidden"> with a {RECORD.jobSuccess} Job Success Score on Upwork.</span>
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
          I build your product <span className="whitespace-nowrap">from research</span> to&nbsp;launch
        </h1>
        <div className="mt-6 flex flex-wrap items-end justify-between gap-x-16 gap-y-7 lg:flex-nowrap">
          <p className="max-w-[52ch] text-lead">
            I’m Zuhayr Tariq, a full-stack developer for web apps, AI features and internal tools. I’m Top Rated Plus on Upwork, with a{" "}
            {RECORD.jobSuccess} Job Success Score.{" "}
            {focus ? focus.intro : "Here are five products I’ve built or lead."}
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

      <Why />
      <Reasons />

      <section data-only="casual" data-part="more" aria-labelledby="more-title" className="bg-white">
        <div className="shell py-20 lg:py-32">
          <h2 id="more-title" className="mb-12 max-w-[18ch] text-h2 lg:mb-16">
            More of my work
          </h2>
          <ProjectRows projects={others} audience={audience} />
          <p className="border-t border-ink/25 pt-8">
            <SiteLink href="/work" className="link font-semibold">
              See all the work
            </SiteLink>
          </p>
        </div>
      </section>
      <MoreWork projects={others} />

      <Contracts />
      <Clients />
      <Reviews />
      <Process />
      <Tools />
      <Toolbox />
      <AiBill />
      <Letter audience={audience} />
      <About />
      <Who />
      <LabTeaser />
      <BookCall />
      {audience === "upwork" ? <ContactUpwork /> : <Contact />}
    </main>
  );
};

export default Home;
