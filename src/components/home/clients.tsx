import { RECORD, REVIEWS } from "@/constants/record";
import { SITE } from "@/constants/site";

const [first, ...others] = REVIEWS;

/** What clients wrote on Upwork. */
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
        there is {RECORD.jobSuccess}, over more than {RECORD.hours} hours of work, 1,490 of them for one client who has been with me since August 2025.{" "}
        <a href={SITE.upwork} target="_blank" rel="noopener noreferrer" className="link font-semibold">
          Check it on my Upwork profile
        </a>
      </p>
    </div>
  </section>
);

export default Clients;
