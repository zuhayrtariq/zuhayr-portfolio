import type { Audience } from "@/lib/audience";

const STAGES = [
  {
    title: "You write to me",
    text: "Tell me what you need and when you need it. I usually reply the same day, with questions or with how I would build it.",
  },
  {
    title: "We agree it in writing",
    text: "After a call you get a written scope. It says what is included, what is left out and when each part is due. I start once we have both agreed to it.",
  },
  {
    title: "You try it as it grows",
    text: "You get something to click through early, then each new part as I finish it. In between I send short written updates.",
  },
  {
    title: "It goes live",
    text: "I put it live and hand over the code and the documentation. For the next 30 days I fix bugs in what I built for free. After that I can stay on with a monthly retainer.",
  },
];

/** What happens from the first message to the month after launch. */
const Process = ({ audience }: { audience: Audience }) => (
  <section aria-labelledby="process-title" className="bg-blue text-white">
    <div className="shell py-20 lg:py-32">
      <h2 id="process-title" className="max-w-[18ch] text-h2">
        How a project goes, start to finish
      </h2>
      <ol className="mt-14 lg:mt-20">
        {STAGES.map(({ title, text }, index) => (
          <li key={title} className="grid gap-x-12 gap-y-3 border-t border-white/35 py-8 lg:grid-cols-12 lg:py-11">
            <h3 className="text-h3 lg:col-span-5">{index === 0 && audience === "upwork" ? "You message me on Upwork" : title}</h3>
            <p className="max-w-[56ch] text-lead lg:col-span-7">{text}</p>
          </li>
        ))}
      </ol>
    </div>
  </section>
);

export default Process;
