import { HOURLY } from "@/constants/call";
import { FAQ } from "@/constants/faq";
import { JOBS } from "@/constants/history";
import { PERSONAL } from "@/constants/personal";
import { CASES, OTHERS } from "@/constants/projects";
import { SITE } from "@/constants/site";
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
    "## Tools",
    "",
    ...TOOLS.map((group) => `- ${group.title}: ${list.format(group.list)}`),
    "",
    "## Links",
    "",
    `- [About](${SITE.url}/about)`,
    `- [Play](${SITE.url}/play): a game about stacking every project, a machine that puts a Z on names, and the site’s earlier designs`,
    `- [Résumé (PDF)](${SITE.url}${SITE.resume})`,
    `- [GitHub](${SITE.github})`,
    `- [LinkedIn](${SITE.linkedin})`,
    "",
  ].join("\n");

  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
