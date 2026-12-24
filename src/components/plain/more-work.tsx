import { SiteLink } from "@/components/site/audience";
import type { PagedProject } from "@/constants/projects";
import Image from "next/image";
import Missed from "./missed";

/** The projects that are not in the opening: one with a result that can be drawn, and the others as they look. */
const MoreWork = ({ projects }: { projects: PagedProject[] }) => {
  const drawn = projects.filter(({ image }) => !image);
  const pictured = projects.filter(({ image }) => image).reverse();

  return (
    <section data-only="professional" data-part="more" aria-labelledby="more-work-title" className="bg-white">
      <div className="shell grid gap-x-[clamp(3rem,7vw,9rem)] gap-y-16 py-20 lg:grid-cols-12 lg:py-32">
        <div className="lg:col-span-5">
          <h2 id="more-work-title" className="text-h2">
            More of my work
          </h2>
          {drawn.map(({ slug, title, about }) => (
            <article key={slug} className="mt-10 lg:mt-16">
              <Missed />
              <h3 className="mt-9 text-h3">
                <SiteLink href={`/work/${slug}`} className="link">
                  {title}
                </SiteLink>
              </h3>
              <p className="mt-3 max-w-[54ch]">{about}</p>
            </article>
          ))}
          <p className="mt-10 max-lg:hidden">
            <SiteLink href="/work" className="link font-semibold">
              See all the work
            </SiteLink>
          </p>
        </div>

        <div className="grid content-start gap-y-14 lg:col-span-7 lg:gap-y-20">
          {pictured.map(({ slug, title, summary, image }) => (
            <article key={slug}>
              <SiteLink href={`/work/${slug}`} className="group block">
                <Image src={image!} alt="" width={1600} height={1000} sizes="(min-width: 1024px) 54vw, 100vw" className="h-auto w-full outline outline-ink/15" />
                <h3 className="mt-6 text-h3 underline decoration-transparent decoration-[0.08em] underline-offset-[0.2em] transition-[text-decoration-color] duration-150 ease-out group-hover:decoration-current">
                  {title}
                </h3>
              </SiteLink>
              <p className="mt-2 max-w-[60ch]">{summary}</p>
            </article>
          ))}
          <p className="lg:hidden">
            <SiteLink href="/work" className="link font-semibold">
              See all the work
            </SiteLink>
          </p>
        </div>
      </div>
    </section>
  );
};

export default MoreWork;
