import { SiteLink } from "@/components/site/audience";
import { NAV_LINKS, SITE } from "@/constants/site";
import type { Audience } from "@/lib/audience";
import LookSwitch from "./look";
import UrduName from "./urdu-name";

const PROFILES = [
  { name: "Upwork", href: SITE.upwork },
  { name: "GitHub", href: SITE.github },
  { name: "LinkedIn", href: SITE.linkedin },
  { name: "Résumé", href: SITE.resume },
];

const SiteFooter = ({ audience = "direct" }: { audience?: Audience }) => (
  <footer className="overflow-clip bg-ink text-white">
    <div className="shell professional:flex professional:flex-wrap professional:items-end professional:justify-between professional:gap-x-10 professional:gap-y-8 professional:pt-14 professional:pb-10">
      <div className="pt-14 pb-12 professional:p-0 lg:pt-20 lg:pb-16">
        <UrduName className="ml-auto w-[min(46rem,100%)] text-ground professional:m-0 professional:w-52" />
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 pb-9 text-small professional:p-0">
        <p>Site style</p>
        <LookSwitch />
      </div>
    </div>
    <div className="shell flex flex-wrap items-baseline justify-between gap-x-10 gap-y-5 border-t border-white/20 pt-9 pb-24 text-small professional:pt-6">
      <p>Zuhayr Tariq, Karachi, {new Date().getFullYear()}</p>
      <ul className="flex flex-wrap gap-x-7 gap-y-1">
        {NAV_LINKS.map(({ name, href }) => (
          <li key={href}>
            <SiteLink href={href} className="link inline-block py-1.5">
              {name}
            </SiteLink>
          </li>
        ))}
        {audience === "direct" && (
          <li>
            <SiteLink href="/hire" className="link inline-block py-1.5">
              Hire me
            </SiteLink>
          </li>
        )}
        {(audience === "upwork" ? PROFILES.slice(0, 1) : PROFILES).map(({ name, href }) => (
          <li key={name}>
            <a href={href} target="_blank" rel="noopener noreferrer" className="link inline-block py-1.5">
              {name}
            </a>
          </li>
        ))}
      </ul>
    </div>
  </footer>
);

export default SiteFooter;
