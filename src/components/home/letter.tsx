import type { Audience } from "@/lib/audience";

/** What a client can expect, written as a letter. */
const Letter = ({ audience }: { audience: Audience }) => (
  <section data-only="casual" data-part="process" aria-labelledby="letter-title" className="overflow-clip bg-strong text-white">
    <div className="shell grid gap-x-16 gap-y-12 py-20 lg:grid-cols-12 lg:items-center lg:py-32">
      <h2 id="letter-title" className="max-w-[12ch] text-h2 lg:col-span-5">
        What you can expect from&nbsp;me
      </h2>
      <div className="grid gap-5 bg-white px-[clamp(1.5rem,4.4vw,4.5rem)] py-[clamp(2rem,4.6vw,4.75rem)] text-lead text-ink lg:col-span-7 lg:-rotate-1">
        <p>
          You tell me what you need, in a message or on a call. I research the problem and the tools that fit, and write down what is
          included, what it costs and when each part is due. I start once we have agreed on it, and I keep to it.
        </p>
        <p>
          You get an early version to try while changes are still cheap to make, and then each new part as it is finished. If something
          will take longer or cost more, I tell you as soon as I know.
        </p>
        <p>
          I reply to {audience === "upwork" ? "messages on Upwork" : "messages"} promptly, usually the same day. If I make a mistake, I tell you
          and put it right.
        </p>
        <p>
          At launch, the code and the documentation are yours. For the first 30 days I fix bugs in my work at no charge. After
          that I can stay on with a monthly retainer.
        </p>
        <p className="mt-2 font-display text-h3 tracking-tight">Zuhayr Tariq</p>
      </div>
    </div>
  </section>
);

export default Letter;
