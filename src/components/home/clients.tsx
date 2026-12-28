import { RECORD, REVIEWS } from "@/constants/record";
import { SITE } from "@/constants/site";

const [first, ...others] = REVIEWS.slice(0, 3);

/** What clients wrote on Upwork. */
const Clients = () => (
  <section data-only="casual" data-part="reviews" aria-labelledby="clients-title" className="bg-pale">
    <div className="shell py-16 lg:py-24">
      <h2 id="clients-title" className="max-w-[18ch] text-h2">
        Clients say I deliver on time and communicate well
      </h2>

      <figure className="mt-9 max-w-[54rem] lg:mt-12">
        <blockquote className="text-lead lg:text-[2.125rem] lg:leading-[1.3]">“{first.quote}”</blockquote>
        <figcaption className="mt-5 text-small">
          {first.job}. {first.when}.
        </figcaption>
      </figure>

      <div className="mt-10 grid gap-x-12 gap-y-8 md:grid-cols-2 lg:mt-14">
        {others.map(({ quote, job, when }) => (
          <figure key={job}>
            <blockquote>“{quote}”</blockquote>
            <figcaption className="mt-4 text-small">
              {job}. {when}.
            </figcaption>
          </figure>
        ))}
      </div>

      <p className="mt-10 max-w-[62ch] lg:mt-14">
        These are three of my {RECORD.reviews} Upwork reviews, which average {RECORD.rating} stars. I have a {RECORD.jobSuccess} Job Success Score
        across more than {RECORD.hours} hours of work.{" "}
        <a href={SITE.upwork} target="_blank" rel="noopener noreferrer" className="link font-semibold">
          See my Upwork profile
        </a>
      </p>
    </div>
  </section>
);

export default Clients;
