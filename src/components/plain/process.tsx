import Stages from "./stages";

const STAGES = [
  {
    name: "Research and scope",
    says: "You tell me what you need. I research the problem and the tools that fit, then write down what is included, what it costs and when each part is due. I start once we agree on it.",
  },
  { name: "First version", says: "You get an early version to try before the rest is built, while changes are still cheap to make." },
  {
    name: "Delivery in parts",
    says: "You get each new part as it is finished. If something will take longer or cost more, I tell you as soon as I know.",
  },
  {
    name: "Launch and support",
    says: "The code and the documentation are yours. For 30 days after launch I fix bugs in my work at no charge. After that I can stay on with a monthly retainer.",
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
