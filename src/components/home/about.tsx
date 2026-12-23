import { SiteLink } from "@/components/site/audience";
import Image from "next/image";
import me from "../../../public/images/me.png";

/** Who Zuhayr is, over the same sky the site is coloured with. */
const About = () => (
  <section aria-labelledby="about-title" className="relative overflow-hidden bg-sky">
    <div className="shell grid gap-x-12 lg:min-h-[52rem] lg:grid-cols-12 lg:items-center">
      <div className="relative z-10 pt-20 lg:col-span-6 lg:py-28">
        <h2 id="about-title" className="text-h2">
          Hello, I’m Zuhayr
        </h2>
        <p className="mt-7 max-w-[34ch] text-lead">
          I live in Islamabad and work with clients around the world. When you hire me, I’m the one who writes the code
          and the one who answers your messages.
        </p>
        <p className="mt-6 max-w-[52ch]">
          I studied computer science in Karachi, where I finished my degree with a gold medal, and then went back for a
          master’s. I’ve been building for clients since 2022. My desk has a Mac mini, two monitors and three laptops on
          it, and one of the laptops comes with me when I travel.
        </p>
        <p className="mt-8">
          <SiteLink href="/about" className="link font-semibold">
            Where I’ve worked, and what I build with
          </SiteLink>
        </p>
      </div>
      <div className="relative -mx-[clamp(20px,4.4vw,72px)] mt-10 aspect-[3/4] lg:absolute lg:inset-y-0 lg:right-0 lg:mx-0 lg:mt-0 lg:aspect-auto lg:w-[46%]">
        <Image
          src={me}
          alt="Zuhayr Tariq, with curly dark hair and a charcoal T-shirt, standing in front of the sea under a blue sky."
          fill
          sizes="(min-width: 1024px) 46vw, 100vw"
          className="object-cover object-[50%_40%] [mask-image:linear-gradient(to_bottom,transparent,black_24%)] lg:[mask-image:linear-gradient(to_bottom,transparent,black_30%),linear-gradient(to_right,transparent,black_26%)] lg:[mask-composite:intersect]"
        />
      </div>
    </div>
  </section>
);

export default About;
