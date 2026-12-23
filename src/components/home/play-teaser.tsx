import { SiteLink } from "@/components/site/audience";
import Image from "next/image";

/** The way into the Play page. */
const PlayTeaser = () => (
  <section aria-labelledby="play-title" className="overflow-hidden bg-haze">
    <div className="shell grid items-center gap-x-12 lg:grid-cols-12">
      <div className="pt-20 lg:col-span-6 lg:py-28">
        <h2 id="play-title" className="max-w-[14ch] text-h2">
          How many laptops can you stack?
        </h2>
        <p className="mt-7 max-w-[34ch] text-lead">
          I own three, so anything after that is borrowed. You can also put your own screenshot on my desk, and repaint
          this whole site.
        </p>
        <p className="mt-9">
          <SiteLink href="/play" className="button">
            Play
          </SiteLink>
        </p>
      </div>
      <div className="lg:col-span-6">
        <Image src="/desk/pile.webp" alt="" width={1400} height={1400} sizes="(min-width: 1024px) 46vw, 92vw" className="mx-auto h-auto w-full max-w-[44rem]" />
      </div>
    </div>
  </section>
);

export default PlayTeaser;
