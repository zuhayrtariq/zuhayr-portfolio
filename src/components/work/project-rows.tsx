import { SiteLink } from "@/components/site/audience";
import type { Project } from "@/constants/projects";
import type { Audience } from "@/lib/audience";
import { hostOf } from "@/lib/utils";

/** Projects as lines of text: a name, what it is, and where to see it. */
const ProjectRows = ({ projects, audience }: { projects: Project[]; audience: Audience }) => (
  <ul>
    {projects.map((project) => (
      <li key={project.title} className="grid gap-x-12 gap-y-2 border-t border-ink/25 py-7 lg:grid-cols-12">
        <h3 className="text-h3 lg:col-span-5">{project.title}</h3>
        <div className="lg:col-span-7">
          <p className="max-w-[62ch]">{project.summary}</p>
          <p className="mt-2 flex flex-wrap gap-x-6 gap-y-1 font-semibold">
            {project.slug && (
              <SiteLink href={`/work/${project.slug}`} className="link">
                Read about it
              </SiteLink>
            )}
            {project.link && (
              <a href={project.link} target="_blank" rel="noopener noreferrer" className="link">
                Open {hostOf(project.link)}
              </a>
            )}
            {/* The Upwork copy leaves out GitHub, whose profile gives other contact details. */}
            {project.github && audience === "direct" && !project.slug && (
              <a href={project.github} target="_blank" rel="noopener noreferrer" className="link">
                Read the code
              </a>
            )}
          </p>
        </div>
      </li>
    ))}
  </ul>
);

export default ProjectRows;
