import { about, billFor, type Savings } from "@/lib/ai-bill";
import type { Audience } from "@/lib/audience";
import { MEDAL } from "./history";
import { COUNTRIES } from "./outside";
import { CLIENTS, RECORD, REVIEWS } from "./record";
import { HIRE_LABEL, SITE } from "./site";
import { STRENGTHS } from "./strengths";

/** One moment of the tour: what the visitor does is in src/lib/room/acts.ts, and this is what Zuhayr says to it. */
export interface Beat {
  title: string;
  text: string;
  /** Word for word from a review, with the job it was left for. */
  quote?: { text: string; from: string };
  link?: { name: string; href: string };
}

export const STOP_IDS = ["welcome", "work", "why", "cv", "claude", "clients", "contact"] as const;
export type StopId = (typeof STOP_IDS)[number];

export interface Stop {
  id: StopId;
  name: string;
  beats: Beat[];
}

/** How many questions a month the bill on the desk is for. */
export const QUESTIONS = 50_000;

const none: Savings = { remember: false, small: false, written: false };
const all: Savings = { remember: true, small: true, written: true };

const longest = CLIENTS.find(({ contracts }) => contracts.some(({ start, end }) => start.startsWith("2025-08") && !end));

const work = (title: string, slug: string, text: string): Beat => ({ title, text, link: { name: `Read about ${title}`, href: `/work/${slug}` } });

/** The first is long enough without its proof, which the visitor sees on the page of the book. */
const strength = ({ name, says, proof }: (typeof STRENGTHS)[number], index: number): Beat => ({ title: name, text: index ? `${says} ${proof}` : says });

const review = (index: number, title: string): Beat => ({ title, text: "", quote: { text: REVIEWS[index].quote, from: `${REVIEWS[index].job}, ${REVIEWS[index].when}` } });

const contact: Record<Audience, Beat> = {
  direct: {
    title: "Tell me what you want to build",
    text: "Write me a few lines about it. I reply with how I would approach it, usually the same day. You get a recommendation, a plan with dates and a price before any work starts.",
    link: { name: HIRE_LABEL.direct, href: "/#contact" },
  },
  upwork: {
    title: "Tell me what you want to build",
    text: "Reply to my proposal, or message me from my Upwork profile. I reply with how I would approach it, usually the same day. You get a recommendation, a plan with dates and a price before any work starts.",
    link: { name: HIRE_LABEL.upwork, href: SITE.upwork },
  },
};

/**
 * How long somebody needs for a text while there is also something to look at, in seconds. The page of the tour adds them up,
 * and the home page and the chat say the same number in words.
 */
export const readingTime = ({ title, text, quote }: Beat) => 2 + (title.length + text.length + (quote ? quote.text.length : 0)) / 16.5;

