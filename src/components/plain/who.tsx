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
          I’m Zuhayr. I lead development at Starling MX, and you talk to the person who writes the code. I work from Islamabad, for
          clients all over the world.
        </p>
        <p className="mt-5 max-w-[62ch]">
          I have a degree in computer science from the Institute of Business Management in Karachi, where I won the gold medal, and a
          master’s from FAST NUCES.
        </p>
        <p className="mt-8">
          <SiteLink href="/about" className="link font-semibold">
            Where I studied and worked
          </SiteLink>
        </p>
      </div>
    </div>
  </section>
);

export default Who;
