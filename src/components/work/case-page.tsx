import { SiteLink } from "@/components/site/audience";
import { CASES, type PagedProject } from "@/constants/projects";
import type { Audience } from "@/lib/audience";
import { hostOf } from "@/lib/utils";
import Image from "next/image";
import type { CSSProperties } from "react";

const list = new Intl.ListFormat("en-GB", { type: "conjunction" });

const bandOf = ({ ground, text }: PagedProject) => ({ "--band": ground, "--band-text": text }) as CSSProperties;

/** One project: the product on a laptop, what it does, what Zuhayr built, and its whole front page beside the words. */
const CasePage = ({ project, audience }: { project: PagedProject; audience: Audience }) => {
  const next = CASES[(CASES.indexOf(project) + 1) % CASES.length];
  const picture = project.page;

  return (
    <main id="main" data-dark={project.text === "#ffffff" || undefined}>
      <article className="band" style={bandOf(project)}>
        <div className="shell pt-28 pb-20 lg:pt-28 lg:pb-32">
          <div className={project.image ? "grid items-center gap-x-10 gap-y-6 lg:grid-cols-12" : ""}>
            <div className="lg:col-span-5">
              <h1 className="text-h1 lg:text-[clamp(3rem,5.2vw,5.5rem)]">{project.title}</h1>
              <p className="mt-6 max-w-[34ch] text-lead">{project.kind[0].toUpperCase() + project.kind.slice(1)}</p>
            </div>
            {project.image && (
              <Image
                src={`/desk/${project.slug}.webp`}
                alt={`${project.title} on a laptop.`}
                width={1500}
                height={1120}
                priority
                sizes="(min-width: 1024px) 58vw, 100vw"
                className="h-auto w-full lg:col-span-7"
              />
            )}
          </div>

          <div className={`mt-14 grid gap-x-16 gap-y-14 lg:mt-20 ${picture ? "lg:grid-cols-12" : ""}`}>
            <div className={picture ? "lg:col-span-5" : ""}>
              <div className={picture ? "grid gap-10 lg:sticky lg:top-28" : "grid gap-x-16 gap-y-10 lg:grid-cols-2"}>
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
        className="band group relative block overflow-clip professional:border-t professional:border-ink/20 focus-visible:outline-offset-[-6px]"
        style={bandOf(next)}
      >
        <span className="shell block py-14 lg:py-20">
          <span className="block">Next project</span>
          <span className="mt-3 block font-display text-h2 tracking-tight decoration-[0.06em] underline-offset-[0.14em] group-hover:underline">
            {next.title}
          </span>
        </span>
        {next.image && (
          <Image
            src={`/desk/${next.slug}.webp`}
            alt=""
            width={1500}
            height={1120}
            sizes="30vw"
            className="absolute top-5 right-[clamp(0px,5vw,80px)] h-auto w-[30%] transition-transform duration-500 ease-out group-hover:-translate-y-6 group-focus-visible:-translate-y-6 max-lg:hidden"
          />
        )}
      </SiteLink>
    </main>
  );
};

export default CasePage;