/** The whole tour, in the order in which the visitor takes it. */
export const tourFor = (audience: Audience): Stop[] => [
  {
    id: "welcome",
    name: "Welcome",
    beats: [
      {
        title: "Welcome to my room",
        text: "This is the room I work in, in 3D. A visitor wants to know whether I’m the right person for their project, so I show them around. Come along, or explore the room yourself at any time.",
      },
      {
        title: "I’m Zuhayr Tariq",
        text: "I’m a full-stack developer in Karachi. I lead engineering at Starling MX, and I build web apps, AI features and internal tools for clients around the world.",
      },
      {
        title: "What I do best",
        text: "I take your product from research to launch: the screens, the API, the database, payments, sign-in and hosting. You deal with one person, who is responsible for all of it.",
      },
      {
        title: "This is Muezza",
        text: "Muezza is my Persian cat, modelled here on photos of her. She comes along on the rest of the tour. When you explore the room yourself, you can also feed her or throw a ball for her.",
      },
    ],
  },
  {
    id: "work",
    name: "My work",
    beats: [
      { title: "Five products that are live", text: "This laptop travels with me. It shows five products that I have built or lead. All of them are in use today, and you can try them yourself." },
      work("Starling MX", "starling-mx", "Starling MX keeps what a company has approved in one library, and the AI tools its people use answer from it. I’m the lead developer. I run engineering on the web app and on the layer that hands each model the documents it needs."),
      work("Runes", "runes", "Runes is a companion app for the Riftbound card game, with more than 60,000 players. I built its website on my own, including the search across more than 1,100 cards."),
      work("Analytra", "analytra", "Analytra brings a marketing team’s numbers into one place and answers questions about them in plain English. I built that assistant, the summaries on each dashboard and the reports."),
      work("Hypecaster", "hypecaster", "Hypecaster makes short video ads. It writes the script, records the voiceover, finds the footage and adds the captions. I built it in Next.js and TypeScript, on Supabase."),
      work("Yip", "yip", "Yip helps people adopt a pet. You describe the animal you want in your own words, and it ranks more than 48,000 listings by how well they fit. I built all of it alone."),
    ],
  },
  { id: "why", name: "Why hire me", beats: STRENGTHS.map(strength) },
  {
    id: "cv",
    name: "My CV",
    beats: [
      {
        title: "Karachi, 2019 to 2023",
        text: "I studied computer science at the Institute of Business Management on a merit scholarship, and finished at the top of my class with 3.8 out of 4. That is what the gold medal is for. During the degree I also wrote reports in SAP, as an intern at Lucky Cement.",
        link: { name: "See my name on the university’s list", href: MEDAL.proof },
      },
      {
        title: "Istanbul, spring 2022",
        text: "I spent one semester of the degree at Istanbul Aydin University in Turkey, as an exchange student on a scholarship. I took web development and software testing there.",
      },
      {
        title: "The first clients, 2022 to 2023",
        text: "My first paid project on Upwork was a booking site on WordPress, in August 2022. Then I built client web apps at TFM Digital, front end and back end, and React apps at EZ Solvers.",
      },
      {
        title: "Oil and gas, 2023 to 2024",
        text: "At Prime International Oil and Gas I built a dashboard that follows every active contract and emails the person responsible before a date passes. Missed call-offs and expiries fell from about 20% to nearly zero. My master’s degree is from FAST NUCES, with a GPA of 3.89 out of 4.",
        link: { name: "Read about the dashboard", href: "/work/contract-monitoring" },
      },
      {
        title: "Upwork, 2025 to now",
        text: `Each tower here is a client, as tall as the hours I have worked for them. Together they are more than ${RECORD.hours} hours since April 2025. The cranes stand on the contracts that are still running.`,
      },
      {
        title: "Karachi, 2026 to now",
        text: "I live in Karachi, and I work with clients around the world from here. In April 2026 I became the lead developer at Starling MX.",
        link: audience === "direct" ? { name: "Download my CV", href: SITE.resume } : { name: "Read more about me", href: "/about" },
      },
    ],
  },
  {
    id: "claude",
    name: "How I use Claude",
    beats: [
      {
        title: "The best models, set up well",
        text: "I work with the best AI models there are, and I keep improving how I use them: the instructions, the tools and the skills they are given. Every feature starts with research and a plan, and no code is written until the plan is right.",
      },
      {
        title: "Claude writes in small steps",
        text: "Claude Code writes the code and the tests for one step at a time, and I decide what the step is. In this example it builds a job that warns people before a contract expires.",
      },
      { title: "I review every change", text: "I read, test and understand every change before it goes live. The tools make me faster, and I am responsible for everything you receive." },
      {
        title: "You know what AI will cost",
        text: `This receipt is for an assistant that answers ${QUESTIONS.toLocaleString("en-US")} questions a month. The right models and a good setup bring its bill down from ${about(billFor(QUESTIONS, none).total)} to about ${about(billFor(QUESTIONS, all).total)}. I plan your running costs in the same way before I build.`,
      },
    ],
  },
  {
    id: "clients",
    name: "What clients say",
    beats: [
      {
        title: `${RECORD.jobSuccess} Job Success on Upwork`,
        text: `Clients have left ${RECORD.reviews} reviews, with an average of ${RECORD.rating}. Upwork gives me its Top Rated Plus badge. Everything on this wall can be checked on my public profile.`,
      },
      review(0, "“Deadlines were respected”"),
      review(1, "“Delivered on time”"),
      {
        title: "Contracts that continue",
        text: `Every bar is a contract since April 2025. One client started with me in August 2025 and is still with me, after ${longest?.hours?.replace(" hours so far", "") ?? "more than 1,000"} hours.`,
      },
    ],
  },
  { id: "contact", name: "Work with me", beats: [contact[audience]] },
];

/** What is said about a thing in the room. One with a stop takes the visitor to that part of the tour, and a link is only shown on the main site. */
export interface ThingWords {
  name: string;
  title: string;
  text: string;
  stop?: StopId;
  link?: { name: string; href: string };
}

