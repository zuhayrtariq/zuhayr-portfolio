import { SiteLink } from "@/components/site/audience";
import Image from "next/image";
import sea from "../../../public/images/me.png";
import paris from "../../../public/images/zuhayr-paris.jpg";

/** Who Zuhayr is away from work, with two prints. */
const About = () => (
  <section data-only="casual" data-part="about" aria-labelledby="about-title" className="overflow-clip bg-ground">
    <div className="shell grid gap-x-16 gap-y-12 py-20 lg:grid-cols-12 lg:items-center lg:py-32">
      <div className="lg:col-span-7">
        <h2 id="about-title" className="max-w-[12ch] text-h2">
          When I’m not at the desk
        </h2>
        <p className="mt-7 max-w-[32ch] text-lead">
          I’m usually travelling. One of the three laptops comes with me, so I still answer.
        </p>
        <p className="mt-6 max-w-[48ch]">
          I did my degree in Karachi, with a semester in Istanbul in the middle and a gold medal at the end. Then I went back for a
          master’s. Now I live in Islamabad, and my clients are all over the world.
        </p>
        <p className="mt-8">
          <SiteLink href="/about" className="link font-semibold">
            The longer story, with a map
          </SiteLink>
        </p>
      </div>
      <div className="flex items-start pl-2 lg:col-span-5 lg:justify-end">
        <Image
          src={sea}
          alt="Zuhayr Tariq, with curly dark hair and a charcoal T-shirt, standing in front of the sea under a blue sky."
          sizes="(min-width: 1024px) 270px, 46vw"
          className="w-[min(46%,17rem)] -rotate-3 border-8 border-white"
        />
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
