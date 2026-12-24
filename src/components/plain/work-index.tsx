"use client";

import { SiteLink } from "@/components/site/audience";
import type { PagedProject } from "@/constants/projects";
import Image from "next/image";
import { useState } from "react";
import Missed from "./missed";
import styles from "./work-index.module.css";

/** What the list needs. The rest stays on the server, because the Upwork copy may not hold a link to the code. */
type ListedProject = Pick<PagedProject, "slug" | "title" | "kind" | "role" | "image" | "summary" | "forYou" | "tools">;

const list = new Intl.ListFormat("en-GB", { type: "conjunction" });

/** The names of the projects, and beside them the one that was last pointed at. A phone shows every picture under its name. */
const WorkIndex = ({ projects }: { projects: ListedProject[] }) => {
  const [shown, setShown] = useState(0);
  return (
    <ul className={styles.index}>
      {projects.map(({ slug, title, kind, role, image, summary, forYou, tools }, index) => (
        <li key={slug} data-shown={index === shown || undefined}>
          <SiteLink href={`/work/${slug}`} onPointerEnter={() => setShown(index)} onFocus={() => setShown(index)} className={styles.name}>
            <span className={styles.title}>{title}</span>
            <span className={styles.kind}>{kind[0].toUpperCase() + kind.slice(1)}</span>
          </SiteLink>
          <div className={styles.picture}>
            {image ? (
              <Image src={image} alt="" width={1600} height={1000} sizes="(min-width: 1000px) 56vw, 100vw" loading={index ? "lazy" : "eager"} />
            ) : (
              <div className={styles.drawn}>
                <Missed />
              </div>
            )}
            <p className="mt-5 max-w-[64ch]">{summary}</p>
            <p className="mt-3 max-w-[64ch]">
              <strong className="font-semibold">What this means for your project.</strong> {forYou}
            </p>
            <p className="mt-3 text-small text-muted">
              {role && `${role}. `}Made with {list.format(tools)}.
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
};

export default WorkIndex;
