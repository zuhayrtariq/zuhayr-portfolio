import { MEDAL } from "./history";
import { RECORD } from "./record";

/** Something Zuhayr is good at, in their own order of importance, with something on the record that bears it out. */
export interface Strength {
  name: string;
  /** What a client gets from it. */
  says: string;
  /** What can be checked. A quote is word for word from a review on Upwork. */
  proof: string;
  link?: { name: string; href: string };
}

/** Why to hire Zuhayr. The first one leads, and gets the most room. */
export const STRENGTHS: Strength[] = [
  {
    name: "Research comes first",
    says: "Before I write any code, I look at how others have solved the problem and what each option would cost you to run. I tell you which one I’d pick and why, and you decide.",
    proof: "A dashboard I built for an oil and gas company cut missed contract deadlines from about 20% to nearly zero.",
    link: { name: "Read about the dashboard", href: "/work/contract-monitoring" },
  },
  {
    name: "I learn quickly",
    says: "Explain your business the way you’d explain it to a friend. I’ll write the technical part.",
    proof: "One client praised my “ability to quickly understand requirements and translate them into clean, functional solutions.”",
  },
  {
    name: "I bring ideas",
    says: "If I see a simpler way to do something, or a cheaper service, I tell you. You choose.",
    proof: "Another client wrote: “Delivered on time, communicated excellently throughout, and went above & beyond with helpful suggestions.”",
  },
  {
    name: "I keep my deadlines",
    says: "We write down the price and the dates before I start. If I’m going to miss one, I tell you early.",
    proof: `My Job Success Score on Upwork is ${RECORD.jobSuccess}, and one client has stayed with me since August 2025, for 1,490 hours so far.`,
  },
  {
    name: "I stand behind my work",
    says: "If something I built breaks, I tell you what happened and fix it.",
    proof: "For 30 days after launch, I fix bugs in my work free of charge.",
  },
  {
    name: "I see things through",
    says: "Some problems take longer than anyone expects. I keep at them until they’re solved.",
    proof: `I graduated at the top of my class, with the gold medal, and have logged more than ${RECORD.hours} hours for clients on Upwork since April 2025.`,
    link: { name: "See my name on the university’s list", href: MEDAL.proof },
  },
];

/** What Zuhayr does best, each with the projects that show it. */
export const ABILITIES: { name: string; says: string; slugs: string[] }[] = [
  {
    name: "Complete products",
    says: "I take a product from research to launch: the interface, API, database, payments, sign-in and hosting. One person handles all of it, so you always know who to ask.",
    slugs: ["runes", "yip"],
  },
  {
    name: "Useful AI at a sensible cost",
    says: "I build assistants that answer from your company’s own documents and data. I match the model to the task and refine how it is used, so the answers stay reliable and the running costs stay low.",
    slugs: ["starling-mx", "analytra"],
  },
  {
    name: "Tools that solve a business problem",
    says: "I start with the result you need and work backwards to the right tool. For an oil and gas company, that was a dashboard that cut missed contract deadlines from about 20% to nearly zero.",
    slugs: ["contract-monitoring"],
  },
];
