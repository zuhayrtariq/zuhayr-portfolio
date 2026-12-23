import { SiteLink } from "@/components/site/audience";
import { CASES, OTHERS } from "@/constants/projects";
import { SITE } from "@/constants/site";
import type { Audience } from "@/lib/audience";
import Image from "next/image";
import ProjectRows from "./project-rows";

/** Every project. Those with a page are bands of their own colour, stacked like the layers on the home page. */
const WorkPage = ({ audience }: { audience: Audience }) => (
  <main id="main">
    <div className="shell pt-36 pb-14 lg:pt-48 lg:pb-20">
      <h1 className="text-h1">Work</h1>
      <p className="mt-6 max-w-[40ch] text-lead">
        Products I’ve built or led. Most of them are live, so you can open them and try them.
      </p>
    </div>

    <ul>
      {CASES.map((project) => (
        <li key={project.slug} style={{ background: project.ground, color: project.text }}>
          <SiteLink
            href={`/work/${project.slug}`}
            className="group shell relative block overflow-clip focus-visible:outline-offset-[-6px]"
          >
            <div className="grid gap-x-12 gap-y-6 py-10 lg:min-h-64 lg:grid-cols-12 lg:items-center lg:py-12">
              <div className="lg:col-span-7">
                <h2 className="text-h2">{project.title}</h2>
                <p className="mt-4 max-w-[48ch]">{project.summary}</p>
              </div>
              {project.image && (
                <div className="relative aspect-[16/10] overflow-hidden lg:absolute lg:top-10 lg:right-[clamp(20px,4.4vw,72px)] lg:w-[34%] lg:transition-transform lg:duration-500 lg:ease-out lg:group-hover:-translate-y-5 lg:group-focus-visible:-translate-y-5">
                  <Image src={project.image} alt="" fill sizes="(min-width: 1024px) 34vw, 100vw" className="object-cover object-top" />
                </div>
              )}
            </div>
          </SiteLink>
        </li>
      ))}
    </ul>

    <section aria-labelledby="others-title" className="bg-white">
      <div className="shell py-20 lg:py-28">
        <h2 id="others-title" className="mb-12 text-h2">
          Also mine
        </h2>
        <ProjectRows projects={OTHERS} audience={audience} />
        {audience === "direct" && (
          <p className="border-t border-ink/25 pt-8">
            The practice projects I learned with are{" "}
            <a href={SITE.github} target="_blank" rel="noopener noreferrer" className="link font-semibold">
              on my GitHub
            </a>
            .
          </p>
        )}
      </div>
    </section>
  </main>
);

export default WorkPage;
