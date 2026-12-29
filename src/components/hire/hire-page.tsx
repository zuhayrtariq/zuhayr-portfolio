import { SiteLink } from "@/components/site/audience";
import Invite from "@/components/site/invite";
import { HIRE_TOPICS } from "@/constants/hire";
import { SITE } from "@/constants/site";

/** What Zuhayr takes on and what it costs, for somebody who came from a search engine. */
const HirePage = () => (
  <main id="main" className="bg-white">
    <div className="shell pt-36 pb-16 lg:pt-44 lg:pb-24 professional:lg:pt-40">
      <h1 className="max-w-[17ch] text-h1">Hire me to build your web app or AI product</h1>
      <p className="mt-6 max-w-[46ch] text-lead">
        I’m Zuhayr Tariq, a freelance full-stack developer. You can hire me directly or{" "}
        <a href={SITE.upwork} target="_blank" rel="noopener noreferrer" className="link">
          through Upwork
        </a>
        .
      </p>
      <div className="mt-14 lg:mt-20">
        {HIRE_TOPICS.map(({ name, says, links }) => (
          <section key={name} className="grid gap-x-12 gap-y-3 border-t border-ink/25 py-8 lg:grid-cols-12 lg:py-10">
            <h2 className="max-w-[20ch] text-h3 lg:col-span-5">{name}</h2>
            <div className="max-w-[60ch] lg:col-span-7">
              <p>{says}</p>
              {links && (
                <p className="mt-3 flex flex-wrap gap-x-7 gap-y-2 font-semibold">
                  {links.map((link) => (
                    <SiteLink key={link.href} href={link.href} className="link">
                      {link.name}
                    </SiteLink>
                  ))}
                </p>
              )}
            </div>
          </section>
        ))}
      </div>
    </div>
    <Invite audience="direct" title="Tell me what you need">
      A few lines are enough. I’ll write back with how I’d build it.
    </Invite>
  </main>
);

export default HirePage;
