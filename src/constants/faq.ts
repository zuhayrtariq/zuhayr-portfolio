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
      "You get the research, the plan and the finished product from one person who takes responsibility for it. I learn a business quickly, suggest improvements while I work, and deliver on the dates we agree. If I make a mistake, you hear it from me first and I put it right. On Upwork I have a 100% Job Success Score and 13 reviews that average 5.0.",
  },
  {
    question: "What do you do best?",
    answer:
      "Three things. I build complete products, from the screens to the database, payments and hosting. I add AI features that answer from a company’s own data, with the best model for the task and a running cost that stays low. And I build tools that solve a business problem, such as the dashboard that took missed contract deadlines from about 20% to nearly zero.",
  },
  {
    question: "How do you research a project?",
    answer:
      "I look at how others have solved the same problem, read the documentation of the tools that fit, and compare what each would cost you to run. You get a recommendation with the reasons for it, and then we agree on the scope before any code is written.",
  },
  {
    question: "What do you build?",
    answer:
      "Web apps, mobile apps, and the APIs, databases, payments and sign-in behind them. I also add AI features to products, such as assistants, document search and voice calls. Most of my work is in TypeScript, with Next.js, React, React Native and Node.js.",
  },
  {
    question: HIRE_QUESTION,
    answer: `Write a few lines about your project in the form on this site, or email me at ${SITE.email}. I reply with how I would approach it, usually the same day. If you would rather work through Upwork, you can hire me from my profile there.`,
  },
  {
    question: CALL_QUESTION,
    answer: `Yes. It’s ${CALL_PRICES}. Pick a time under “Book a consultation” on the home page, and I’ll write back to confirm it and tell you how to pay.`,
  },
  {
    question: "What do you charge?",
    answer: `My rate is $${HOURLY} an hour, on Upwork and for a call. For a whole project, tell me what you need. I’ll write down what is included and what it costs, and you decide before any work starts.`,
  },
  {
    question: "How does a project run?",
    answer:
      "It starts with a message or a call in which you tell me what you need. I research the problem and the tools that fit, and come back with a written plan: what is included, what it costs and when each part is due. Once we agree on it, you get an early version to try, and then each new part as it is finished. At the end I put it live and hand over the code and the documentation.",
  },
  {
    question: "Do you deliver on time?",
    answer:
      "Yes. Each part has a date that we agree on before I start, and if one is at risk I tell you while there is still time to decide what to do. Clients mention it in their Upwork reviews: “Delivered on time” and “Deadlines were respected”.",
  },
  {
    question: "What happens if something breaks after launch?",
    answer:
      "For 30 days after launch I fix bugs in what I built at no charge. If a mistake was mine, you hear it from me, with an explanation of what happened. After that I can stay on with a monthly retainer if you want me to.",
  },
  {
    question: "I have a prototype already. Can you finish it?",
    answer:
      "Yes. Send me the repository or a link. I’ll tell you what is solid, what will break once real people use it, and what it takes to launch. That is usually access rules, payments, error handling, tests and deployment. I keep what works.",
  },
  {
    question: "How do you keep AI costs down?",
    answer:
      "In three ways. The instructions that go with every question are stored, so the model rereads them for a fraction of the price. Simple questions go to a smaller model. The most common ones get an answer written in advance, which costs nothing. Before all of that, I test which model gives good answers for the least money.",
  },
  {
    question: "Can you build something in 3D for my product?",
    answer:
      "Yes. The 3D tour on this site is an example. It runs in the browser, on a phone too, without an app or a download. Tell me what your customers should see, and I’ll reply with how I would build it and what it would cost.",
  },
  {
    question: "How do you work with AI?",
    answer:
      "I use the best models available, with Claude Code and Cursor every day, and I keep improving the instructions, tools and skills I give them. That makes me faster. I read, test and understand every change before it goes live, and I am responsible for all of the result.",
  },
  {
    question: "Will you suggest improvements?",
    answer:
      "Yes. While I work, I look for what could be better, such as a simpler flow, a service that costs less or a feature your customers are likely to ask for. I tell you what I would do and why, and you decide. One client wrote that I “went above & beyond with helpful suggestions.”",
  },
  {
    question: "How can I check your track record?",
    answer:
      "My Upwork profile is public. It shows Top Rated Plus, a 100% Job Success Score and a 5.0 rating from 13 reviews, over more than 2,400 hours of work. Clients write those reviews when a contract ends. The gold medal from my degree is on record too, in a report on my university’s website.",
  },
  {
    question: CV_QUESTION,
    answer:
      "Yes. The About page has where I studied and worked, and the PDF to download. In the 3D tour it is a paper city, and you can walk through it.",
  },
  {
    question: "Where are you, and which hours do you work?",
    answer:
      "I’m in Karachi, Pakistan, which is five hours ahead of London in winter and ten ahead of New York. My clients are all over the world, and I usually reply the same day.",
  },
];

/** What changes for a client who came from Upwork. They are told to hire there, and nowhere else. */
const ON_UPWORK: Record<string, string> = {
  [HIRE_QUESTION]:
    "Reply to my proposal, or message me from my Upwork profile. I reply with how I would approach your project, usually the same day. Upwork asks clients and freelancers to keep the conversation there until a contract starts, so that is also where we book a call.",
  [CALL_QUESTION]: `Yes. It’s ${CALL_PRICES}, paid through Upwork. Pick a time under “Book a consultation” on the home page. It writes a message that you can send me on Upwork.`,
  [CV_QUESTION]: "Yes. The About page has where I studied and worked. In the 3D tour my CV is a paper city, and you can walk through it.",
};

/** The same answers for one audience. */
export const faqFor = (audience: Audience) =>
  audience === "direct" ? FAQ : FAQ.map(({ question, answer }) => ({ question, answer: ON_UPWORK[question] ?? answer }));
