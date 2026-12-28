import { SiteLink } from "@/components/site/audience";
import { STICKERS } from "@/constants/stickers";
import Lid from "./lid";

/** What Zuhayr builds with, and how they work with AI. */
const Tools = () => (
  <section data-only="casual" data-part="tools" aria-labelledby="tools-title" className="overflow-clip bg-ground">
    <div className="shell py-16 lg:py-24">
      <Lid stickers={STICKERS}>
        <h2 id="tools-title" className="max-w-[11ch] text-h2">
          What I build with
        </h2>
        <p className="mt-7 max-w-[34ch] text-lead">
          I work with the best AI models available and test new ones as they’re released. Only what proves itself goes into your project.
        </p>
      </Lid>
      <p className="mt-10">
        <SiteLink href="/room#claude" className="link font-semibold">
          See how I work with AI in the 3D tour
        </SiteLink>
      </p>
    </div>
  </section>
);

export default Tools;
