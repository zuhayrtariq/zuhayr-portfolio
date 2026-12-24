import { MEDAL } from "@/constants/history";
import styles from "./award.module.css";
import Medal from "./medal";

/** The gold medal and the exchange semester. The medal hangs from the edge of the section above, in front of the wall. */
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
        <p className="mt-6">
          <a href={MEDAL.report} target="_blank" rel="noopener noreferrer" className="link font-semibold">
            Read the university’s report
          </a>
        </p>
        <h3 className="mt-12 text-h3 lg:mt-16">A semester in Istanbul, on a scholarship</h3>
        <p className="mt-3 max-w-[54ch]">
          In spring 2022 I was an exchange student at Istanbul Aydin University in Turkey, where I took web development and software testing.
        </p>
      </div>
      <Medal alt="A gold medal on a red ribbon, drawn in 3D, with laurel around the words 2023 and Computer Science." sizes="(min-width: 1024px) 340px, 150px" className={styles.medal} />
    </div>
  </section>
);

export default Award;
