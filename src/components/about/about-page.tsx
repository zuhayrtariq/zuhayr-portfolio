import { SiteLink } from "@/components/site/audience";
import Say from "@/components/site/say";
import { SITE } from "@/constants/site";
import { TOOLS } from "@/constants/tools";
import type { Audience } from "@/lib/audience";
import Image from "next/image";
import type { ReactNode } from "react";
import sea from "../../../public/images/me.png";
import paris from "../../../public/images/zuhayr-paris.jpg";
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
    <div className="bg-pale">
      <div className="shell grid gap-x-16 gap-y-12 pt-32 pb-20 lg:grid-cols-12 lg:items-center lg:pt-36 lg:pb-24">
        <div className="lg:col-span-7">
          <h1 className="text-h1">
            <Say casual="Hi, I’m Zuhayr" professional="I’m Zuhayr Tariq" />
          </h1>
          <p className="mt-5 font-semibold">You say it “zoo-HAIR”.</p>
          <p className="mt-8 max-w-[34ch] text-lead">
            <Say
              casual="I’ve loved tech and coding for as long as I can remember. I studied it all the way to a master’s, and I still spend most of my day building things."
              professional="I’m a full-stack developer with a master’s in computer science. I lead engineering at Starling MX and build web and mobile apps for clients."
            />
          </p>
          <p className="mt-6 max-w-[54ch]">
            <Say
              casual="These days I lead engineering at Starling MX and build apps for clients. When I’m not at my desk I’m usually travelling. One of my three laptops comes along, so I answer from the road too."
              professional="I usually build the whole product: the screens, the server behind them, the database, payments and sign-in. I work from Islamabad, and from the road when I travel."
            />
          </p>
        </div>
        <div className="lg:col-span-5">
          <Image
            src={sea}
            alt="Zuhayr Tariq, with curly dark hair and a charcoal T-shirt, standing in front of the sea under a blue sky."
            sizes="(min-width: 1024px) 38vw, 100vw"
            priority
            className="aspect-[4/5] w-full object-cover object-[50%_70%]"
          />
        </div>
      </div>
    </div>

    <RouteMap />

    <section aria-labelledby="story-title" className="bg-white">
      <div className="shell grid gap-x-16 gap-y-14 pb-20 lg:grid-cols-12 lg:pb-32">
        <figure data-only="casual" className="max-lg:mt-14 max-lg:max-w-88 lg:sticky lg:top-24 lg:col-span-4 lg:-mt-[17vw] lg:self-start">
          <Image
            src={paris}
            alt="Zuhayr leaning on a railing at night in a dark brown jumper, with the Eiffel Tower lit up blue and orange behind."
            sizes="(min-width: 1024px) 31vw, 88vw"
            className="relative w-full border-8 border-white"
          />
          <figcaption className="mt-3 px-2 text-small">Paris, at night.</figcaption>
        </figure>

        <div className="gap-x-16 professional:pt-20 lg:pt-28 professional:lg:col-span-12 professional:lg:grid professional:lg:grid-cols-12 casual:lg:col-span-8">
          <h2 id="story-title" className="text-h2 professional:lg:col-span-4 professional:lg:max-w-[10ch]">
            <Say casual="How I got to Islamabad" professional="Where I studied and worked" />
          </h2>
          <div className="mt-9 grid max-w-[46ch] gap-7 text-lead professional:lg:col-span-8 professional:lg:mt-1 casual:lg:mt-12">
            <Chapter place="Karachi">
              I did my computer science degree at the Institute of Business Management, on a merit scholarship. For one
              winter I was an intern at <Out href="https://lucky-cement.com">Lucky Cement</Out>, writing reports in SAP.
            </Chapter>
            <Chapter place="Istanbul">
              In 2022 I went for an exchange semester at Istanbul Aydin University. I took web development and software
              testing.
            </Chapter>
            <Chapter place="Karachi again">
              That August I got my first job on Upwork, a WordPress site that took bookings, and started at{" "}
              <Out href="https://tfm.digital/">TFM Digital</Out>. Then came{" "}
              <Out href="https://www.upwork.com/agencies/1553342477126914048/">EZ Solvers</Out>, my degree with a gold
              medal, and a year at <Out href="https://piogcl.com/">Prime</Out>, an oil and gas company, where I built the{" "}
              <SiteLink href="/work/contract-monitoring" className="link">
                dashboard that watches their contracts
              </SiteLink>
              . I also went back to university for the master’s, at FAST NUCES.
            </Chapter>
            <Chapter place="Islamabad">
              This is where I live now. I’ve been freelancing on <Out href={SITE.upwork}>Upwork</Out> since April 2025.
              That’s more than 2,400 hours so far, and one client has kept me for 1,490 of them. In 2026 I became lead
              developer at <Out href="https://www.starlingmx.com">Starling MX</Out>.
            </Chapter>
            <p data-only="casual">
              Somewhere along the way I also rebuilt YouTube, Google Docs and Apple’s iPhone page, and gave most of them a
              name with a Z in it.{" "}
              <SiteLink href="/play#z-title" className="link">
                I can do yours too
              </SiteLink>
              .
            </p>
          </div>
          {audience === "direct" && (
            <p className="mt-12 professional:lg:col-span-8 professional:lg:col-start-5">
              <a href={SITE.resume} className="link font-semibold">
                The same thing as a résumé (PDF)
              </a>
            </p>
          )}
        </div>
      </div>
    </section>

    <section aria-labelledby="tools-title" className="bg-strong text-white professional:bg-pale professional:text-ink">
      <div className="shell grid gap-x-16 gap-y-10 py-20 lg:grid-cols-12 lg:py-28">
        <div className="lg:col-span-5">
          <h2 id="tools-title" className="text-h2">
            What I work with
          </h2>
          <p className="mt-7 max-w-[32ch] text-lead">
            Mostly TypeScript, with Next.js and React on the front and Node.js behind it. The rest depends on the job.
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
  </main>
);

export default AboutPage;
