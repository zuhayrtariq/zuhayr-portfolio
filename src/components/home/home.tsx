import Descent from "@/components/descent/descent";
import { SiteLink } from "@/components/site/audience";
import ProjectRows from "@/components/work/project-rows";
import type { Focus } from "@/constants/focus";
import { CASES } from "@/constants/projects";
import { HIRE_LABEL } from "@/constants/site";
import type { Audience } from "@/lib/audience";
import About from "./about";
import Clients from "./clients";
import Contact from "./contact";
import ContactUpwork from "./contact-upwork";
import Process from "./process";
import Rooms from "./rooms";

/** Shown on their own above. The rest go in the list. */
const FEATURED = 5;

const Home = ({ audience, focus }: { audience: Audience; focus?: Focus }) => (
  <main id="main">
    <Descent>
      <h1 className="text-h1">Zuhayr Tariq builds whole products.</h1>
      <p className="mt-7 max-w-[32ch] text-lead">
        I’m a full-stack developer in Islamabad. This is Yip, a pet adoption platform I built on my own. Scroll down
        through it.
      </p>
      <p className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-4">
        <a href="#contact" className="button">
          {HIRE_LABEL[audience]}
        </a>
        <a href="#work" className="link py-3 font-semibold">
          See more work
        </a>
      </p>
    </Descent>

    <Rooms title={focus?.title} intro={focus?.intro} order={focus?.order} />

    <section aria-labelledby="smaller-title" className="bg-white">
      <div className="shell py-20 lg:py-32">
        <h2 id="smaller-title" className="mb-12 max-w-[18ch] text-h2 lg:mb-16">
          Smaller things I’ve made
        </h2>
        <ProjectRows projects={CASES.slice(FEATURED)} audience={audience} />
        <p className="border-t border-ink/25 pt-8">
          <SiteLink href="/work" className="link font-semibold">
            See all the work
          </SiteLink>
        </p>
      </div>
    </section>

    <Clients />
    <Process audience={audience} />
    <About />
    {audience === "upwork" ? <ContactUpwork /> : <Contact />}
  </main>
);

export default Home;
