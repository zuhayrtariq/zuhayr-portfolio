import type { Audience } from "@/lib/audience";
import Stages from "./stages";

const STAGES = [
  {
    name: "We agree on the scope",
    says: "After our first call I write down what’s included, what’s left out and when each part is due. I start once we’ve both agreed to it.",
  },
  { name: "You see a first version", says: "You get something to click through early, before the rest is built." },
  {
    name: "You get it part by part",
    says: "I send you each new part as I finish it. If something is going to take longer or cost more, I tell you as soon as I know.",
  },
  {
    name: "It goes live",
    says: "The code and the documentation are yours. If something breaks in the first 30 days, I fix it for free. After that I can stay on with a monthly retainer.",
  },
];

/** What a client can expect, written as a letter. */
const Letter = ({ audience }: { audience: Audience }) => (
  <section data-only="casual" aria-labelledby="letter-title" className="overflow-clip bg-strong text-white">
    <div className="shell grid gap-x-16 gap-y-12 py-20 lg:grid-cols-12 lg:items-center lg:py-32">
      <h2 id="letter-title" className="max-w-[12ch] text-h2 lg:col-span-5">
        What it’s like to work with me
      </h2>
      <div className="grid gap-5 bg-white px-[clamp(1.5rem,4.4vw,4.5rem)] py-[clamp(2rem,4.6vw,4.75rem)] text-lead text-ink lg:col-span-7 lg:-rotate-1">
        <p>
          I’m at my laptop most of the day, so{" "}
          {audience === "upwork" ? "your messages on Upwork don’t" : "messages don’t"} sit for days.
        </p>
        <p>
          After our first call I write down what’s included, what’s left out and when each part is due. I start once
          we’ve both agreed to it.
        </p>
        <p>
          You get something to click through early, and then each new part as I finish it. If something is going to take
          longer or cost more, I tell you as soon as I know.
        </p>
        <p>
          When it’s live, the code and the documentation are yours. If something breaks in the first 30 days, I fix it
          for free. After that I can stay on with a monthly retainer.
        </p>
        <p className="mt-2 font-display text-h3 tracking-tight">Zuhayr</p>
      </div>
    </div>
  </section>
);

/** The same promises in the order they are kept. */
const Process = ({ audience }: { audience: Audience }) => (
  <>
    <Letter audience={audience} />
    <section data-only="professional" aria-labelledby="stages-title" className="overflow-clip bg-white">
      <div className="shell py-20 lg:py-32">
        <Stages stages={STAGES}>
          <h2 id="stages-title" className="text-h2">
            How a project runs
          </h2>
        </Stages>
      </div>
    </section>
  </>
);

export default Process;
