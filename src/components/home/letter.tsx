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
          Everything starts with a message or a call about what you need. I research the problem and the right tools, then send you a written plan:
          what’s included, what it costs and when each part is due. Once you approve it, I start work, and I keep to it.
        </p>
        <p>
          Early on, you get a first version to try, while changes are still cheap. From then on, you see each part as soon as it’s ready. If
          something will take longer or cost more, I tell you as soon as I know, and you decide what happens next.
        </p>
        <p>
          You write to me directly{audience === "upwork" && " on Upwork"} and usually hear back the same day. When I see a better way to do
          something, I’ll suggest it.
        </p>
        <p>
          When we launch, the code and documentation are yours. I fix bugs in my work free of charge for the first 30 days, and I can stay on
          after that with a monthly retainer.
        </p>
        <p className="mt-2 font-display text-h3 tracking-tight">Zuhayr Tariq</p>
      </div>
    </div>
  </section>
);

export default Letter;
