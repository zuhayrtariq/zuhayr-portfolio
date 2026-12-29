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
  /** What the button says that ends the tour here and lets the visitor look around. */
  leave?: string;
}

export const STOP_IDS = ["welcome", "work", "claude", "cv", "clients", "contact"] as const;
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

const work = (title: string, slug: string, text: string): Beat => ({ title, text, link: { name: `Read more about ${title}`, href: `/work/${slug}` } });

/** The first is long enough without its proof, which the visitor sees on the page of the book. */
const strength = ({ name, says, proof }: (typeof STRENGTHS)[number], index: number): Beat => ({ title: name, text: index ? `${says} ${proof}` : says });

const review = (index: number, title: string): Beat => ({ title, text: "", quote: { text: REVIEWS[index].quote, from: `${REVIEWS[index].job}, ${REVIEWS[index].when}` } });

/** The last sentence of a review, word for word, for a scene that is over soon. */
const lastWords = ({ quote, job, when }: (typeof REVIEWS)[number]) => ({ text: quote.slice(quote.lastIndexOf(". ") + 2), from: `${job}, ${when}` });

const PLAN = "I usually reply the same day with how I’d approach it. You’ll have a recommendation, a plan with dates and a price before any work begins.";

const contact: Record<Audience, Beat> = {
  direct: { title: "Tell me what you want to build", text: `Send me a few lines about your project. ${PLAN}`, link: { name: HIRE_LABEL.direct, href: "/#contact" } },
  upwork: { title: "Tell me what you want to build", text: `Reply to my proposal, or message me on Upwork. ${PLAN}`, link: { name: HIRE_LABEL.upwork, href: SITE.upwork } },
};

/** How long somebody needs for a text while there is also something to look at, in seconds. */
export const readingTime = ({ title, text, quote }: Beat) => 2 + (title.length + text.length + (quote ? quote.text.length : 0)) / 16.5;

/** How long the whole tour takes, in words. Every page that mentions it says this. A scene can be longer than its text, so it is measured and not added up. */
export const LENGTH = "three minutes";

/**
 * The whole tour, in the order in which the visitor takes it. It is short on purpose: whoever wants to know more about a
 * project or a strength finds all of them in the room afterwards. See `THINGS`.
 */
export const tourFor = (audience: Audience): Stop[] => [
  {
    id: "welcome",
    name: "Welcome",
    beats: [
      {
        title: "Welcome to my room",
        text: `Come in. I’ll show you what I build, how I work and what my clients say. It takes about ${LENGTH}, and you can look around by yourself whenever you like.`,
      },
      {
        title: "I’m Zuhayr Tariq",
        text: "I’m a full-stack developer in Karachi and the lead developer at Starling MX. I take web products from the first idea to launch and look after every part of them. This is Muezza, who looks after me.",
      },
    ],
  },
  {
    id: "work",
    name: "My work",
    beats: [
      { title: "Have a seat", text: "This is where I work, and that is my own chair, modelled on a photo of the real one. Everybody gives it a spin." },
      {
        title: "Five products, all of them live",
        text: "Each of these is in use today, and I built it or lead its development. After the tour, open the laptop by the window to take a closer look at any of them.",
      },
    ],
  },
  {
    id: "claude",
    name: "How I use Claude",
    beats: [
      {
        title: "I plan it, Claude helps me write it",
        text: "I work with the best AI models available and keep refining how I use them. We build in small steps, and I review every change before it goes live. That includes Muezza’s.",
      },
    ],
  },
  {
    id: "cv",
    name: "My CV",
    beats: [
      {
        title: "Karachi, 2019 to 2023",
        text: "I studied computer science at the Institute of Business Management on a merit scholarship, and graduated at the top of my class with the gold medal.",
        link: { name: "See my name on the university’s list", href: MEDAL.proof },
      },
      {
        title: "Istanbul, spring 2022",
        text: "A scholarship took me to Istanbul Aydin University for a semester of web development and software testing. And yes, the giant behind the rooftops is Muezza.",
      },
      {
        title: "First clients, 2022 to 2023",
        text: "My first project on Upwork was a booking website. Web apps for the clients of TFM Digital and EZ Solvers came next.",
      },
      {
        title: "Oil and gas, 2023 to 2024",
        text: "At Prime International Oil and Gas I built a dashboard that cut missed contract dates from about 20% to nearly zero. My master’s degree, from FAST NUCES, stands next to it.",
        link: { name: "Read about the dashboard", href: "/work/contract-monitoring" },
      },
      {
        title: "Upwork, 2025 to today",
        text: `Every tower is a client, and its height shows the hours I have worked for them: more than ${RECORD.hours} in total. A crane marks a contract that is still running.`,
      },
      {
        title: "Karachi, 2026 to today",
        text: "I have led development at Starling MX since April 2026. Home is Karachi, and my clients are all over the world.",
        link: audience === "direct" ? { name: "Download my CV", href: SITE.resume } : { name: "Read more about me", href: "/about" },
      },
    ],
  },
  {
    id: "clients",
    name: "What clients say",
    beats: [
      {
        title: `${RECORD.jobSuccess} Job Success on Upwork`,
        text: `Clients have left ${RECORD.reviews} reviews, with an average rating of ${RECORD.rating}. This is from one of them:`,
        quote: lastWords(REVIEWS[1]),
      },
    ],
  },
  {
    id: "contact",
    name: "Your turn",
    beats: [
      {
        title: "Now the room is yours",
        text: "Walk around and try things. The laptop has my projects, the books on the shelf tell you why clients hire me, and Muezza is always ready for another round.",
        leave: "Look around now",
      },
      contact[audience],
    ],
  },
];

