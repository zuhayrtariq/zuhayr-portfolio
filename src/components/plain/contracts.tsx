import { RECORD } from "@/constants/record";
import { SITE } from "@/constants/site";
import { FIRST_JOB, longDate, QUARTERS, ROWS, TODAY } from "@/lib/contracts";
import type { CSSProperties } from "react";
import styles from "./contracts.module.css";

const percent = (part: number) => `${part.toFixed(2)}%`;

/** Every Upwork contract since April 2025 as a bar as long as it lasted, with its name on it or after it. */
const Contracts = () => (
  <section data-only="professional" data-part="record" aria-labelledby="contracts-title" className="overflow-clip bg-pale">
    <div className="shell py-20 lg:py-32">
      <div className="flex flex-wrap items-end justify-between gap-x-16 gap-y-6">
        <h2 id="contracts-title" className="max-w-[15ch] text-h2">
          More than {RECORD.hours} hours for clients on Upwork
        </h2>
        <p className="max-w-[44ch] lg:pb-2">
          Each row is a client, from April 2025 to today, drawn to scale. The red ones are still running, and the longest has reached
          1,490 hours. Clients aren’t named here, but the hours are on{" "}
          <a href={SITE.upwork} target="_blank" rel="noopener noreferrer" className="link font-semibold">
            my Upwork profile
          </a>
          .
        </p>
      </div>

      <div className={styles.chart}>
        <div aria-hidden="true" className={styles.months}>
          {QUARTERS.map(({ at, label }) => (
            <span key={at} style={{ left: percent(at) }}>
              {label}
            </span>
          ))}
        </div>
        <ul className={styles.rows}>
          {ROWS.map(({ work, hours, bars }) => {
            const last = bars[bars.length - 1];
            // A name goes on its bar when the bar has room for it.
            const inside = last.long > 27;
            return (
              <li key={work} style={{ "--from": percent(last.from), "--to": percent(last.from + last.long) } as CSSProperties}>
                {bars.map(({ from, long, running, says }) => (
                  <span key={from} data-running={running || undefined} className={styles.bar} style={{ left: percent(from), width: percent(long) }}>
                    <span className="sr-only">{says}</span>
                  </span>
                ))}
                <p data-inside={inside || undefined} className={styles.name}>
                  <strong>{work}</strong>
                  {hours && `, ${hours}`}
                </p>
              </li>
            );
          })}
        </ul>
      </div>
      <p className="mt-8 text-small">
        Drawn on {longDate.format(TODAY)}. Before April 2025 I did four smaller jobs, the first of them in {FIRST_JOB}.
      </p>
    </div>
  </section>
);

export default Contracts;
