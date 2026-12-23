import Desk, { type ScreenProject } from "@/components/desk/desk";
import { SiteLink } from "@/components/site/audience";
import Say from "@/components/site/say";
import ProjectRows from "@/components/work/project-rows";
import type { Focus } from "@/constants/focus";
import { CASES } from "@/constants/projects";
import { HIRE_LABEL } from "@/constants/site";
import type { Audience } from "@/lib/audience";
import About from "./about";
import AiBill from "./ai-bill";
import BookCall from "./book-call";
import Clients from "./clients";
import Contact from "./contact";
import ContactUpwork from "./contact-upwork";
import PlayTeaser from "./play-teaser";
import Process from "./process";
import Tools from "./tools";

/** The products on the five screens, in the order the opening visits them. */
const ON_THE_DESK = ["starling-mx", "runes", "analytra", "hypecaster", "yip"];

const Home = ({ audience, focus }: { audience: Audience; focus?: Focus }) => {
  const order = [...new Set([...(focus?.order ?? []), ...ON_THE_DESK])];
  const screens = order.map((slug): ScreenProject => {
    const { title, summary, image, page } = CASES.find((project) => project.slug === slug)!;
    return { slug, title, summary, image: image!, picture: page!.src };
  });

  return (
    <main id="main">
      <Desk projects={screens}>
        <h1 className="text-h1">
          <Say
            casual="I’m Zuhayr Tariq, and this is my desk"
            professional={
              <>
                Zuhayr Tariq, <span className="whitespace-nowrap">full-stack</span> developer
              </>
            }
          />
        </h1>
        <p className="mt-7 max-w-[28ch] text-lead lg:max-xl:max-w-[24ch]">
          {focus ? (
            <>
              <span data-only="casual">I’m a full-stack developer in Islamabad.</span> {focus.intro}
            </>
          ) : (
            <Say
              casual={
                <>
                  I’m a full-stack developer in Islamabad.{" "}
                  <span className="max-sm:hidden">The five products on the screens are ones I’ve built or lead.</span>{" "}
                  Scroll and I’ll show you <span className="sm:hidden">the five products on the screens</span>
                  <span className="max-sm:hidden">each one</span>.
                </>
              }
              professional="I lead engineering at Starling MX and build web apps for clients. The five products on the screens are ones I’ve built or lead."
            />
          )}
        </p>
        <p className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-4">
          <a href="#contact" className="button">
            {HIRE_LABEL[audience]}
          </a>
          <a href="#ask" data-only="casual" className="link py-3 font-semibold">
            Ask me something
          </a>
          <a href="#call" data-only="professional" className="link py-3 font-semibold">
            Book a call
          </a>
        </p>
      </Desk>

      <section aria-labelledby="more-title" className="bg-white">
        <div className="shell py-20 lg:py-32">
          <h2 id="more-title" className="mb-12 max-w-[18ch] text-h2 lg:mb-16">
            <Say casual="More than fits on the desk" professional="More of my work" />
          </h2>
          <ProjectRows projects={CASES.filter(({ slug }) => !order.includes(slug))} audience={audience} />
          <p className="border-t border-ink/25 pt-8">
            <SiteLink href="/work" className="link font-semibold">
              See all the work
            </SiteLink>
          </p>
        </div>
      </section>

      <Clients />
      <Tools />
      <AiBill />
      <Process audience={audience} />
      <About />
      <PlayTeaser />
      <BookCall />
      {audience === "upwork" ? <ContactUpwork /> : <Contact />}
    </main>
  );
};

export default Home;
