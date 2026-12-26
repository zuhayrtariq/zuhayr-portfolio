import { SiteLink } from "@/components/site/audience";
import { MEDAL } from "@/constants/history";
import { TRAVELS } from "@/constants/outside";
import Image from "next/image";
import sea from "../../../public/images/me.png";

/** Who does the work: a small portrait, and what to know before a first call. */
const Who = () => (
  <section data-only="professional" data-part="about" aria-labelledby="who-title" className="bg-white">
    <div className="shell flex flex-wrap items-start gap-x-[clamp(2rem,4vw,5rem)] gap-y-9 py-20 lg:py-32">
      <Image
        src={sea}
        alt="Zuhayr Tariq, with curly dark hair and a charcoal T-shirt."
        sizes="256px"
        className="aspect-square w-40 object-cover object-[50%_12%] sm:w-56 lg:w-64"
      />
      <div className="min-w-[min(100%,26rem)] flex-1">
        <h2 id="who-title" className="text-h2">
          Who you’ll be working with
        </h2>
        <p className="mt-6 max-w-[52ch] text-lead">
          You work with me from the first message to the launch. I do the research, write the code and take responsibility for the result, so
          nothing gets lost in a handover.
        </p>
        <p className="mt-5 max-w-[62ch]">
          I lead engineering at Starling MX and have built for clients since 2022. I live in Karachi and work with clients around the
          world. Outside work I play padel and I travel. So far I have been to {TRAVELS.length} countries, and I stay reachable on the way.
        </p>
        <dl className="mt-9 grid gap-x-10 gap-y-6 border-t border-ink/20 pt-7 sm:grid-cols-3">
          <div>
            <dt className="font-semibold">Gold medal</dt>
            <dd className="mt-1">
              For the top of my class, in my bachelor’s degree in computer science.{" "}
              <a href={MEDAL.row} target="_blank" rel="noopener noreferrer" className="link">
                See my name in the university’s report
              </a>
            </dd>
          </div>
          <div>
            <dt className="font-semibold">Master’s degree</dt>
            <dd className="mt-1">In computer science at FAST NUCES, with a GPA of 3.89 out of 4.</dd>
          </div>
          <div>
            <dt className="font-semibold">A semester in Istanbul</dt>
            <dd className="mt-1">As an exchange student at Istanbul Aydin University, on a scholarship.</dd>
          </div>
        </dl>
        <p className="mt-9 flex flex-wrap gap-x-7 gap-y-3">
          <SiteLink href="/about" className="link font-semibold">
            My background
          </SiteLink>
          <SiteLink href="/room#cv" className="link font-semibold">
            Walk through my CV in 3D
          </SiteLink>
        </p>
      </div>
    </div>
  </section>
);

export default Who;
