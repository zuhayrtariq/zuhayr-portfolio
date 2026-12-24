import { SiteLink } from "@/components/site/audience";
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
          You work directly with me. The person who reads your messages also does the research, writes the code and is responsible for
          the result.
        </p>
        <p className="mt-5 max-w-[62ch]">
          I lead engineering at Starling MX, and I have built for clients since 2022. I have a master’s in computer science from FAST
          NUCES, and I won the gold medal of my first degree at the Institute of Business Management in Karachi. I work from Islamabad for
          clients around the world.
        </p>
        <p className="mt-8">
          <SiteLink href="/about" className="link font-semibold">
            My background
          </SiteLink>
        </p>
      </div>
    </div>
  </section>
);

export default Who;
