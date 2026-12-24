import Stages from "./stages";

const STAGES = [
  {
    name: "Research and scope",
    says: "You tell me what you need. I research the problem and the tools that fit, and come back with a written plan: what is included, what it costs and when each part is due.",
  },
  { name: "First version", says: "Once we agree on the plan, I build an early version for you to try, while changes are still cheap to make." },
  {
    name: "Delivery in parts",
    says: "You see each part as soon as it is finished. If something is going to take longer or cost more, I tell you as soon as I know, and you decide how to go on.",
  },
  {
    name: "Launch and support",
    says: "The code and the documentation are yours. I fix bugs in my work at no charge for the first 30 days, and after that I can stay on with a monthly retainer.",
  },
];

/** What a client can expect, in the order that it happens. */
const Process = () => (
  <section data-only="professional" data-part="process" aria-labelledby="stages-title" className="overflow-clip bg-second">
    <div className="shell py-20 lg:py-32">
      <Stages stages={STAGES}>
        <h2 id="stages-title" className="text-h2">
          How your project will run
        </h2>
      </Stages>
    </div>
  </section>
);

export default Process;
