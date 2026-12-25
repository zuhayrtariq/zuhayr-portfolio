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
    name: "I research before I build",
    says: "Every project starts with research, which is the part I enjoy most. I study how others have solved the same problem, compare the tools that fit, and work out what each would cost you to run. You get a clear recommendation with my reasons, and the decision is yours.",
    proof: "For an oil and gas company I built a dashboard that brought missed contract deadlines down from about 20% to nearly zero.",
    link: { name: "Read about the dashboard", href: "/work/contract-monitoring" },
  },
  {
    name: "I understand quickly",
    says: "Explain your business once, in your own words, and I come back with a written plan. You don’t need a technical specification, or the vocabulary for one.",
    proof: "A client wrote about my “ability to quickly understand requirements and translate them into clean, functional solutions.”",
  },
  {
    name: "I bring you ideas",
    says: "You get my judgement along with my code. While I work, I look for what could be better: a simpler flow, a service that costs less, a feature your customers are likely to ask for. I tell you what I would do and why, and you decide.",
    proof: "From another review: “Delivered on time, communicated excellently throughout, and went above & beyond with helpful suggestions.”",
  },
  {
    name: "I deliver on time",
    says: "Scope, price and dates are agreed in writing before I start, and I keep to them. If a date is ever at risk, you hear it from me early enough to decide what to do.",
    proof: `My Job Success Score on Upwork is ${RECORD.jobSuccess}, and one client has worked with me since August 2025, for 1,490 hours so far.`,
  },
  {
    name: "I own my mistakes",
    says: "I answer for everything I deliver. If I get something wrong, you hear it from me first: what happened, what it affects and how I am putting it right.",
    proof: "For 30 days after launch I fix bugs in my work at no charge.",
  },
  {
    name: "I put in the hours",
    says: "I work hard and I finish what I start. When a problem is difficult, I stay with it until it is solved.",
    proof: `I finished my degree at the top of my class, with the gold medal, and I have logged more than ${RECORD.hours} hours for clients on Upwork since April 2025.`,
    link: { name: "See the university’s report", href: MEDAL.report },
  },
];

/** What Zuhayr does best, each with the projects that show it. */
export const ABILITIES: { name: string; says: string; slugs: string[] }[] = [
  {
    name: "Complete products",
    says: "I take a product from the first research to the launch: the screens, the API, the database, payments, sign-in and hosting. You deal with one person, who is responsible for all of it.",
    slugs: ["runes", "yip"],
  },
  {
    name: "AI features that earn their cost",
    says: "I build assistants that answer from your company’s own documents and data. I choose the best model for each task and tune how it is used, so the answers are reliable and the running cost stays low.",
    slugs: ["starling-mx", "analytra"],
  },
  {
    name: "Tools that solve a business problem",
    says: "I start from the result you need and work back to the tool that gets you there. At an oil and gas company, the dashboard I built took missed contract deadlines from about 20% to nearly zero.",
    slugs: ["contract-monitoring"],
  },
];
