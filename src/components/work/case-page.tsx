import { SiteLink } from "@/components/site/audience";
import { CASES, type PagedProject } from "@/constants/projects";
import type { Audience } from "@/lib/audience";
import { hostOf } from "@/lib/utils";
import Image from "next/image";

const list = new Intl.ListFormat("en-GB", { type: "conjunction" });

/** One project: what it does, what Zuhayr built, and its whole front page beside the words. */
const CasePage = ({ project, audience }: { project: PagedProject; audience: Audience }) => {
  const next = CASES[(CASES.indexOf(project) + 1) % CASES.length];
  const picture = project.page ?? (project.image && { src: project.image, width: 1600, height: 1000 });

  return (
    <main id="main" data-dark={project.text === "#ffffff" || undefined}>
      <article style={{ background: project.ground, color: project.text }}>
        <div className="shell pt-36 pb-20 lg:pt-44 lg:pb-32">
          <h1 className="text-h1">{project.title}</h1>
          <p className="mt-6 max-w-[34ch] text-lead">{project.kind[0].toUpperCase() + project.kind.slice(1)}</p>

          <div className={`mt-14 grid gap-x-16 gap-y-14 lg:mt-20 ${picture ? "lg:grid-cols-12" : ""}`}>
            <div className={picture ? "lg:col-span-5" : "max-w-[46rem]"}>
              <div className="grid gap-10 lg:sticky lg:top-28">
                <section>
                  <h2 className="text-h3">What it does</h2>
                  <p className="mt-4">{project.about}</p>
                </section>
                <section>
                  <h2 className="text-h3">What I did</h2>
                  <p className="mt-4">{project.built}</p>
                  <p className="mt-4">Made with {list.format(project.tools)}.</p>
                </section>
                <p className="flex flex-wrap gap-x-7 gap-y-3 font-semibold">
                  {project.link && (
                    <a href={project.link} target="_blank" rel="noopener noreferrer" className="link">
                      Open {hostOf(project.link)}
                    </a>
                  )}
                  {project.github && audience === "direct" && (
                    <a href={project.github} target="_blank" rel="noopener noreferrer" className="link">
                      Read the code
                    </a>
                  )}
                </p>
              </div>
            </div>
            {picture && (
              <div className="lg:col-span-7">
                <Image
                  src={picture.src}
                  alt={`The front page of ${project.title}, from top to bottom.`}
                  width={picture.width}
                  height={picture.height}
                  priority
                  sizes="(min-width: 1024px) 56vw, 100vw"
                  className="w-full"
                />
              </div>
            )}
          </div>
        </div>
      </article>

      <SiteLink
        href={`/work/${next.slug}`}
        className="group block focus-visible:outline-offset-[-6px]"
        style={{ background: next.ground, color: next.text }}
      >
        <span className="shell block py-14 lg:py-20">
          <span className="block">Next project</span>
          <span className="mt-3 block font-display text-h2 tracking-tight decoration-[0.06em] underline-offset-[0.14em] group-hover:underline">
            {next.title}
          </span>
        </span>
      </SiteLink>
    </main>
  );
};

export default CasePage;
