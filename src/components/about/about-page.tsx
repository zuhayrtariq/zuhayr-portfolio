import Path from "@/components/plain/path";
import { SiteLink } from "@/components/site/audience";
import Invite from "@/components/site/invite";
import { SITE } from "@/constants/site";
import { TOOLS } from "@/constants/tools";
import type { Audience } from "@/lib/audience";
import Image from "next/image";
import type { ReactNode } from "react";
import sea from "../../../public/images/me.png";
import paris from "../../../public/images/zuhayr-paris.jpg";
import Award from "./award";
import Best from "./best";
import City from "./city";
import RouteMap from "./route-map";

const Out = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="link">
    {children}
  </a>
);

/** A paragraph of the story that starts with the name of the place it happened in. */
const Chapter = ({ place, children }: { place: string; children: ReactNode }) => (
  <p>
    <strong className="mr-1 font-display tracking-tight">{place}.</strong> {children}
  </p>
);

const AboutPage = ({ audience }: { audience: Audience }) => (
  <main id="main">
    <div className="bg-pale professional:bg-white">
      <div className="shell flex flex-wrap items-center justify-between gap-x-16 gap-y-12 pt-32 pb-20 lg:flex-nowrap lg:pt-40 lg:pb-28">
        <div>
          <h1 className="text-h1">I’m Zuhayr Tariq</h1>
          <p className="mt-5 font-semibold">Pronounced “zoo-HAIR”</p>
          <p className="mt-8 max-w-[38ch] text-lead professional:max-w-[50ch]">
            I’m a full-stack developer who likes to research. Before I build anything, I find out how the problem is best solved. Then I
            build the solution and take responsibility for it.
          </p>
          <p className="mt-6 max-w-[54ch] professional:max-w-[62ch]">
            I lead engineering at Starling MX, and I build web apps, AI features and internal tools for clients around the world. I finished
            my first degree at the top of my class, with the gold medal, and I also have a master’s in computer science. I work from Islamabad.
          </p>
        </div>
        <Image
          src={sea}
          alt="Zuhayr Tariq, with curly dark hair and a charcoal T-shirt, standing in front of the sea under a blue sky."
          sizes="(min-width: 1024px) 304px, 208px"
          priority
          className="w-52 shrink-0 casual:rotate-2 casual:border-8 casual:border-white lg:w-[clamp(14rem,21vw,19rem)] professional:aspect-[4/5] professional:object-cover professional:object-[50%_40%]"
        />
      </div>
    </div>

    <Best />

    <Award />

    <Path audience={audience} />

    <section data-only="casual" data-part="story" aria-labelledby="story-title" className="overflow-clip bg-white">
      <div className="shell grid gap-x-16 gap-y-14 py-20 lg:grid-cols-12 lg:py-32">
        <div className="lg:col-span-7">
          <h2 id="story-title" className="text-h2">
            My background
          </h2>
          <div className="mt-9 grid max-w-[46ch] gap-7 text-lead lg:mt-12">
            <Chapter place="Karachi">
              From 2019 I studied computer science at the Institute of Business Management on a merit scholarship, and I finished with a GPA of
              3.8 out of 4. During the degree I was an intern at <Out href="https://lucky-cement.com">Lucky Cement</Out>, where I wrote reports
              and database queries in SAP.
            </Chapter>
            <Chapter place="Istanbul">
              I spent the exchange semester here, from February to July 2022.
            </Chapter>
            <Chapter place="Karachi again">
              In August 2022 I completed my first project on Upwork and joined{" "}
              <Out href="https://tfm.digital/">TFM Digital</Out>, followed by{" "}
              <Out href="https://www.upwork.com/agencies/1553342477126914048/">EZ Solvers</Out>. After the degree I spent
              a year at <Out href="https://piogcl.com/">Prime</Out>, an oil and gas company, where I built the{" "}
              <SiteLink href="/work/contract-monitoring" className="link">
                dashboard that watches their contracts
              </SiteLink>
              . I also completed a master’s at FAST NUCES, with a GPA of 3.89 out of 4.
            </Chapter>
            <Chapter place="Islamabad">
              I live and work here now. On <Out href={SITE.upwork}>Upwork</Out> I have completed more than 2,400 hours
              for clients since April 2025, 1,490 of them for one client who still works with me. In 2026 I became lead
              developer at <Out href="https://www.starlingmx.com">Starling MX</Out>.
            </Chapter>
          </div>
          {audience === "direct" && (
            <p className="mt-12">
              <a href={SITE.resume} className="link font-semibold">
                Download my résumé (PDF)
              </a>
            </p>
          )}
        </div>
        <div className="grid content-start gap-y-14 lg:sticky lg:top-24 lg:col-span-5 lg:self-start">
          <RouteMap />
          <figure className="ml-auto w-[min(62%,15rem)]">
            <Image
              src={paris}
              alt="Zuhayr leaning on a railing at night in a dark brown jumper, with the Eiffel Tower lit up blue and orange behind."
              sizes="240px"
              className="w-full -rotate-2"
            />
            <figcaption className="mt-4 text-small">Paris</figcaption>
          </figure>
        </div>
      </div>
    </section>

    <City />

    <section aria-labelledby="tools-title" className="bg-strong text-white professional:bg-white professional:text-ink">
      <div className="shell grid gap-x-16 gap-y-10 py-20 lg:grid-cols-12 lg:py-28">
        <div className="lg:col-span-5">
          <h2 id="tools-title" className="text-h2">
            What I work with
          </h2>
          <p className="mt-7 max-w-[32ch] text-lead">
            Mostly TypeScript, with Next.js and React for the interface and Node.js behind it. I choose the rest for each project
            after comparing the options.
          </p>
        </div>
        <dl className="grid content-start gap-y-4 lg:col-span-7 lg:pt-2">
          {TOOLS.map(({ title, list }) => (
            <div key={title}>
              <dt className="inline font-semibold">{title}: </dt>
              <dd className="inline">{list.join(", ")}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>

    <Invite audience={audience} title="Tell me what you want to build">
      I’ll look into it and reply with how I would approach it, usually the same day. Work starts once we have agreed on what is included and
      what it costs.
    </Invite>
  </main>
);

export default AboutPage;
