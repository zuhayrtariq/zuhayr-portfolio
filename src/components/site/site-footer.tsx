import { SiteLink } from "@/components/site/audience";
import { NAV_LINKS, SITE } from "@/constants/site";
import type { Audience } from "@/lib/audience";

const PROFILES = [
  { name: "Upwork", href: SITE.upwork },
  { name: "GitHub", href: SITE.github },
  { name: "LinkedIn", href: SITE.linkedin },
  { name: "Résumé", href: SITE.resume },
];

const SiteFooter = ({ audience = "direct" }: { audience?: Audience }) => (
  <footer className="bg-ink text-white">
    <div className="shell flex flex-wrap items-baseline justify-between gap-x-10 gap-y-5 border-t border-white/20 pt-9 pb-24 text-small">
      <p>Zuhayr Tariq, Islamabad, {new Date().getFullYear()}</p>
      <ul className="flex flex-wrap gap-x-7 gap-y-1">
        {NAV_LINKS.map(({ name, href }) => (
          <li key={href}>
            <SiteLink href={href} className="link inline-block py-1.5">
              {name}
            </SiteLink>
          </li>
        ))}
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
