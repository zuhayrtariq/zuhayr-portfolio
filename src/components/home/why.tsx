import { SiteLink } from "@/components/site/audience";
import { RECORD } from "@/constants/record";
import { STRENGTHS } from "@/constants/strengths";
import styles from "./why.module.css";

const [first, ...others] = STRENGTHS;

/** Why to hire Zuhayr, on the two pages of the notebook from the desk. */
const Why = () => (
  <section data-only="casual" data-part="why" aria-labelledby="why-title" className="overflow-clip bg-pale">
    <div className="shell pt-20 pb-28 lg:pt-28 lg:pb-36">
      <div className={styles.book}>
        <div className={`${styles.page} flex flex-col`}>
          <h2 id="why-title" className="text-h2">
            Why hire me
          </h2>
          <h3 className="mt-9 text-h3 lg:mt-14">{first.name}</h3>
          <p className="mt-4 text-lead">{first.says}</p>
          <p className="mt-6 lg:pb-10">
            {first.proof}{" "}
            <a href={first.link!.href} className="link font-semibold">
              {first.link!.name}
            </a>
          </p>
          <p className="border-t border-ink/25 pt-6 max-lg:mt-10 lg:mt-auto">
            I am Top Rated Plus on Upwork, with {RECORD.reviews} reviews that average {RECORD.rating}.{" "}
            <SiteLink href="/about" className="link font-semibold">
              What I do best
            </SiteLink>
          </p>
        </div>
        <ul className={`${styles.page} grid content-between gap-y-8 max-lg:pt-4`}>
          {others.map(({ name, says, proof, link }) => (
            <li key={name}>
              <h3 className="font-sans font-bold tracking-normal">{name}</h3>
              <p className="mt-1">{says}</p>
              <p className="mt-1 text-small text-muted">
                {proof}{" "}
                {link && (
                  <a href={link.href} target="_blank" rel="noopener noreferrer" className="link font-semibold text-ink">
                    {link.name}
                  </a>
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
