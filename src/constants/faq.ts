import { CALLS, HOURLY, priceOf } from "@/constants/call";
import { SITE } from "@/constants/site";
import type { Audience } from "@/lib/audience";

const HIRE_QUESTION = "How do I hire you?";
const CALL_QUESTION = "Can I book a call with you?";

const list = new Intl.ListFormat("en-GB", { type: "conjunction" });
const CALL_PRICES = list.format(CALLS.map(({ minutes, name }) => `$${priceOf(minutes)} for ${name.charAt(0).toLowerCase()}${name.slice(1)}`));

/** The questions clients ask before a first call. The chat answers with them, and llms.txt repeats them. */
export const FAQ = [
  {
    question: "What do you build?",
    answer:
      "Web apps, mobile apps, and the APIs, databases, payments and sign-in behind them. I also add AI features to products, such as assistants, document search and voice calls. Most of my work is in TypeScript, with Next.js, React, React Native and Node.js.",
  },
  {
    question: HIRE_QUESTION,
    answer: `Write a few lines about the project in the form on this site, or email me at ${SITE.email}. If you would rather work through Upwork, you can hire me from my profile there.`,
  },
  {
    question: CALL_QUESTION,
    answer: `Yes. It’s ${CALL_PRICES}. Pick a time under “Book an hour with me” on the home page, and I’ll write back to confirm it and tell you how to pay.`,
  },
  {
    question: "What do you charge?",
    answer: `My rate on Upwork is $${HOURLY} an hour, and a call with me costs the same. For a whole project, tell me what you need. I’ll write down what is included, and we agree on it before I start.`,
  },
  {
    question: "How does a project run?",
    answer:
      "We start with a call. Then I write down what is included, what is left out and when each part is due, and we agree on it. You get something to click through early, then new parts as they are finished. At the end I put it live and hand over the code and the documentation.",
  },
  {
    question: "What happens if something breaks after launch?",
    answer:
      "For 30 days after launch I fix bugs in what I built for free. After that I can stay on with a monthly retainer if you want me to.",
  },
  {
    question: "I have a prototype already. Can you finish it?",
    answer:
      "Yes. Send me the repository or a link. I’ll tell you what is solid, what will break once real people use it, and what it takes to launch. That is usually access rules, payments, error handling, tests and deployment. I keep what works.",
  },
  {
    question: "How do you keep AI costs down?",
    answer:
      "Three ways, mostly. The instructions that go with every question are stored, so the model rereads them for a fraction of the price. Easy questions go to a small model. The ones that everybody asks get an answer written by hand, which costs nothing. The home page has a sample bill where you can switch each of them on and see what it saves.",
  },
  {
    question: "Do you write code with AI?",
    answer:
      "Yes, with Claude Code and Cursor, every day. They make me faster, and I read, test and understand every change before it ships.",
  },
  {
    question: "How can I check your track record?",
    answer:
      "My Upwork profile is public. It shows Top Rated Plus, a 100% Job Success Score and a 5.0 rating from 13 reviews, over more than 2,400 hours of work. Clients write those reviews when a contract ends.",
  },
  {
    question: "Where are you, and which hours do you work?",
    answer:
      "I’m in Islamabad, Pakistan, which is five hours ahead of London in winter and ten ahead of New York. My clients are all over the world, and I usually reply the same day.",
  },
];

/** What changes for a client who came from Upwork. They are told to hire there, and nowhere else. */
const ON_UPWORK: Record<string, string> = {
  [HIRE_QUESTION]:
    "Reply to my proposal, or message me from my Upwork profile. Upwork asks clients and freelancers to keep the conversation there until a contract starts, so that is also where we book a call.",
  [CALL_QUESTION]: `Yes. It’s ${CALL_PRICES}, paid through Upwork. Pick a time under “Book an hour with me” on the home page. It writes a message that you can send me on Upwork.`,
};

/** The same answers for one audience. */
export const faqFor = (audience: Audience) =>
  audience === "direct" ? FAQ : FAQ.map(({ question, answer }) => ({ question, answer: ON_UPWORK[question] ?? answer }));
