import type { Audience } from "@/lib/audience";

/** What a client can expect, written as a letter. */
const Letter = ({ audience }: { audience: Audience }) => (
  <section data-only="casual" data-part="process" aria-labelledby="letter-title" className="overflow-clip bg-strong text-white">
    <div className="shell grid gap-x-16 gap-y-12 py-16 lg:grid-cols-12 lg:items-center lg:py-24">
      <h2 id="letter-title" className="max-w-[12ch] text-h2 lg:col-span-5">
        What you can expect from&nbsp;me
      </h2>
      <div className="grid gap-5 bg-white px-[clamp(1.5rem,4.4vw,4.5rem)] py-[clamp(2rem,4.6vw,4.75rem)] text-lead text-ink lg:col-span-7 lg:-rotate-1">
        <p>
          Tell me what you need. I research the problem, then send you a written plan: what’s included, what it costs and when each part is due.
        </p>
        <p>
          You get an early version to try, then each part as soon as it’s ready. You write to me directly{audience === "upwork" && " on Upwork"} and
          usually hear back the same day. If something will take longer or cost more, you decide what happens next.
        </p>
        <p>The code and documentation are yours, and I fix bugs in my work free of charge for the first 30 days.</p>
        <p className="mt-2 font-display text-h3 tracking-tight">Zuhayr Tariq</p>
      </div>
    </div>
  </section>
);

export default Letter;
