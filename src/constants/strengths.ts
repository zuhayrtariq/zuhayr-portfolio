import { about, billFor } from "@/lib/ai-bill";
import { RECORD } from "./record";

/** A month of the example in the AI bill, before and after the three decisions that bring it down. */
const BILL = [false, true].map((on) => about(billFor(50_000, { remember: on, small: on, written: on }).total));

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
    name: "I research before I build",
    says: "Research is the part I enjoy most, and it protects your budget. I look at how others have solved the same problem, compare the tools that could do the job, and work out what each would cost you to run. You get a recommendation, with the reasons for it, before any code is written.",
    proof: `The AI cost calculator on this site is a small example. Three decisions bring its bill from ${BILL[0]} a month down to ${BILL[1]}.`,
    link: { name: "Try the calculator", href: "#ai-bill" },
  },
  {
    name: "I understand quickly",
    says: "You explain your business once, in your own words. I turn it into a written plan and then into working software, so you don’t need a technical specification to begin.",
    proof: "A client wrote about my “ability to quickly understand requirements and translate them into clean, functional solutions.”",
  },
  {
    name: "I deliver on time",
    says: "Every part of the work has a date that we agree on before I start. If one is at risk, you hear it from me early, while there is still time to decide what to do.",
    proof: "From another review: “Delivered on time, communicated excellently throughout, and went above & beyond with helpful suggestions.”",
  },
  {
    name: "I keep my word",
    says: "What is included, what it costs and when it is due are in writing before the work begins, and I hold to it. You know what you will get and what you will pay.",
    proof: `My Job Success Score on Upwork is ${RECORD.jobSuccess}. One client has worked with me since August 2025, for 1,490 hours so far.`,
  },
  {
    name: "I own my mistakes",
    says: "If something I built is wrong, you hear it from me. I correct it and explain what happened.",
    proof: "For 30 days after launch I fix bugs in my work at no charge.",
  },
  {
    name: "I put in the hours",
    says: "I work hard, and I stay with a problem until it is solved.",
    proof: `I have logged more than ${RECORD.hours} hours for clients on Upwork since April 2025.`,
  },
];

/** What Zuhayr does best, each with the projects that show it. */
export const ABILITIES: { name: string; says: string; slugs: string[] }[] = [
  {
    name: "Complete products",
    says: "I take a product from research to launch: the screens, the API, the database, payments, sign-in and hosting. You deal with one person, who is responsible for all of it.",
    slugs: ["runes", "yip"],
  },
  {
    name: "AI features that earn their cost",
    says: "I build assistants that answer from your company’s own documents and data. You know what one will cost to run before I build it, and it is designed to keep that cost low.",
    slugs: ["starling-mx", "analytra"],
  },
  {
    name: "Tools that solve a business problem",
    says: "I start from the result you need and build the tool that gets you there. At an oil and gas company, missed contract deadlines fell from about 20% to nearly zero with the dashboard I built.",
    slugs: ["contract-monitoring"],
  },
];
