import Medal from "@/components/about/medal";
import { SiteLink } from "@/components/site/audience";
import { TRAVELS } from "@/constants/outside";
import Image from "next/image";
import sea from "../../../public/images/me.png";
import paris from "../../../public/images/zuhayr-paris.jpg";

/** Who does the work, with two small prints. The medal hangs over one of them. */
const About = () => (
  <section data-only="casual" data-part="about" aria-labelledby="about-title" className="overflow-clip bg-ground">
    <div className="shell grid gap-x-16 gap-y-12 py-20 lg:grid-cols-12 lg:items-center lg:py-32">
      <div className="lg:col-span-7">
        <h2 id="about-title" className="max-w-[14ch] text-h2">
          Who you will be working with
        </h2>
        <p className="mt-7 max-w-[36ch] text-lead">
          You work with me from the first message to the launch. I do the research, write the code and take responsibility for the result, so
          nothing gets lost in a handover.
        </p>
        <p className="mt-6 max-w-[52ch]">
          I lead engineering at Starling MX and have built for clients since 2022. I finished my bachelor’s degree at the top of my class, with
          the gold medal, and spent a semester of it in Istanbul on a scholarship. I also have a master’s in computer science.
        </p>
        <p className="mt-5 max-w-[52ch]">
          I live in Karachi and work with clients around the world. Outside work I play padel and I travel. So far I have been to{" "}
          {TRAVELS.length} countries, and I stay reachable on the way.
        </p>
        <p className="mt-8 flex flex-wrap gap-x-7 gap-y-3">
          <SiteLink href="/about" className="link font-semibold">
            My background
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
