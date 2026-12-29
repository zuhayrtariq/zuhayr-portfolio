import { CALLS, HOURLY, priceOf } from "@/constants/call";
import { RECORD } from "@/constants/record";

export interface HireTopic {
  /** What somebody would type into a search engine, as a heading. */
  name: string;
  says: string;
  links?: { name: string; href: string }[];
}

const [short, hour] = CALLS;

/** The page for somebody who searched for a developer and has not heard of Zuhayr. Only the normal copy of the site has it. */
export const HIRE_TOPICS: HireTopic[] = [
  {
    name: "Web apps in Next.js and React",
    says: "I build the interface, the API, the database, payments and sign-in, then put it online. I made the website for Runes on my own, with a search across more than 1,100 cards. I also built all of Yip, a pet adoption platform with more than 48,000 listings.",
    links: [
      { name: "Runes", href: "/work/runes" },
      { name: "Yip", href: "/work/yip" },
    ],
  },
  {
    name: "AI assistants that use your own data",
    says: "At Starling MX I lead the work on giving AI tools the company documents they need to answer from. For Analytra I built an assistant that takes a question in plain English and answers it from a company’s website, ad, CRM and Stripe numbers.",
    links: [
      { name: "Starling MX", href: "/work/starling-mx" },
      { name: "Analytra", href: "/work/analytra" },
    ],
  },
  {
    name: "Dashboards and internal tools",
    says: "Prime, an oil and gas company, was missing about 20% of its contract deadlines. I built a dashboard on top of their SAP data that emails the right person before a date passes, and that fell to nearly zero.",
    links: [{ name: "The contract dashboard", href: "/work/contract-monitoring" }],
  },
  {
    name: "Finishing a prototype",
    says: "Send me the repository or a link, including one you made with an AI tool. I’ll tell you what works, what will break with real users and what is missing before launch. I keep the parts that work.",
  },
  {
    name: "What it costs",
    says: `I charge $${HOURLY} an hour. For a whole project you get a written scope and a price first, and nothing starts until you agree. A call is $${priceOf(short.minutes)} for 30 minutes or $${priceOf(hour.minutes)} for an hour.`,
    links: [{ name: "Book a call", href: "/#call" }],
  },
  {
    name: "After launch",
    says: "The code and the documentation are yours. I fix bugs in my work free of charge for 30 days, and I can stay on each month after that.",
  },
  {
    name: "Working with a developer in Karachi",
    says: `Karachi is five hours ahead of London in winter and ten ahead of New York. I usually reply the same day. Since April 2025 I’ve worked more than ${RECORD.hours} hours for clients on Upwork, where my ${RECORD.reviews} reviews average ${RECORD.rating}.`,
  },
];
