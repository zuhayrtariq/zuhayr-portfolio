import { HOURLY } from "@/constants/call";
import { FAQ } from "@/constants/faq";
import { EDUCATION, JOBS, MEDAL } from "@/constants/history";
import { PERSONAL } from "@/constants/personal";
import { CASES, OTHERS } from "@/constants/projects";
import { SITE } from "@/constants/site";
import { ABILITIES, STRENGTHS } from "@/constants/strengths";
import { TOOLS } from "@/constants/tools";

export const dynamic = "force-static";

const list = new Intl.ListFormat("en-GB", { type: "conjunction" });

/** The site as plain text, for programs that read it for someone (llmstxt.org). */
export function GET() {
  const body = [
    `# ${SITE.name}`,
    "",
    `> ${SITE.description}`,
    "",
    `To hire Zuhayr, use the contact form at ${SITE.url}/#contact, write to ${SITE.email}, or go through Upwork: ${SITE.upwork}`,
    "",
    `To book a paid call at $${HOURLY} an hour, pick a time at ${SITE.url}/#call`,
    "",
    "## Why hire Zuhayr",
    "",
    ...STRENGTHS.map(({ name, says, proof }) => `- ${name}. ${says} ${proof}`),
    "",
    "## What Zuhayr does best",
    "",
    ...ABILITIES.map(({ name, says }) => `- ${name}: ${says}`),
    "",
    "## Projects",
    "",
    ...CASES.map(({ title, slug, summary }) => `- [${title}](${SITE.url}/work/${slug}): ${summary}`),
    ...OTHERS.map(({ title, link, github, summary }) => `- [${title}](${link ?? github}): ${summary}`),
    "",
    "## Questions and answers",
    "",
    ...FAQ.flatMap(({ question, answer }) => [`### ${question}`, "", answer, ""]),
    "## About Zuhayr",
    "",
    ...PERSONAL.flatMap(({ question, answer }) => [`### ${question}`, "", answer, ""]),
    "## Work history",
    "",
    ...JOBS.map(({ title, company, years, summary }) => `- ${title}, ${company}, ${years}: ${summary}`),
    "",
    "## Education",
    "",
    ...EDUCATION.map(({ degree, school, note }) => `- ${degree}, ${school}: ${note}`),
    `- [The university’s report on the convocation and the gold medal](${MEDAL.report})`,
    "",
    "## Tools",
    "",
    ...TOOLS.map((group) => `- ${group.title}: ${list.format(group.list)}`),
    "",
    "## Links",
    "",
    `- [What Zuhayr takes on, and what it costs](${SITE.url}/hire)`,
    `- [About](${SITE.url}/about)`,
    `- [Lab](${SITE.url}/lab): a tool that puts a screenshot on a 3D desk, and an experiment with balance that stacks Zuhayr’s projects`,
    `- [The 3D tour](${SITE.url}/room): Zuhayr shows a visitor around the room and presents products, the CV, client reviews and how Zuhayr uses Claude. The page also has the whole tour as text and pictures`,
    `- [Résumé (PDF)](${SITE.url}${SITE.resume})`,
    `- [GitHub](${SITE.github})`,
    `- [LinkedIn](${SITE.linkedin})`,
    "",
  ].join("\n");

  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
