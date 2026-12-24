import { RECORD, REVIEWS } from "@/constants/record";
import { SITE } from "@/constants/site";
import { FIRST_JOB, longDate, QUARTERS, ROWS, TODAY } from "@/lib/contracts";

/** Every contract as a bar as long as it lasted. The right edge is the day the site was built. */
const Timeline = () => (
  <>
    <div className="relative mt-10 lg:mt-14">
      <div aria-hidden="true" className="absolute inset-y-0 right-0 left-0 lg:left-[19rem]">
        {QUARTERS.map(({ at, label }, index) => (
          <div
            key={at}
            className={`absolute inset-y-0 border-l border-ink/20 pl-2 text-small leading-none ${index % 2 ? "max-sm:hidden" : ""}`}
            style={{ left: `${at.toFixed(2)}%` }}
          >
            {label}
          </div>
        ))}
      </div>
      <ul className="relative grid gap-y-4 pt-10 lg:gap-y-2">
        {ROWS.map(({ work, hours, bars }) => (
          <li key={work} className="lg:grid lg:min-h-11 lg:grid-cols-[19rem_minmax(0,1fr)] lg:items-center">
            <p className="text-small leading-snug lg:pr-8">
              <span className="bg-pale font-semibold">{work}</span>
              {hours && <span className="bg-pale">, {hours}</span>}
            </p>
            <div className="relative h-6 max-lg:mt-1.5">
              {bars.map(({ from, long, says }) => (
                <div key={from} className="absolute inset-y-0 min-w-1.5 bg-strong" style={{ left: `${from.toFixed(2)}%`, width: `${long.toFixed(2)}%` }}>
                  <span className="sr-only">{says}</span>
                </div>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </div>
    <p className="mt-8 max-w-[62ch] text-small">
      Drawn on {longDate.format(TODAY)}. Bars that touch the right edge are contracts still running. Before April 2025 I
      did four smaller jobs, the first of them in {FIRST_JOB}.
    </p>
  </>
);

const [first, ...others] = REVIEWS;

/** What clients wrote on Upwork, and how long they stayed. */
const Clients = () => (
  <section data-only="casual" data-part="reviews" aria-labelledby="clients-title" className="bg-pale">
    <div className="shell py-20 lg:py-32">
      <h2 id="clients-title" className="max-w-[18ch] text-h2">
        Clients say I deliver on time and communicate well
      </h2>

      <figure className="mt-12 max-w-[54rem] lg:mt-16">
        <blockquote className="text-lead lg:text-[2.125rem] lg:leading-[1.3]">“{first.quote}”</blockquote>
        <figcaption className="mt-5 text-small">
          {first.job}. {first.when}.
        </figcaption>
      </figure>

      <div className="mt-14 grid gap-x-12 gap-y-10 md:grid-cols-3 lg:mt-20">
        {others.map(({ quote, job, when }) => (
          <figure key={job}>
            <blockquote>“{quote}”</blockquote>
            <figcaption className="mt-4 text-small">
              {job}. {when}.
            </figcaption>
          </figure>
        ))}
      </div>

      <p className="mt-14 max-w-[62ch] lg:mt-20">
        These are four of my {RECORD.reviews} reviews on Upwork, which average {RECORD.rating} stars. My Job Success Score
        there is {RECORD.jobSuccess}, over more than {RECORD.hours} hours of work.{" "}
        <a href={SITE.upwork} target="_blank" rel="noopener noreferrer" className="link font-semibold">
          Check it on my Upwork profile
        </a>
      </p>

      <h3 className="mt-24 max-w-[24ch] text-h3 lg:mt-36">
        One client has worked with me since August 2025, for 1,490 hours so far
      </h3>
      <p className="mt-5 max-w-[52ch]">These are all my Upwork contracts since April 2025, one row for each client, drawn to scale.</p>
      <Timeline />
    </div>
  </section>
);

export default Clients;
