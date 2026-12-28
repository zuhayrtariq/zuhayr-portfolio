import Stages from "./stages";

const STAGES = [
  {
    name: "Research and scope",
    says: "I research the problem, then send you a written plan: what’s included, what it costs and when each part is due.",
  },
  { name: "First version", says: "You get an early version to try, while changes are still cheap." },
  {
    name: "Regular delivery",
    says: "You see each part as soon as it’s ready. If something will take longer or cost more, you decide what happens next.",
  },
  {
    name: "Launch and support",
    says: "The code and documentation are yours, and I fix bugs in my work free of charge for the first 30 days.",
  },
];

/** What a client can expect, in the order that it happens. */
const Process = () => (
  <section data-only="professional" data-part="process" aria-labelledby="stages-title" className="overflow-clip bg-second">
    <div className="shell py-16 lg:py-24">
      <Stages stages={STAGES}>
        <h2 id="stages-title" className="text-h2">
          How we’ll work together
        </h2>
      </Stages>
    </div>
  </section>
);

export default Process;
