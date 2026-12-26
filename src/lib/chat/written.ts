import { faqFor } from "@/constants/faq";
import { PERSONAL } from "@/constants/personal";
import { CASES } from "@/constants/projects";
import { TOOLS } from "@/constants/tools";
import type { Audience } from "@/lib/audience";

const SMALL = new Set(
  "a an and are as at be but by can could did do does for from get got had has have how i if in is it its just me my of on or our out so tell that the their them then there they this to up us was we were what when where which who why will with would you your zuhayr about much many any some project projects".split(" ")
);

/** Words people use for things the written answers name differently. */
const SAME: Record<string, string> = {
  hire: "hire", hiring: "hire", contact: "hire", email: "hire", reach: "hire", call: "hire", book: "hire",
  price: "hire", pricing: "hire", cost: "hire", costs: "hire", rate: "hire", rates: "hire", charge: "hire", budget: "hire", quote: "hire",
  process: "run", timeline: "run", start: "run", steps: "run", long: "run", take: "run", work: "run", works: "run",
  bug: "breaks", bugs: "breaks", support: "breaks", maintenance: "breaks", warranty: "breaks", broken: "breaks",
  review: "record", reviews: "record", rating: "record", experience: "record", trust: "record", clients: "record", upwork: "record",
  timezone: "hours", zone: "hours", time: "hours", based: "hours", live: "hours", located: "hours", location: "hours", country: "hours",
  services: "build", offer: "build", stack: "build", technologies: "build", programming: "build", languages: "build", website: "build", site: "build", tech: "build", skills: "build", mobile: "build", app: "build", apps: "build",
  mvp: "prototype", unfinished: "prototype", vibe: "prototype", existing: "prototype", repo: "prototype", repository: "prototype",
};

