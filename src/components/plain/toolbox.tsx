import { SiteLink } from "@/components/site/audience";
import { RUNS_ON, STICKERS, UPDATED } from "@/constants/stickers";

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const list = new Intl.ListFormat("en-GB", { type: "conjunction" });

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
          I write web apps in <T>TypeScript</T>, with <T>Next.js</T>, <T>React</T> and <T>Tailwind CSS</T>, and mobile apps with{" "}
          <T>Expo</T>. The data goes in <T>PostgreSQL</T>, often through <T>Supabase</T>, and <T>Stripe</T> takes the payments.
        </p>
        <p>
          AI features run on <T>Claude</T>, or on OpenAI’s and Google’s models when they fit better, and reach a company’s own tools
          through <T>MCP</T>. For work that repeats I set up <T>n8n</T>.
        </p>
        <p>
          I write the code with <T>Claude Code</T> and <T>Cursor</T>, and I read and test every change before it ships to{" "}
          <T>Vercel</T> or <T>Cloudflare</T>.
        </p>
      </div>
      <p className="mt-12 max-w-[62ch] lg:mt-16">
        I follow new releases and keep my projects up to date. This site runs on {list.format(RUNS_ON.map(({ name, version }) => `${name} ${version}`))}, and
        I last updated it on {day.format(new Date(UPDATED))}.{" "}
        <SiteLink href="/room#claude" className="link font-semibold">
          Watch me build a feature with Claude Code in the 3D tour
        </SiteLink>
      </p>
    </div>
  </section>
);

export default Toolbox;
