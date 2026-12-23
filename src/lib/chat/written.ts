import { faqFor } from "@/constants/faq";
import { CASES } from "@/constants/projects";
import type { Audience } from "@/lib/audience";

const SMALL = new Set(
  "a an and are as at be but by can could did do does for from get got had has have how i if in is it its just me my of on or our out so tell that the their them then there they this to up us was we were what when where which who why will with would you your zuhayr about much many any some".split(" ")
);

/** Words people use for things the written answers name differently. */
const SAME: Record<string, string> = {
  hire: "hire", hiring: "hire", contact: "hire", email: "hire", reach: "hire", call: "hire", book: "hire",
  price: "hire", pricing: "hire", cost: "hire", costs: "hire", rate: "hire", rates: "hire", charge: "hire", budget: "hire", quote: "hire",
  process: "project", timeline: "project", start: "project", steps: "project", long: "project",
  bug: "breaks", bugs: "breaks", support: "breaks", maintenance: "breaks", warranty: "breaks", broken: "breaks",
  review: "record", reviews: "record", rating: "record", experience: "record", trust: "record", clients: "record", upwork: "record",
  timezone: "hours", zone: "hours", time: "hours", based: "hours", live: "hours", located: "hours", location: "hours", country: "hours",
  services: "build", offer: "build", stack: "build", technologies: "build", tech: "build", skills: "build", mobile: "build", app: "build", apps: "build",
  mvp: "prototype", unfinished: "prototype", vibe: "prototype", existing: "prototype", repo: "prototype", repository: "prototype",
};

const wordsOf = (text: string) =>
  new Set((text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((word) => !SMALL.has(word)).map((word) => SAME[word] ?? word));

/** The answer already on the site that fits a question best. It is what the chat says when no model can be reached. */
export const writtenAnswer = (question: string, audience: Audience) => {
  const project = CASES.find(({ title }) => question.toLowerCase().includes(title.toLowerCase()));
  if (project) return `${project.about} ${project.built}`;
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
    ? "I don’t have an answer to that here. Ask me on Upwork and I’ll reply, usually the same day."
    : "I don’t have an answer to that here. Send it to me with the form at the bottom of the home page and I’ll reply, usually the same day.";
};
