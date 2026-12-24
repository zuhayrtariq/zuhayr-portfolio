import Missed from "@/components/plain/missed";
import { SiteLink } from "@/components/site/audience";
import { getCase } from "@/constants/projects";
import { ABILITIES } from "@/constants/strengths";
import Image from "next/image";

/** What Zuhayr does best, each beside the products that show it. */
const Best = () => (
  <section aria-labelledby="best-title" className="bg-second professional:bg-white">
    <div className="shell py-20 lg:py-28 professional:lg:pt-10">
      <h2 id="best-title" className="text-h2">
        What I do best
      </h2>
      <ul className="mt-10 lg:mt-14">
        {ABILITIES.map(({ name, says, slugs }) => (
          <li key={name} className="grid gap-x-[clamp(2.5rem,6vw,8rem)] gap-y-7 border-t border-ink/30 py-10 lg:grid-cols-12 lg:py-14">
            <div className="lg:col-span-5">
              <h3 className="text-h3">{name}</h3>
              <p className="mt-4 max-w-[52ch]">{says}</p>
            </div>
            <div className="grid grid-cols-2 gap-x-5 lg:col-span-7">
              {slugs.map((slug) => {
                const { title, image } = getCase(slug)!;
                return (
                  <SiteLink key={slug} href={`/work/${slug}`} className={`group block ${image ? "" : "col-span-2"}`}>
                    {image ? (
                      <Image src={image} alt="" width={1600} height={1000} sizes="(min-width: 1024px) 27vw, 46vw" className="h-auto w-full outline outline-ink/15" />
                    ) : (
                      <Missed />
                    )}
                    <span className={`block font-semibold underline underline-offset-[0.22em] group-hover:decoration-2 ${image ? "mt-3" : "mt-5"}`}>{title}</span>
                  </SiteLink>
                );
              })}
            </div>
          </li>
        ))}
      </ul>
    </div>
  </section>
);

export default Best;
