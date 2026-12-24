import type { Project } from "@/constants/projects";
import { hostOf } from "@/lib/utils";

/** The smaller projects, as short texts in columns. */
const Also = ({ projects, code }: { projects: Project[]; code: boolean }) => (
  <ul className="gap-x-16 md:columns-2 xl:columns-3">
    {projects.map(({ title, summary, link, github }) => (
      <li key={title} className="mb-10 break-inside-avoid">
        <h3 className="text-h3">{title}</h3>
        <p className="mt-2">{summary}</p>
        <p className="mt-2 flex flex-wrap gap-x-6 font-semibold">
          {link && (
            <a href={link} target="_blank" rel="noopener noreferrer" className="link">
              Open {hostOf(link)}
            </a>
          )}
          {/* The Upwork copy leaves out GitHub, whose profile gives other contact details. */}
          {github && code && (
            <a href={github} target="_blank" rel="noopener noreferrer" className="link">
              Read the code
            </a>
          )}
        </p>
      </li>
    ))}
  </ul>
);

export default Also;
