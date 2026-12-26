import Path from "@/components/plain/path";
import { SiteLink } from "@/components/site/audience";
import Invite from "@/components/site/invite";
import { SITE } from "@/constants/site";
import type { Audience } from "@/lib/audience";
import Image from "next/image";
import type { ReactNode } from "react";
import sea from "../../../public/images/me.png";
import Award from "./award";
import Best from "./best";
import Outside from "./outside";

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
            I’m a full-stack developer who starts with research. I work out the best way to solve a problem, then I build the solution and stand
            behind it.
          </p>
          <p className="mt-6 max-w-[54ch] professional:max-w-[62ch]">
            I lead engineering at Starling MX, and I build web apps, AI features and internal tools for clients around the world. I
            graduated at the top of my class, with the gold medal, and I also have a master’s in computer science. I live in Karachi.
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
      <div className="shell grid gap-x-16 gap-y-9 py-20 lg:grid-cols-12 lg:py-32">
        <h2 id="story-title" className="text-h2 lg:col-span-5">
          My background
        </h2>
        <div className="lg:col-span-7 lg:pt-2">
          <div className="grid max-w-[46ch] gap-7 text-lead">
            <Chapter place="Karachi">
              From 2019 I studied computer science at the Institute of Business Management on a merit scholarship, graduating with a GPA of 3.8 out
              of 4. Along the way I interned at <Out href="https://lucky-cement.com">Lucky Cement</Out>, writing reports and database queries in SAP.
            </Chapter>
            <Chapter place="Istanbul">
              From February to July 2022 I was an exchange student at Istanbul Aydin University, on a scholarship, studying web development and
              software testing.
            </Chapter>
            <Chapter place="Karachi again">
              In August 2022 I completed my first project on Upwork and joined{" "}
              <Out href="https://tfm.digital/">TFM Digital</Out>, followed by{" "}
              <Out href="https://www.upwork.com/agencies/1553342477126914048/">EZ Solvers</Out>. After graduating I spent
              a year at <Out href="https://piogcl.com/">Prime</Out>, an oil and gas company, where I built the{" "}
              <SiteLink href="/work/contract-monitoring" className="link">
                dashboard that tracks their contracts
              </SiteLink>
              . I also completed a master’s at FAST NUCES, with a GPA of 3.89 out of 4.
            </Chapter>
            <Chapter place="Karachi today">
              I live here and work with clients around the world. Since April 2025 I’ve logged more than 2,400 hours on{" "}
              <Out href={SITE.upwork}>Upwork</Out>, 1,490 of them with one client who is still with me. In 2026 I became lead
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
      </div>
    </section>

    <Outside />

    <Invite audience={audience} title="Tell me what you want to build">
      I’ll reply with how I’d approach it, usually the same day. Work starts once we agree on the scope and the price.
    </Invite>
  </main>
);

export default AboutPage;
