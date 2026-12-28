import { SiteLink } from "@/components/site/audience";
import { MEDAL } from "@/constants/history";
import Image from "next/image";
import sea from "../../../public/images/me.png";

/** Who does the work: a small portrait, and what to know before a first call. */
const Who = () => (
  <section data-only="professional" data-part="about" aria-labelledby="who-title" className="bg-pale">
    <div className="shell flex flex-wrap items-start gap-x-[clamp(2rem,4vw,5rem)] gap-y-9 py-16 lg:py-24">
      <Image
        src={sea}
        alt="Zuhayr Tariq, with curly dark hair and a charcoal T-shirt."
        sizes="256px"
        className="aspect-square w-40 object-cover object-[50%_12%] sm:w-56 lg:w-64"
      />
      <div className="min-w-[min(100%,26rem)] flex-1">
        <h2 id="who-title" className="text-h2">
          A bit about me
        </h2>
        <p className="mt-6 max-w-[52ch] text-lead">
          I lead development at Starling MX and take on clients through Upwork. They deal with me and nobody else.
        </p>
        <p className="mt-5 max-w-[62ch]">
          Before that I spent a year at Prime, an oil and gas company. They were missing about 20% of their contract deadlines, so I built{" "}
          <SiteLink href="/work/contract-monitoring" className="link">
            a dashboard that got it to nearly zero
          </SiteLink>
          . I finished my computer science degree at the top of my class,{" "}
          <SiteLink href={MEDAL.proof} className="link">
            with the gold medal
          </SiteLink>
          .
        </p>
        <p className="mt-7 flex flex-wrap gap-x-7 gap-y-3">
          <SiteLink href="/about" className="link font-semibold">
            More about me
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
