import Medal from "@/components/about/medal";
import { SiteLink } from "@/components/site/audience";
import Image from "next/image";
import sea from "../../../public/images/me.png";
import paris from "../../../public/images/zuhayr-paris.jpg";

/** Who does the work, with two small prints. The medal hangs over one of them. */
const About = () => (
  <section data-only="casual" data-part="about" aria-labelledby="about-title" className="overflow-clip bg-ground">
    <div className="shell grid gap-x-16 gap-y-12 py-16 lg:grid-cols-12 lg:items-center lg:py-24">
      <div className="lg:col-span-7">
        <h2 id="about-title" className="max-w-[14ch] text-h2">
          A bit about me
        </h2>
        <p className="mt-7 max-w-[36ch] text-lead">
          I lead development at Starling MX and take on clients through Upwork. They deal with me and nobody else.
        </p>
        <p className="mt-6 max-w-[52ch]">
          Before that I spent a year at Prime, an oil and gas company. They were missing about 20% of their contract deadlines, so I built{" "}
          <SiteLink href="/work/contract-monitoring" className="link">
            a dashboard that got it to nearly zero
          </SiteLink>
          . The medal is from university, where I finished at the top of my class.
        </p>
        <p className="mt-8 flex flex-wrap gap-x-7 gap-y-3">
          <SiteLink href="/about" className="link font-semibold">
            More about me
          </SiteLink>
          <SiteLink href="/room#cv" className="link font-semibold">
            Walk through my CV in 3D
          </SiteLink>
        </p>
      </div>
      <div className="flex items-start pl-2 lg:col-span-5 lg:justify-end">
        <div className="relative w-[min(46%,17rem)] -rotate-3">
          <Image
            src={sea}
            alt="Zuhayr Tariq, with curly dark hair and a charcoal T-shirt, standing in front of the sea under a blue sky."
            sizes="(min-width: 1024px) 270px, 46vw"
            className="w-full border-8 border-white"
          />
          {/* It hangs straight down, whichever way the print is turned. */}
          <Medal alt="The gold medal from my degree, drawn in 3D." sizes="96px" className="absolute top-0 left-[3%] w-[33%] [transform:rotate(3deg)]" />
        </div>
        <Image
          src={paris}
          alt="Zuhayr in Paris at night, with the Eiffel Tower lit up behind."
          sizes="(min-width: 1024px) 240px, 40vw"
          className="mt-[18%] -ml-[4%] w-[min(41%,15rem)] rotate-4 border-8 border-white"
        />
      </div>
    </div>
  </section>
);

export default About;
