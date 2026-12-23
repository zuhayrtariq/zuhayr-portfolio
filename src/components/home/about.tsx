import { SiteLink } from "@/components/site/audience";
import Say from "@/components/site/say";
import Image from "next/image";
import sea from "../../../public/images/me.png";
import paris from "../../../public/images/zuhayr-paris.jpg";

/** Who Zuhayr is away from work: two photos. */
const About = () => (
  <section aria-labelledby="about-title" className="relative overflow-hidden bg-ground">
    <div className="shell grid gap-x-12 lg:min-h-[56rem] lg:grid-cols-12 lg:items-center">
      <div className="relative z-10 pt-20 lg:col-span-6 lg:py-28">
        <h2 id="about-title" className="max-w-[12ch] text-h2">
          <Say casual="When I’m not at the desk" professional="Who you’ll be working with" />
        </h2>
        <p className="mt-7 max-w-[32ch] text-lead">
          <Say
            casual="I’m usually travelling. One of the three laptops comes with me, so I still answer."
            professional="I’m the lead developer at Starling MX, and I’ve worked more than 2,400 hours for clients on Upwork."
          />
        </p>
        <p className="mt-6 max-w-[48ch]">
          <Say
            casual="I did my degree in Karachi, with a semester in Istanbul in the middle and a gold medal at the end. Then I went back for a master’s. Now I live in Islamabad, and my clients are all over the world."
            professional="I have a degree in computer science from the Institute of Business Management in Karachi, where I won the gold medal, and a master’s from FAST NUCES. I work from Islamabad, with clients all over the world."
          />
        </p>
        <p className="mt-8">
          <SiteLink href="/about" className="link font-semibold">
            <Say casual="The longer story, with a map" professional="More about me" />
          </SiteLink>
        </p>
      </div>
      <div className="relative -mx-[clamp(20px,4.4vw,72px)] mt-10 aspect-[3/4] lg:absolute lg:inset-y-0 lg:right-0 lg:mx-0 lg:mt-0 lg:aspect-auto lg:w-[46%]">
        <Image
          src={sea}
          alt="Zuhayr Tariq, with curly dark hair and a charcoal T-shirt, standing in front of the sea under a blue sky."
          fill
          sizes="(min-width: 1024px) 46vw, 100vw"
          className="object-cover object-[50%_40%]"
        />
        <Image
          src={paris}
          alt="Zuhayr in Paris at night, with the Eiffel Tower lit up behind."
          sizes="(min-width: 1024px) 17vw, 34vw"
          className="absolute bottom-6 left-5 w-[34%] rotate-3 border-6 professional:hidden border-white lg:bottom-14 lg:-left-[7%] lg:w-[37%] lg:border-8"
        />
      </div>
    </div>
  </section>
);

export default About;
