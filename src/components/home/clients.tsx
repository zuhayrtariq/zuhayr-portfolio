import { CLIENTS, RECORD, REVIEWS } from "@/constants/record";
import { SITE } from "@/constants/site";

const DAY = 86_400_000;
const START = Date.parse("2025-04-01");
/** The day the site was built. */
const TODAY = Date.now();

const day = (date: string) => Date.parse(date);
const monthAndYear = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const longDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** The first of every third month the chart covers. */
const quarters = (end: number) => {
  const marks: { at: number; label: string }[] = [];
  for (let date = new Date(START); date.getTime() < end; date.setUTCMonth(date.getUTCMonth() + 3)) {
    const month = date.toLocaleString("en-GB", { month: "short", timeZone: "UTC" });
    marks.push({ at: date.getTime(), label: marks.length && month !== "Jan" ? month : `${month} ${date.getUTCFullYear()}` });
  }
  return marks;
};

/** Every contract as a bar as long as it lasted. The right edge is the day the site was built. */
const Timeline = () => {
  const place = (time: number) => `${(((time - START) / (TODAY - START)) * 100).toFixed(2)}%`;
  const marks = quarters(TODAY - 45 * DAY);

  return (
    <>
      <div className="relative mt-10 lg:mt-14">
        <div aria-hidden="true" className="absolute inset-y-0 right-0 left-0 lg:left-[19rem]">
          {marks.map(({ at, label }, index) => (
            <div
              key={at}
              className={`absolute inset-y-0 border-l border-ink/20 pl-2 text-small leading-none ${index % 2 ? "max-sm:hidden" : ""}`}
              style={{ left: place(at) }}
            >
              {label}
            </div>
          ))}
        </div>
        <ul className="relative grid gap-y-4 pt-10 lg:gap-y-2">
          {CLIENTS.map(({ work, hours, contracts }) => (
            <li key={work} className="lg:grid lg:min-h-11 lg:grid-cols-[19rem_minmax(0,1fr)] lg:items-center">
              <p className="text-small leading-snug lg:pr-8">
                <span className="bg-pale font-semibold">{work}</span>
                {hours && <span className="bg-pale">, {hours}</span>}
              </p>
              <div className="relative h-6 max-lg:mt-1.5">
                {contracts.map(({ start, end }) => (
                  <div
                    key={start}
                    // The professional look keeps its one strong colour for the contracts that are still running.
                    className={`absolute inset-y-0 min-w-1.5 bg-strong ${end ? "professional:bg-ink/55" : ""}`}
                    style={{ left: place(day(start)), width: end ? `calc(${place(day(end))} - ${place(day(start))})` : undefined, right: end ? undefined : 0 }}
                  >
                    <span className="sr-only">
                      {end === start
                        ? longDate.format(day(start))
                        : `${longDate.format(day(start))} to ${end ? longDate.format(day(end)) : "now"}`}
                    </span>
                  </div>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-8 max-w-[62ch] text-small">
        Drawn on {longDate.format(TODAY)}. Bars that touch the right edge are contracts still running. Before April 2025
        I did four smaller jobs, the first of them in {monthAndYear.format(day("2022-08-16"))}.
      </p>
    </>
  );
};

const [first, ...others] = REVIEWS;

/** What clients wrote on Upwork, and how long they stayed. */
const Clients = () => (
  <section aria-labelledby="clients-title" className="bg-pale">
    <div className="shell py-20 lg:py-32">
      <h2 id="clients-title" className="max-w-[16ch] text-h2">
        What clients wrote when the job was done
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
        My Upwork contracts since April 2025, one row for each client, drawn to scale
      </h3>
      <Timeline />
    </div>
  </section>
);

export default Clients;
