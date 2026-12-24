import { SiteLink } from "@/components/site/audience";
import { PILE } from "@/constants/pile";
import Image from "next/image";

/** The way into the Lab page, for the casual look. The professional one has it in the menu only. */
const LabTeaser = () => (
  <section aria-labelledby="lab-title" data-only="casual" className="overflow-hidden bg-pale">
    <div className="shell grid items-center gap-x-12 lg:grid-cols-12">
      <div className="pt-20 lg:col-span-6 lg:py-28">
        <h2 id="lab-title" className="max-w-[14ch] text-h2">
          Tools and experiments in 3D
        </h2>
        <p className="mt-7 max-w-[36ch] text-lead">
          I try new technology on work of my own before I recommend it to a client. One result is a tool that puts your screenshot on a 3D
          desk, ready for a launch post. Another balances {PILE.length} of my projects on top of each other.
        </p>
        <p className="mt-9">
          <SiteLink href="/lab" className="button">
            Open the lab
          </SiteLink>
        </p>
      </div>
      <div className="lg:col-span-6">
        <Image src="/desk/pile.webp" alt="" width={1400} height={1400} sizes="(min-width: 1024px) 46vw, 92vw" className="mx-auto h-auto w-full max-w-[44rem]" />
      </div>
    </div>
  </section>
);

export default LabTeaser;
