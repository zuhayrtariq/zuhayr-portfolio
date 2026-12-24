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
    name: "I research before I build",
    says: "Research is the part I enjoy most, and every project starts with it. I look at how others have solved the problem, read up on the tools that could do the job, and compare what each would cost you to run. You get a recommendation and the reasons for it before you commit to a budget.",
    proof: "The AI cost calculator on this site is a small example. It compares two models at the prices Anthropic publishes.",
    link: { name: "See the calculator", href: "#ai-bill" },
  },
  {
    name: "I understand quickly",
    says: "You explain the business, and I turn it into a plan and working software without a long handover.",
    proof: "A client wrote about my “ability to quickly understand requirements and translate them into clean, functional solutions.”",
  },
  {
    name: "I deliver on time",
    says: "Each part of the work has a date. If a date is at risk, you hear it from me early.",
    proof: "From another review: “Delivered on time, communicated excellently throughout, and went above & beyond with helpful suggestions.”",
  },
  {
    name: "I keep my word",
    says: "What is included, what it costs and when it is due are written down before I start. I stand by that.",
    proof: `My Job Success Score on Upwork is ${RECORD.jobSuccess}, and one client’s contract has run since August 2025.`,
  },
  {
    name: "I own my mistakes",
    says: "If something I built is wrong, I say so, correct it and explain what happened.",
    proof: "For 30 days after launch I fix bugs in my work at no charge.",
  },
  {
    name: "I put in the hours",
    says: "I work hard and stay with a problem until it is solved.",
    proof: `I have logged more than ${RECORD.hours} hours for clients on Upwork since April 2025.`,
  },
];

/** What Zuhayr does best, each with the projects that show it. */
export const ABILITIES: { name: string; says: string; slugs: string[] }[] = [
  {
    name: "Complete products",
    says: "I take a product from research to launch: the screens, the API, the database, payments, sign-in and hosting. One person is responsible for all of it.",
    slugs: ["runes", "yip"],
  },
  {
    name: "AI features that earn their cost",
    says: "I build assistants that answer from a company’s own documents and data, and I plan what they will cost to run as carefully as how they work.",
    slugs: ["starling-mx", "analytra"],
  },
  {
    name: "Tools that solve a business problem",
    says: "I start from what has to improve. At an oil and gas company, missed contract deadlines fell from about 20% to nearly zero with the dashboard I built.",
    slugs: ["contract-monitoring"],
  },
];
