import Missed from "@/components/plain/missed";
import { SiteLink } from "@/components/site/audience";
import { CASES, type PagedProject } from "@/constants/projects";
import { HIRE_LABEL } from "@/constants/site";
import type { Audience } from "@/lib/audience";
import { hostOf } from "@/lib/utils";
import Image from "next/image";
import type { CSSProperties } from "react";
import styles from "./case-page.module.css";
import FrontPage, { SeeFrontPage, SmallFrontPage } from "./front-page";

const list = new Intl.ListFormat("en-GB", { type: "conjunction" });

const bandOf = ({ ground, text }: PagedProject) => ({ "--band": ground, "--band-text": text }) as CSSProperties;

/**
 * One project: what it does, what Zuhayr built, and its whole front page beside the words. The casual look opens with the
 * product on a laptop, on the product's own colour. The professional one starts with the front page itself, on white.
 */
const CasePage = ({ project, audience }: { project: PagedProject; audience: Audience }) => {
  const next = CASES[(CASES.indexOf(project) + 1) % CASES.length];
  const { title, page, image } = project;

  const parts = (
    <div className={`shell ${styles.case}`} data-page={page ? "" : undefined} data-image={image ? "" : undefined}>
      <div className={styles.title}>
        <h1 className="text-h1 lg:text-[clamp(3rem,5.2vw,5.5rem)] professional:lg:text-[clamp(2.5rem,4vw,4.75rem)]">{title}</h1>
        <p className="mt-6 max-w-[34ch] text-lead">{project.kind[0].toUpperCase() + project.kind.slice(1)}</p>
      </div>
      {image && (
        <Image
          src={`/desk/${project.slug}.webp`}
          alt={`${title} on a laptop.`}
          width={1500}
          height={1120}
          priority
          sizes="(min-width: 1024px) 58vw, 100vw"
          data-only="casual"
          className={styles.laptop}
        />
      )}

      <div className={styles.words}>
        <section>
          <h2 className="text-h3">What it does</h2>
          <p className="mt-4">{project.about}</p>
        </section>
        <section>
          <h2 className="text-h3">What I did</h2>
          <p className="mt-4">{project.built}</p>
          <p className="mt-4">Made with {list.format(project.tools)}.</p>
        </section>
        <section>
          <h2 className="text-h3">What this means for your project</h2>
          <p className="mt-4">{project.forYou}</p>
          <p className="mt-4">
            <SiteLink href="/#contact" className="link font-semibold">
              {HIRE_LABEL[audience]}
            </SiteLink>
          </p>
        </section>
        <p className="flex flex-wrap gap-x-7 gap-y-3 font-semibold">
          {project.link && (
            <a href={project.link} target="_blank" rel="noopener noreferrer" className="link">
              Open {hostOf(project.link)}
            </a>
          )}
          {page && <SeeFrontPage>View the full front page</SeeFrontPage>}
          {project.github && audience === "direct" && (
            <a href={project.github} target="_blank" rel="noopener noreferrer" className="link">
              Read the code
            </a>
          )}
        </p>
      </div>

      {page ? (
        <div className={styles.page}>
          <SmallFrontPage>
            <Image
              src={page.src}
              alt={`The front page of ${title}, from top to bottom.`}
              width={page.width}
              height={page.height}
              sizes="(min-width: 1024px) 56vw, 100vw"
              className="w-full"
            />
          </SmallFrontPage>
        </div>
      ) : (
        <div data-only="professional" className={styles.page}>
          {image ? <Image src={image} alt={`The front page of ${title}.`} width={1600} height={1000} sizes="(min-width: 1024px) 56vw, 100vw" className="h-auto w-full" /> : <Missed />}
        </div>
      )}
    </div>
  );

  return (
    <main id="main" data-dark={project.text === "#ffffff" || undefined}>
      <article className="band" style={bandOf(project)}>
        {page ? (
          <FrontPage picture={page} title={title}>
            {parts}
          </FrontPage>
        ) : (
          parts
        )}
      </article>

      <SiteLink
        href={`/work/${next.slug}`}
        className="band group relative block overflow-clip professional:bg-pale! focus-visible:outline-offset-[-6px]"
        style={bandOf(next)}
      >
        <span className="shell block py-14 lg:py-20">
          <span className="block">Next project</span>
          <span className="mt-3 block font-display text-h2 tracking-tight decoration-[0.06em] underline-offset-[0.14em] group-hover:underline">
            {next.title}
          </span>
        </span>
        {next.image && (
          <>
            <Image
              src={`/desk/${next.slug}.webp`}
              alt=""
              width={1500}
              height={1120}
              sizes="30vw"
              data-only="casual"
              className="absolute top-5 right-[clamp(0px,5vw,80px)] h-auto w-[30%] transition-transform duration-500 ease-out group-hover:-translate-y-6 group-focus-visible:-translate-y-6 max-lg:hidden"
            />
            <Image
              src={next.image}
              alt=""
              width={1600}
              height={1000}
              sizes="32vw"
              data-only="professional"
              className="absolute top-14 right-[max(clamp(20px,4.4vw,72px),50vw-(var(--look-shell)/2)+72px)] h-auto w-[32%] transition-transform duration-500 ease-out group-hover:-translate-y-5 group-focus-visible:-translate-y-5 max-lg:hidden"
            />
          </>
        )}
      </SiteLink>
    </main>
  );
};

export default CasePage;
