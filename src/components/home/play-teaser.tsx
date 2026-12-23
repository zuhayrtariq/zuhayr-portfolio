import { SiteLink } from "@/components/site/audience";
import { PILE } from "@/constants/pile";
import Image from "next/image";

/** The way into the Play page, for the casual look. The professional one has it in the menu only. */
const PlayTeaser = () => (
  <section aria-labelledby="play-title" data-only="casual" className="overflow-hidden bg-pale">
    <div className="shell grid items-center gap-x-12 lg:grid-cols-12">
      <div className="pt-20 lg:col-span-6 lg:py-28">
        <h2 id="play-title" className="max-w-[14ch] text-h2">
          Can you stack everything I’ve built?
        </h2>
        <p className="mt-7 max-w-[34ch] text-lead">
          That’s {PILE.length} laptops, with a project on each. On the same page are the eight designs this site had before
          this one, and a machine that puts a Z on any name you give it.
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
