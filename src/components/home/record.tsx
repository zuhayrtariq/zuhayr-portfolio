import { CLIENTS, RECORD } from "@/constants/record";
import { SITE } from "@/constants/site";
import type { CSSProperties } from "react";
import styles from "./record.module.css";

const DAY = 86_400_000;
/** The chart covers the months that the record does. */
const FROM = Date.parse("2025-04-01");
const TO = Date.parse("2027-01-01");
const share = (time: number) => `${(((time - FROM) / (TO - FROM)) * 100).toFixed(2)}%`;

const month = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });
const long = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const QUARTERS = Array.from({ length: 7 }, (_, index) => new Date(Date.UTC(2025, 3 + index * 3, 1)));

/** When a contract ran, for somebody who can't see the bar. */
const inWords = ({ start, end }: { start: string; end?: string }) => {
  const [first, last] = [long.format(new Date(start)), end && long.format(new Date(end))];
  return !last ? `Since ${first}` : first === last ? first : `${first} to ${last}`;
};

/** Every Upwork contract since April 2025, drawn to scale, with what a client wrote under the one it was written about. */
const Record = () => (
  <section id="record" aria-labelledby="record-title" className="bg-pale professional:bg-white">
    <div className="shell py-16 lg:py-24">
      <h2 id="record-title" className="max-w-[18ch] text-h2">
        My Upwork contracts since April&nbsp;2025
      </h2>
      <p className="mt-6 max-w-[58ch] text-lead">
        One client has been with me since that August, for 1,490 hours so far. I have {RECORD.reviews} reviews, averaging {RECORD.rating}, and a{" "}
        {RECORD.jobSuccess} Job Success Score.{" "}
        <a href={SITE.upwork} target="_blank" rel="noopener noreferrer" className="link font-semibold">
          Check my profile
        </a>
      </p>

      <div className={styles.chart}>
        <div aria-hidden="true" className={styles.months}>
          {QUARTERS.map((date) => (
            <span key={date.getTime()} style={{ left: share(date.getTime()) }}>
              {month.format(date)}
              {(date === QUARTERS[0] || date.getUTCMonth() === 0) && ` ${date.getUTCFullYear()}`}
            </span>
          ))}
        </div>
        <ul>
          {CLIENTS.map(({ work, hours, contracts, said }) => (
            <li key={work} className={styles.row}>
              <h3 className={styles.work}>{work}</h3>
              <div className={styles.track}>
                {contracts.map((contract) => {
                  const start = Date.parse(contract.start);
                  const end = contract.end ? Date.parse(contract.end) + DAY : TO;
                  return (
                    <span
                      key={contract.start}
                      className={styles.bar}
                      data-running={contract.end ? undefined : ""}
                      style={{ "--from": share(start), "--long": share(FROM + end - start) } as CSSProperties}
                    >
                      <span className="sr-only">{inWords(contract)}. </span>
                    </span>
                  );
                })}
              </div>
              <p className={styles.hours}>{hours}</p>
              {said && (
                <blockquote className={styles.said} style={{ "--from": share(Date.parse(contracts[0].start)) } as CSSProperties}>
                  “{said}”
                </blockquote>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  </section>
);

export default Record;
