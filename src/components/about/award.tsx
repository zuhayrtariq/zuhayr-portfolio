import { MEDAL } from "@/constants/history";
import styles from "./award.module.css";
import Medal from "./medal";

/** The gold medal. It hangs from the edge of the section above, in front of the wall. */
const Award = () => (
  <section id="medal" aria-labelledby="medal-title" className="overflow-clip bg-ink text-white">
    <div className={`shell ${styles.award}`}>
      <div>
        <h2 id="medal-title" className="max-w-[15ch] text-h2">
          Top of my class, with the gold medal
        </h2>
        <p className="mt-7 max-w-[44ch] text-lead">
          At its convocation in {MEDAL.when}, the Institute of Business Management in Karachi awarded me the gold medal for my degree in
          computer science. It is one of {MEDAL.medals} gold medals among {MEDAL.graduates} graduates.
        </p>
        <figure id="medal-entry" className={styles.entry}>
          <blockquote cite={MEDAL.report} className={styles.paper}>
            <p>{MEDAL.list}</p>
            <p className={styles.row}>
              {MEDAL.entry.map((part) => (
                <mark key={part}>{part} </mark>
              ))}
            </p>
          </blockquote>
          <figcaption className="mt-4 text-small">
            From the university’s report, where my name is {MEDAL.place} of {MEDAL.medals} in the list near the end.{" "}
            <a href={MEDAL.row} target="_blank" rel="noopener noreferrer" className="link font-semibold">
              Open the report
            </a>
          </figcaption>
        </figure>
      </div>
      <Medal alt="A gold medal on a red ribbon, drawn in 3D, with laurel around the words 2023 and Computer Science." sizes="(min-width: 1024px) 340px, 150px" className={styles.medal} />
    </div>
  </section>
);

export default Award;
