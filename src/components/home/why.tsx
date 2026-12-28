import { SiteLink } from "@/components/site/audience";
import { MAIN_STRENGTHS } from "@/constants/strengths";
import styles from "./why.module.css";

const [first, ...others] = MAIN_STRENGTHS;

/** Why to hire Zuhayr, on the two pages of the notebook from the desk. */
const Why = () => (
  <section data-only="casual" data-part="why" aria-labelledby="why-title" className="overflow-clip bg-pale">
    <div className="shell pt-16 pb-24 lg:pt-20 lg:pb-28">
      <div className={styles.book}>
        <div className={`${styles.page} flex flex-col`}>
          <h2 id="why-title" className="text-h2">
            Why hire me
          </h2>
          <h3 className="mt-9 text-h3 lg:mt-14">{first.name}</h3>
          <p className="mt-4 text-lead">{first.short}</p>
          <p className="mt-6 lg:pb-10">
            {first.proof}{" "}
            <SiteLink href={first.link!.href} className="link font-semibold">
              {first.link!.name}
            </SiteLink>
          </p>
          <p className="border-t border-ink/25 pt-6 max-lg:mt-10 lg:mt-auto">
            <SiteLink href="/work" className="link font-semibold">
              See my projects
            </SiteLink>
          </p>
        </div>
        <ul className={`${styles.page} grid content-between gap-y-8 max-lg:pt-4`}>
          {others.map(({ name, short, proof, link }) => (
            <li key={name}>
              <h3 className="font-sans font-bold tracking-normal">{name}</h3>
              <p className="mt-1">{short}</p>
              <p className="mt-1 text-small text-muted">
                {proof}{" "}
                {link && (
                  <SiteLink href={link.href} className="link font-semibold text-ink">
                    {link.name}
                  </SiteLink>
                )}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  </section>
);

export default Why;
