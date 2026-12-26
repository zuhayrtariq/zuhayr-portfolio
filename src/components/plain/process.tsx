import Stages from "./stages";

const STAGES = [
  {
    name: "Research and scope",
    says: "Tell me what you need. I research the problem and the right tools, then send you a written plan: what’s included, what it costs and when each part is due.",
  },
  { name: "First version", says: "Once you approve the plan, I build an early version for you to try, while changes are still cheap." },
  {
    name: "Regular delivery",
    says: "You see each part as soon as it’s ready. If something will take longer or cost more, I tell you as soon as I know, and you decide what happens next.",
  },
  {
    name: "Launch and support",
    says: "The code and documentation are yours. I fix bugs in my work free of charge for the first 30 days, and I can stay on after that with a monthly retainer.",
  },
];

/** What a client can expect, in the order that it happens. */
const Process = () => (
  <section data-only="professional" data-part="process" aria-labelledby="stages-title" className="overflow-clip bg-second">
    <div className="shell py-20 lg:py-32">
      <Stages stages={STAGES}>
        <h2 id="stages-title" className="text-h2">
          How we’ll work together
        </h2>
      </Stages>
    </div>
  </section>
);

export default Process;
