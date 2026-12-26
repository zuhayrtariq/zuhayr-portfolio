import { SiteLink } from "@/components/site/audience";
import { STICKERS } from "@/constants/stickers";

/** A tool by its name, with its mark in the colour of the text. */
const T = ({ children: name }: { children: string }) => {
  const icon = STICKERS.find((sticker) => sticker.name === name)?.icon;
  return (
    <span className="whitespace-nowrap font-semibold text-ink">
      {icon && (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="mr-[0.22em] inline-block size-[0.72em] align-[-0.03em]">
          <path d={icon} />
        </svg>
      )}
      {name}
    </span>
  );
};

/** What Zuhayr builds with, in sentences. */
const Toolbox = () => (
  <section data-only="professional" data-part="tools" aria-labelledby="toolbox-title" className="bg-white">
    <div className="shell py-20 lg:py-32">
      <h2 id="toolbox-title" className="text-h2">
        What I build with
      </h2>
      <div className="mt-10 grid max-w-[68rem] gap-[0.9em] text-[clamp(1.375rem,1rem+1.35vw,2.25rem)] leading-[1.38] tracking-[-0.012em] text-muted lg:mt-14">
        <p>
          I write web apps in <T>TypeScript</T>, with <T>Next.js</T> and <T>React</T>, and mobile apps with <T>Expo</T>. The data goes in{" "}
          <T>PostgreSQL</T>, often through <T>Supabase</T>, <T>Stripe</T> takes the payments, and <T>Vercel</T> hosts the result.
        </p>
        <p>
          For AI I use the best models there are, with <T>Claude</T> first, and I tune them until they do the work well: the instructions, the
          tools and the skills they are given. I test new ones as they come out, and only what proves itself goes into your project.
        </p>
      </div>
      <p className="mt-12">
        <SiteLink href="/room#claude" className="link font-semibold">
          See how I work with AI in the 3D tour
        </SiteLink>
      </p>
    </div>
  </section>
);

export default Toolbox;
