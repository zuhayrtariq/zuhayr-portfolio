import { SiteLink } from "@/components/site/audience";
import { MEDAL } from "@/constants/history";
import Image from "next/image";
import sea from "../../../public/images/me.png";

/** Who does the work: a small portrait, and what to know before a first call. */
const Who = () => (
  <section data-only="professional" data-part="about" aria-labelledby="who-title" className="bg-white">
    <div className="shell flex flex-wrap items-start gap-x-[clamp(2rem,4vw,5rem)] gap-y-9 py-16 lg:py-24">
      <Image
        src={sea}
        alt="Zuhayr Tariq, with curly dark hair and a charcoal T-shirt."
        sizes="256px"
        className="aspect-square w-40 object-cover object-[50%_12%] sm:w-56 lg:w-64"
      />
      <div className="min-w-[min(100%,26rem)] flex-1">
        <h2 id="who-title" className="text-h2">
          Who you’ll work with
        </h2>
        <p className="mt-6 max-w-[52ch] text-lead">
          The person who researches your project also builds it, so nothing gets lost along the way.
        </p>
        <p className="mt-5 max-w-[62ch]">
          I lead engineering at Starling MX and have been building for clients since 2022. I graduated at the top of my class,{" "}
          <SiteLink href={MEDAL.proof} className="link">
            with the gold medal
          </SiteLink>
          . I live in Karachi, and away from my desk I play padel and travel.
        </p>
        <p className="mt-7 flex flex-wrap gap-x-7 gap-y-3">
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
