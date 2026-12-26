import Also from "@/components/plain/also";
import WorkIndex from "@/components/plain/work-index";
import Scene from "@/components/room/scene";
import { SiteLink } from "@/components/site/audience";
import Invite from "@/components/site/invite";
import { CASES, OTHERS } from "@/constants/projects";
import { SITE } from "@/constants/site";
import type { Audience } from "@/lib/audience";
import Image from "next/image";
import type { CSSProperties } from "react";
import tried from "../../../public/room/work.webp";
import ProjectRows from "./project-rows";

/**
 * Every project. In the casual look those with a page are bands of their own colour, each with the product on a laptop.
 * In the professional one they are a list of names with one picture beside it.
 */
const WorkPage = ({ audience }: { audience: Audience }) => (
  <main id="main" className="professional:bg-white">
    <div className="shell grid gap-x-[clamp(2.5rem,5vw,6rem)] gap-y-11 pt-36 pb-14 lg:grid-cols-12 lg:items-center lg:pt-40 lg:pb-20">
      <div className="lg:col-span-6">
        <h1 className="max-w-[14ch] text-h1">Products I’ve built or led</h1>
        <p className="mt-6 max-w-[40ch] text-lead">
          Most of them are live, so you can try them yourself. Each page says what I did, and what that means for a project like yours.
        </p>
      </div>
      <Scene
        part="work"
        still={tried}
        alt="The visitor of the 3D tour sits at Zuhayr’s desk, with one of the products on both monitors."
        sizes="(min-width: 1024px) 46vw, 92vw"
        className="lg:col-span-6"
      >
        See five of them on my desk in 3D
      </Scene>
    </div>

    <div data-only="professional" className="shell pb-20 lg:pb-32">
      <WorkIndex
        projects={CASES.map(({ slug, title, kind, role, image, summary, forYou, tools }) => ({ slug, title, kind, role, image, summary, forYou, tools }))}
      />
    </div>
    <ul data-only="casual">
      {CASES.map((project) => (
        <li key={project.slug} className="band" style={{ "--band": project.ground, "--band-text": project.text } as CSSProperties}>
          <SiteLink
            href={`/work/${project.slug}`}
            className="group shell relative block overflow-clip focus-visible:outline-offset-[-6px]"
          >
            <div className="grid gap-x-12 lg:min-h-80 lg:grid-cols-12 lg:items-center">
              <div className="pt-12 pb-6 lg:col-span-7 lg:py-14">
                <h2 className="text-h2">{project.title}</h2>
                <p className="mt-4 max-w-[48ch]">{project.summary}</p>
              </div>
              {project.image && (
                <Image
                  src={`/desk/${project.slug}.webp`}
                  alt=""
                  width={1500}
                  height={1120}
                  sizes="(min-width: 1024px) 38vw, 100vw"
                  className="mx-auto -mb-[16%] w-full max-w-140 lg:absolute lg:top-2 lg:right-[clamp(0px,2.4vw,40px)] lg:mb-0 lg:w-[38%] lg:max-w-none lg:transition-transform lg:duration-500 lg:ease-out lg:group-hover:-translate-y-4 lg:group-focus-visible:-translate-y-4"
                />
              )}
            </div>
          </SiteLink>
        </li>
      ))}
    </ul>

    <section aria-labelledby="others-title" className="bg-white professional:bg-pale">
      <div className="shell py-20 lg:py-28">
        <h2 id="others-title" className="mb-12 text-h2">
          Other projects
        </h2>
        <div data-only="casual">
          <ProjectRows projects={OTHERS} audience={audience} />
        </div>
        <div data-only="professional">
          <Also projects={OTHERS} code={audience === "direct"} />
        </div>
        {audience === "direct" && (
          <p className="pt-8 casual:border-t casual:border-ink/25">
            More of my code is{" "}
            <a href={SITE.github} target="_blank" rel="noopener noreferrer" className="link font-semibold">
              on my GitHub
            </a>
            .
          </p>
        )}
      </div>
    </section>

    <Invite audience={audience} title="Do you need something like one of these?">
      Tell me which one comes closest, and what has to be different. I’ll look into it and reply with how I would approach it, usually the same
      day.
    </Invite>
  </main>
);

export default WorkPage;