/** What can be looked at and used when somebody walks around alone. */
export const THINGS = {
  laptop: { name: "My work", stop: "work", title: "", text: "" },
  books: { name: "Why hire me", stop: "why", title: "", text: "" },
  table: { name: "My CV", stop: "cv", title: "", text: "" },
  frames: { name: "What clients say", stop: "clients", title: "", text: "" },
  chair: { name: "Zuhayr", title: "My own chair", text: "The chair is modelled on a photo of my real one. I’m listening, so ask me anything about my work." },
  cat: { name: "Muezza", title: "Muezza", text: "This is my Persian cat, modelled on photos of her. She walks around the room as she likes, and she stays when you stroke her." },
  bowl: { name: "Muezza’s bowl", title: "Feed Muezza", text: "" },
  padel: { name: "My padel racket", title: "My padel racket", text: "When I’m not working, I’m often on a padel court. In this room the ball belongs to Muezza. Throw it, and she runs after it." },
  desk: { name: "My desk", title: "My desk", text: "I work on a Mac mini with two monitors, and on three laptops. When I leave the desk, it is usually to play padel or to travel." },
  receipt: { name: "The AI bill", stop: "claude", title: "", text: "" },
  window: { name: "Window", title: "The view", text: "This is Karachi, the city I live in: the white dome of the Mazar-e-Quaid, and the Arabian Sea behind it. Change the time of day below to see the light move through the room." },
  player: { name: "Record player", title: "The music", text: "I have six records, and each part of the tour has its own: Afternoon sun, Evening flute, Night shift, Mountain road, Waltz for Muezza and Departures. They were made for this room. Press the record player again to hear the next one." },
  pinboard: { name: "How a project runs", title: "How a project runs", text: "You tell me what you need. I research the problem, write down what is included, what it costs and when each part is due, and build in stages that you can try. After launch I fix bugs in my work for 30 days at no charge." },
  degree: { name: "My degree", title: "My degree", text: "I finished my bachelor’s degree in computer science at the top of my class, with 3.8 out of 4. My master’s degree is from FAST NUCES, with a GPA of 3.89 out of 4." },
  medal: {
    name: "My gold medal",
    title: "Gold medal, BS in Computer Science",
    text: `I finished at the top of my class at the Institute of Business Management in Karachi. In ${MEDAL.when} the university awarded me the gold medal for my programme, one of ${MEDAL.medals} gold medals among ${MEDAL.graduates} graduates.`,
    link: { name: "See my name on the university’s list", href: MEDAL.proof },
  },
  exchange: {
    name: "Exchange in Istanbul",
    title: "A semester in Istanbul",
    text: "In spring 2022 I was an exchange student at Istanbul Aydin University in Turkey, on a scholarship. I took web development and software testing there.",
  },
  suitcase: { name: "My suitcase", title: "My suitcase", text: `I like to travel. So far I have been to ${COUNTRIES}. One of my laptops comes along, so clients can still reach me.` },
  globe: { name: "Globe", title: "Clients around the world", text: "My clients are in many time zones. I’m five hours ahead of London in winter and ten hours ahead of New York, and I usually reply the same day." },
  clock: { name: "Clock", title: "The time in Karachi", text: "" },
  sign: { name: "The sign", title: "My name in Urdu", text: "The sign says Zuhayr Tariq. Press it again to switch it off or on." },
  lamp: { name: "Lamp", title: "The lamps", text: "Press the lamp again to switch all the lamps off or on." },
} as const satisfies Record<string, ThingWords>;

export type ThingId = keyof typeof THINGS;

/** What a visitor can do for Muezza, and what the page says meanwhile. */
export const CARE = {
  stroke: { name: "Stroke her", title: THINGS.cat.title, text: THINGS.cat.text },
  feed: { name: "Feed her", title: "Feeding Muezza", text: "She hears the tin from anywhere in the room, and comes running. The bowl has her name on it." },
  play: { name: "Throw the ball", title: "Playing with Muezza", text: "Choose a place on the floor to throw the ball there. She runs after it and pats it back to you." },
} as const satisfies Record<string, { name: string; title: string; text: string }>;

export type Care = keyof typeof CARE;

/** After how many bowls she has had enough for now, and what the page says then. */
export const HELPINGS = 3;
export const FULL = "She has had three bowls and is full for now. You can still stroke her or throw the ball.";
