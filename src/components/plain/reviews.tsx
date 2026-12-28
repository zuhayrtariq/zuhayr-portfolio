import { RECORD, REVIEWS, type Review } from "@/constants/record";
import { SITE } from "@/constants/site";

const [first, ...others] = REVIEWS.slice(0, 3);

const Quote = ({ quote, job, when, className = "" }: Review & { className?: string }) => (
  <figure>
    <blockquote className={className}>“{quote}”</blockquote>
    <figcaption className="mt-4 text-small text-muted">
      {job}, {when}
    </figcaption>
  </figure>
);

/** What clients wrote on Upwork: the longest one large, and two more in a column beside it. */
const Reviews = () => (
  <section data-only="professional" data-part="reviews" aria-labelledby="reviews-title" className="bg-white">
    <div className="shell grid gap-x-[clamp(3rem,7vw,9rem)] gap-y-14 py-16 lg:grid-cols-12 lg:py-24">
      <div className="lg:col-span-7">
        <h2 id="reviews-title" className="text-h3">
          Clients say I deliver on time and communicate well
        </h2>
        <div className="mt-8 lg:mt-12">
          <Quote {...first} className="text-[clamp(1.5rem,1.1rem+1.7vw,2.875rem)] leading-[1.22] font-medium tracking-[-0.018em]" />
        </div>
      </div>
      <div className="grid content-start gap-10 lg:col-span-5 lg:pt-20">
        {others.map((review) => (
          <Quote key={review.job} {...review} />
        ))}
        <p>
          These are three of my {RECORD.reviews} Upwork reviews, which average {RECORD.rating} stars. I have a {RECORD.jobSuccess} Job Success Score
          across more than {RECORD.hours} hours of work.{" "}
          <a href={SITE.upwork} target="_blank" rel="noopener noreferrer" className="link font-semibold">
            See my Upwork profile
          </a>
        </p>
      </div>
    </div>
  </section>
);

export default Reviews;
