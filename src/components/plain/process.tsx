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

/** What a client can expect, in the order that it happens. */
const Process = () => (
  <section data-only="professional" data-part="process" aria-labelledby="stages-title" className="overflow-clip bg-second">
    <div className="shell py-20 lg:py-32">
      <Stages stages={STAGES}>
        <h2 id="stages-title" className="text-h2">
          How a project runs
        </h2>
      </Stages>
    </div>
  </section>
);

export default Process;
