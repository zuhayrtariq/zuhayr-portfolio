import { SiteLink } from "@/components/site/audience";
import { RECORD } from "@/constants/record";
import { STRENGTHS } from "@/constants/strengths";

const [first, ...others] = STRENGTHS;

/** Why to hire Zuhayr: what they are good at, what a client gets from it, and what bears it out. */
const Reasons = () => (
  <section data-only="professional" data-part="why" aria-labelledby="reasons-title" className="bg-pale">
    <div className="shell py-20 lg:py-32">
      <h2 id="reasons-title" className="text-h2">
        Why hire me
      </h2>
      <div className="mt-10 grid gap-x-[clamp(2rem,4vw,5rem)] gap-y-6 lg:mt-14 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-8">
          <h3 className="text-h3">{first.name}</h3>
          <p className="mt-4 text-[clamp(1.375rem,1rem+1.2vw,2.125rem)] leading-[1.32] tracking-[-0.012em]">{first.says}</p>
        </div>
        <p className="text-muted lg:col-span-4 lg:pb-1.5">
          {first.proof}{" "}
          <a href={first.link!.href} className="link font-semibold text-ink">
            {first.link!.name}
          </a>
        </p>
      </div>
      <ul className="mt-14 lg:mt-20">
        {others.map(({ name, says, proof, link }) => (
          <li key={name} className="grid gap-x-[clamp(2rem,4vw,5rem)] gap-y-2 border-t border-ink/20 py-6 lg:grid-cols-12 lg:py-7">
            <h3 className="text-[1.25rem] leading-snug font-semibold tracking-[-0.01em] lg:col-span-3">{name}</h3>
            <p className="lg:col-span-5">{says}</p>
            <p className="text-muted lg:col-span-4">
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
      <p className="border-t border-ink/20 pt-7">
        I am Top Rated Plus on Upwork, with {RECORD.reviews} reviews that average {RECORD.rating}.{" "}
        <SiteLink href="/about" className="link font-semibold">
          What I do best
        </SiteLink>
      </p>
    </div>
  </section>
);

export default Reasons;