/**
 * What is said about a thing in the room. One with a stop takes the visitor to that part of the tour. One with items is
 * opened, and the visitor chooses what to see of it. A link is only shown on the main site.
 */
export interface ThingWords {
  name: string;
  title: string;
  text: string;
  stop?: StopId;
  link?: { name: string; href: string };
  items?: Beat[];
}

/** Addresses such as /room#muezza that lead to a thing in the room and leave out the tour, with what the button says there. */
export const DOORS: Record<string, { thing: "cat" | "laptop" | "books"; start: string }> = {
  muezza: { thing: "cat", start: "Meet Muezza" },
  projects: { thing: "laptop", start: "Open my projects" },
  why: { thing: "books", start: "See why clients hire me" },
};

/** What can be looked at and used when somebody walks around alone. */
export const THINGS = {
  laptop: {
    name: "My projects",
    title: "Five products, all of them live",
    text: "Choose one, and we’ll look at it together.",
    items: [
      work("Starling MX", "starling-mx", "Starling MX keeps everything a company has approved in one library, and its AI tools answer from it. As lead developer I’m responsible for the web app and for the layer that gives each model the right documents."),
      work("Runes", "runes", "Runes is a companion app for the card game Riftbound, with more than 60,000 players. I built its website on my own, including a search across more than 1,100 cards."),
      work("Analytra", "analytra", "Analytra brings all of a marketing team’s numbers together and answers questions about them in plain English. I built the assistant, the summaries on each dashboard and the reports."),
      work("Hypecaster", "hypecaster", "Hypecaster makes short video ads from start to finish: the script, the voiceover, the footage and the captions. I built it with Next.js, TypeScript and Supabase."),
      work("Yip", "yip", "Yip helps people adopt a pet. Describe the animal you’re hoping for, and it ranks more than 48,000 listings by how well they fit. I built all of it on my own."),
    ],
  },
  books: { name: "Why hire me", title: "Why hire me", text: "", items: STRENGTHS.map(strength) },
  table: { name: "My CV", stop: "cv", title: "", text: "" },
  frames: {
    name: "What clients say",
    title: "What clients say",
    text: "",
    items: [
      {
        title: `${RECORD.jobSuccess} Job Success`,
        text: `Clients have left ${RECORD.reviews} reviews on Upwork, with an average rating of ${RECORD.rating}, and I hold the Top Rated Plus badge. You can check everything on this wall on my public profile.`,
      },
      review(0, "Deadlines respected"),
      review(1, "Delivered on time"),
      {
        title: "Clients who stay",
        text: `Every bar on this chart is a contract since April 2025. One client has worked with me since that August, for ${longest?.hours?.replace(" hours so far", "") ?? "more than 1,000"} hours so far.`,
      },
    ],
  },
  chair: { name: "Zuhayr", title: "My chair", text: "It is modelled on a photo of my real one. I’m listening, so ask me anything about my work." },
  cat: { name: "Muezza", title: "Muezza", text: "My Persian cat, modelled on photos of her. She goes wherever she likes, and she stops for anybody who strokes her." },
  bowl: { name: "Muezza’s bowl", title: "Feed Muezza", text: "" },
  padel: { name: "My padel racket", title: "My padel racket", text: "Away from the desk, you’ll often find me on a padel court. In here the ball belongs to Muezza. Throw it, and she’s off." },
  desk: { name: "My desk", title: "My desk", text: "A white L-shaped desk, like my real one: a Mac mini, two monitors on their arms, three laptops and a ring light for calls. When I’m not sitting here, I’m usually playing padel or planning the next trip." },
  receipt: {
    name: "The AI bill",
    title: "You know what AI will cost",
    text: `This bill is for an assistant that answers ${QUESTIONS.toLocaleString("en-US")} questions a month. With the right models and a careful setup, it drops from ${about(billFor(QUESTIONS, none).total)} to about ${about(billFor(QUESTIONS, all).total)}. I work out your running costs the same way before I build.`,
    items: [],
  },
  window: { name: "Window", title: "The view", text: "Karachi, the city I live in: the white dome of the Mazar-e-Quaid, with the Arabian Sea behind it. Change the time of day below and watch the light move through the room." },
  player: { name: "Record player", title: "The music", text: "Six records, all made for this room: Afternoon sun, Evening flute, Night shift, Mountain road, Waltz for Muezza and Departures. Press the record player again for the next one." },
  pinboard: { name: "How a project runs", title: "How a project runs", text: "You tell me what you need. I research it and write down what is included, what it costs and when each part is due. Then I build in stages that you can try, and after launch I fix any bug in my work for 30 days free of charge." },
  degree: { name: "My degrees", title: "My degrees", text: "A bachelor’s in computer science from the Institute of Business Management, finished at the top of my class with a GPA of 3.8 out of 4, and a master’s from FAST NUCES with 3.89 out of 4." },
  medal: {
    name: "My gold medal",
    title: "Gold medal, BS in Computer Science",
    text: `The Institute of Business Management in Karachi awarded it to me in ${MEDAL.when} for finishing at the top of my programme. It was one of ${MEDAL.medals} gold medals among ${MEDAL.graduates} graduates.`,
    link: { name: "See my name on the university’s list", href: MEDAL.proof },
  },
  exchange: {
    name: "Exchange in Istanbul",
    title: "A semester in Istanbul",
    text: "In spring 2022 I went to Istanbul Aydin University as an exchange student, on a scholarship. I took web development and software testing there.",
  },
  suitcase: { name: "My suitcase", title: "My suitcase", text: `I love to travel. So far I have been to ${COUNTRIES}. A laptop always comes along, so clients can still reach me.` },
  painting: {
    name: "The painting",
    title: "The whirling dervish",
    text: "A print that hangs in my real room: a whirling dervish whose skirt is a fan of book pages, a few of them turned to gold. I brought it along.",
  },
  globe: { name: "Globe", title: "Clients around the world", text: "My clients are spread over many time zones. I’m five hours ahead of London in winter and ten hours ahead of New York, and I usually reply the same day." },
  clock: { name: "Clock", title: "The time in Karachi", text: "" },
  sign: { name: "The sign", title: "My name in Urdu", text: "It says Zuhayr Tariq. Press it again to switch it on or off." },
  lamp: { name: "Lamp", title: "The lamps", text: "Press the lamp again to switch all of them on or off." },
} as const satisfies Record<string, ThingWords>;

export type ThingId = keyof typeof THINGS;

/** What a visitor can do for Muezza, and what the page says meanwhile. */
export const CARE = {
  stroke: { name: "Stroke her", title: THINGS.cat.title, text: THINGS.cat.text },
  feed: { name: "Feed her", title: "Dinner for Muezza", text: "She hears the tin from anywhere in the room and comes running. The bowl has her name on it, in case anybody wonders." },
  play: { name: "Throw the ball", title: "A game with Muezza", text: "Choose a spot on the floor to throw the ball there. She chases it and pats it back to you." },
} as const satisfies Record<string, { name: string; title: string; text: string }>;

export type Care = keyof typeof CARE;

/** After how many bowls she has had enough for now, and what the page says then. */
export const HELPINGS = 3;
export const FULL = "Three bowls are enough, even for her. She would still like to be stroked, or to play.";
