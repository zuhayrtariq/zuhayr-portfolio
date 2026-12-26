import { CALLS, HOURLY, priceOf } from "@/constants/call";
import { SITE } from "@/constants/site";
import type { Audience } from "@/lib/audience";

const HIRE_QUESTION = "How do I hire you?";
const CALL_QUESTION = "Can I book a call with you?";
const CV_QUESTION = "Can I see your CV?";

const list = new Intl.ListFormat("en-GB", { type: "conjunction" });
const CALL_PRICES = list.format(CALLS.map(({ minutes, name }) => `$${priceOf(minutes)} for ${name.charAt(0).toLowerCase()}${name.slice(1)}`));

/** The questions clients ask before a first call. The chat answers with them, and llms.txt repeats them. */
export const FAQ = [
  {
    question: "Why should I hire you?",
    answer:
      "You work with one person who does the research, writes the plan and builds the product. I learn a business quickly, suggest improvements along the way and keep to the dates we agree. If something goes wrong on my side, I tell you straight away and fix it. On Upwork I have a 100% Job Success Score and 13 reviews averaging 5.0.",
  },
  {
    question: "What do you do best?",
    answer:
      "Three things. I build complete products, from the interface to the database, payments and hosting. I add AI features that answer from a company’s own data, at a running cost that stays low. And I build tools that solve a business problem, such as the dashboard that cut an oil and gas company’s missed contract deadlines from about 20% to nearly zero.",
  },
  {
    question: "How do you research a project?",
    answer:
      "I look at how others have solved the same problem, read the documentation for the tools that fit, and compare what each would cost you to run. You get a recommendation with my reasoning, and we agree on the scope before I write any code.",
  },
  {
    question: "What do you build?",
    answer:
      "Web and mobile apps, along with the APIs, databases, payments and sign-in behind them. I also add AI features such as assistants, document search and voice calls. Most of my work is in TypeScript, with Next.js, React, React Native and Node.js.",
  },
  {
    question: HIRE_QUESTION,
    answer: `Tell me about your project through the form on this site, or email me at ${SITE.email}. I’ll reply with how I’d approach it, usually the same day. If you prefer Upwork, you can hire me there from my profile.`,
  },
  {
    question: CALL_QUESTION,
    answer: `Yes. It’s ${CALL_PRICES}. Pick a time under “Book a consultation” on the home page, and I’ll write back to confirm it and explain how to pay.`,
  },
  {
    question: "What do you charge?",
    answer: `My rate is $${HOURLY} an hour, both on Upwork and for calls. For a full project, tell me what you need and I’ll send you a written scope and price. You decide before any work starts.`,
  },
  {
    question: "How does a project work?",
    answer:
      "It starts with a message or a call about what you need. I research the problem, then send you a written plan covering what’s included, what it costs and when each part is due. Once you approve it, you get an early version to try, followed by each new part as it’s ready. At the end I launch it and hand over the code and documentation.",
  },
  {
    question: "Do you deliver on time?",
    answer:
      "Yes. We agree on a date for each part before I start. If one is ever at risk, I tell you early, while you still have options. Clients mention it in their Upwork reviews: “Delivered on time” and “Deadlines were respected”.",
  },
  {
    question: "What happens if something breaks after launch?",
    answer:
      "I fix bugs in my work free of charge for 30 days after launch. If the mistake was mine, I’ll say so and explain what happened. After that, I can stay on with a monthly retainer if you’d like.",
  },
  {
    question: "I have a prototype already. Can you finish it?",
    answer:
      "Yes. Send me the repository or a link. I’ll tell you what is solid, what will break once real people use it and what it needs before launch. That is usually access rules, payments, error handling, tests and deployment. I keep everything that works.",
  },
  {
    question: "How do you keep AI costs down?",
    answer:
      "In three ways. I cache the instructions that go with every question, so the model rereads them at a fraction of the price. Simple questions go to a smaller, cheaper model. The most common questions get an answer written in advance, which costs nothing. Before any of that, I test which model gives good answers for the least money.",
  },
  {
    question: "Can you build something in 3D for my product?",
    answer:
      "Yes. The 3D tour on this site is an example. It runs in the browser, even on a phone, with no app to install. Tell me what your customers should see, and I’ll reply with how I’d build it and what it would cost.",
  },
  {
    question: "How do you work with AI?",
    answer:
      "I use the best models available, through Claude Code and Cursor, every day. I keep refining the instructions, tools and skills I give them, which makes me faster. I still read, test and understand every change before it goes live, and I’m responsible for the result.",
  },
  {
    question: "Will you suggest improvements?",
    answer:
      "Yes. As I work, I look for things like a simpler flow, a cheaper service or a feature your customers are likely to ask for. I explain what I’d change and why, and the choice is yours. One client wrote that I “went above & beyond with helpful suggestions.”",
  },
  {
    question: "How can I check your track record?",
    answer:
      "My Upwork profile is public. It shows my Top Rated Plus badge, a 100% Job Success Score and a 5.0 rating from 13 reviews, across more than 2,400 hours of work. My university has also published its list of gold medallists, with my name on it.",
  },
  {
    question: CV_QUESTION,
    answer:
      "Yes. The About page covers where I studied and worked, and has a PDF to download. In the 3D tour, my CV is a paper city you can walk through.",
  },
  {
    question: "Where are you based, and what hours do you work?",
    answer:
      "I’m based in Karachi, Pakistan, five hours ahead of London in winter and ten ahead of New York. I work with clients around the world and usually reply the same day.",
  },
];

/** What changes for a client who came from Upwork. They are told to hire there, and nowhere else. */
const ON_UPWORK: Record<string, string> = {
  [HIRE_QUESTION]:
    "Reply to my proposal, or message me from my Upwork profile. I’ll reply with how I’d approach your project, usually the same day. Upwork asks clients and freelancers to keep the conversation there until a contract starts, so we would arrange a call there too.",
  [CALL_QUESTION]: `Yes. It’s ${CALL_PRICES}, paid through Upwork. Pick a time under “Book a consultation” on the home page, and it writes a message for you to send me on Upwork.`,
  [CV_QUESTION]: "Yes. The About page covers where I studied and worked. In the 3D tour, my CV is a paper city you can walk through.",
};

/** The same answers for one audience. */
export const faqFor = (audience: Audience) =>
  audience === "direct" ? FAQ : FAQ.map(({ question, answer }) => ({ question, answer: ON_UPWORK[question] ?? answer }));