const wordsOf = (text: string) =>
  new Set((text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((word) => !SMALL.has(word)).map((word) => SAME[word] ?? word));

/** What people ask for by what it does, and the tool on the site that does it. */
const FOR: Record<string, string> = {
  payment: "Stripe", payments: "Stripe", checkout: "Stripe", subscriptions: "Stripe",
  login: "Clerk", authentication: "Clerk", accounts: "Clerk", voice: "Vapi", maps: "Mapbox",
};

/** A tool as people type it: "React Native with Expo" is "React Native". */
const shortName = (tool: string) => tool.split(" with ")[0];

/** A product in the middle of a sentence. One that is named after what it is gets an article. */
const inText = (title: string) => (/^[A-Z][a-z]+ [a-z]/.test(title) ? `the ${title.charAt(0).toLowerCase()}${title.slice(1)}` : title);

/** A question about a tool, answered from the list of tools and from the products made with it. */
const toolAnswer = (question: string) => {
  // "Can you react to this?" is not about React.
  const text = ` ${question.toLowerCase().replace(/\breact to\b/g, "").replace(/[^a-z0-9.]+/g, " ").replace(/\.(?= |$)/g, "")} `;
  const all = [...new Set([...CASES.flatMap(({ tools }) => tools), ...TOOLS.flatMap(({ list }) => list)].map(shortName))];
  const named = all.filter((tool) => text.includes(` ${tool.toLowerCase()} `)).sort((a, b) => b.length - a.length)[0];
  const tool = named ?? FOR[Object.keys(FOR).find((word) => text.includes(` ${word} `)) ?? ""];
  if (!tool) return undefined;
  const made = CASES.filter(({ tools }) => tools.some((item) => shortName(item) === tool || item.startsWith(`${tool} `)))
    .slice(0, 2)
    .map(({ title }) => inText(title));
  return `Yes, I work with ${tool}.${made.length ? ` I used it for ${made.join(" and ")}, for example.` : ""}`;
};

/** What a product that uses AI costs to run, which is not a question about Zuhayr's own rate. */
const AI = String.raw`\b(ai|claude|llm|tokens?|openai|gpt|models?)\b`;
const LESS = String.raw`\b(bills?|cheap(er)?|optimi[sz]\w*|reduce|lower|cut|save|usage|caching|spend(ing)?|costs? (down|low|to run)|running costs?)\b`;
const AI_COSTS = new RegExp(`${AI}.*${LESS}|${LESS}.*${AI}`, "i");

/** Asking for a time to talk. */
const CALL =
  /\b(book|schedule|arrange|set up|have|get|do)\b.*\b(call|meeting)\b|\bconsult(ation|ations|ing|ancy)?\b|\bpaid call\b|\bbook (an?|some|your) (hour|time|slot)\b/i;

/** Writing code with an AI, as opposed to building one into a product. */
const CODES_WITH_AI =
  /\bclaude code\b|\bcursor\b|\b(ai|vibe|copilot|chatgpt)\b.*\b(code|coding|write|programming)\b|\b(code|coding|write|programming)\b.*\b(with|using) (ai|claude|chatgpt|copilot)\b/i;

/** Asking what sets Zuhayr apart. */
const BEST = /\b(do|does|are you|is he|is zuhayr) .*\b(best|good at|great at)\b|\bspeciali[sz]\w*\b|\bexpert(ise)?\b/i;
const WHY = /\bwhy\b.*\b(hire|choose|pick|work with|trust)\b|\bwhy (you|zuhayr)\b|\b(strengths?|stand out|set you apart|different from|reliable|trustworthy|work ethic|hard[- ]?working)\b/i;
/** Where Zuhayr is, and when they work. */
const WHERE = /\bwhere\b.*\b(you|he|zuhayr|they)\b.*\b(live|based|located|from|work)\b|\bwhere are you\b|\b(live|living|based|located) in\b|\btime ?zone\b|\b(your|working) hours\b/i;
/** Promises about the work itself. */
const ON_TIME = /\b(deadlines?|on time|late|punctual)\b/i;
const MISTAKES = /\bmistakes?\b/i;
const IDEAS = /\b(suggest\w*|ideas?|advice|advise|recommend\w*|improvements?|proactive|better way)\b/i;
const HOW_TO_HIRE = /\bhow\b.*\bhire\b|\b(want|like) to hire\b/i;
const RESEARCH = /\bresearch\w*\b/i;
/** The document, and not "resume" as in going on with something. */
const CV = /\bcv\b|\brésumé|\b(a|the|your|zuhayr['’]?s?) resume\b/i;

const IN_3D = /\b(3d|webgl|three\.?js)\b/i;

const PRICE = /\b(price|pricing|costs?|charge|budget|quote|(your|hourly|day) rates?|how much)\b/i;

/** Questions about how the work goes, which share their words with questions about clients and time. */
const HOW_IT_RUNS = /\bhow (do|does|would|will|long)\b.*\b(work|run|go|take|start|begin|process)\b/i;

/** The answer already on the site that fits a question best. It is what the chat says when no model can be reached. */
export const writtenAnswer = (question: string, audience: Audience) => {
  const asIs = [...faqFor(audience), ...PERSONAL].find((item) => item.question.toLowerCase() === question.trim().toLowerCase());
  if (asIs) return asIs.answer;
  const project = CASES.find(({ title }) => question.toLowerCase().includes(title.toLowerCase()));
  if (project) return `${project.about} ${project.built}`;
  const personal = PERSONAL.find(({ asked }) => asked.test(question));
  if (personal) return personal.answer;
  const about = (part: string) => faqFor(audience).find((item) => item.question.includes(part))!.answer;
  if (CV.test(question)) return about("your CV");
  if (WHERE.test(question)) return about("Where are you");
  if (AI_COSTS.test(question)) return about("AI costs");
  if (RESEARCH.test(question)) return about("research a project");
  if (HOW_TO_HIRE.test(question)) return about("How do I hire");
  if (ON_TIME.test(question)) return about("deliver on time");
  if (MISTAKES.test(question)) return about("breaks after launch");
  if (IDEAS.test(question)) return about("suggest improvements");
  if (WHY.test(question)) return about("Why should I");
  if (BEST.test(question)) return about("do best");
  if (CALL.test(question)) return about("book a call");
  if (PRICE.test(question)) return about("you charge");
  if (CODES_WITH_AI.test(question)) return about("work with AI");
  const tool = toolAnswer(question);
  if (tool) return tool;
  if (IN_3D.test(question)) return about("in 3D for my product");
  if (HOW_IT_RUNS.test(question)) return about("project work");
  const asked = wordsOf(question);
  const ranked = faqFor(audience)
    .map((item) => {
      const title = wordsOf(item.question);
      const body = wordsOf(item.answer);
      let score = 0;
      for (const word of asked) score += title.has(word) ? 3 : body.has(word) ? 1 : 0;
      return { answer: item.answer, score };
    })
    .sort((a, b) => b.score - a.score);
  if (ranked[0].score >= 2) return ranked[0].answer;
  return audience === "upwork"
    ? "I don’t have an answer to that here. Message me on Upwork and I’ll reply, usually the same day."
    : "I don’t have an answer to that here. Send it to me through the form at the bottom of the home page, and I’ll reply, usually the same day.";
};
