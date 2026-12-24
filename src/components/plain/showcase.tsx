"use client";

import { SiteLink } from "@/components/site/audience";
import LookSwitch from "@/components/site/look";
import type { PagedProject } from "@/constants/projects";
import Image from "next/image";
import type { PointerEvent, ReactNode } from "react";
import styles from "./showcase.module.css";

/** A product with a picture of its whole front page. */
type ShownProject = Pick<PagedProject, "slug" | "title" | "kind"> & { page: NonNullable<PagedProject["page"]> };

/** The part of a strip, from its top, in which the page inside stays at its own top. */
const REST = 0.3;

/** The page inside follows the mouse down the strip. */
const follow = ({ currentTarget, clientY, pointerType }: PointerEvent<HTMLElement>) => {
  if (pointerType === "touch") return;
  const { top, height } = currentTarget.getBoundingClientRect();
  const at = Math.min(1, Math.max(0, ((clientY - top) / height - REST) / (0.94 - REST)));
  currentTarget.style.setProperty("--at", at.toFixed(3));
};

const letGo = ({ currentTarget }: PointerEvent<HTMLElement>) => currentTarget.style.setProperty("--at", "0");

/**
 * The opening of the professional home page: who Zuhayr is, and the real front pages of five products side by side.
 * The one that is pointed at opens up until it can be read. The width is CSS, so that part works without scripts too.
 */
const Showcase = ({ projects, children }: { projects: ShownProject[]; children: ReactNode }) => (
  <section data-only="professional" data-part="opening" aria-label="Zuhayr Tariq, and five of his products" className={styles.opening}>
    <div className={`shell ${styles.words}`}>{children}</div>
    <ul className={styles.wall}>
      {projects.map(({ slug, title, kind, page }) => (
        <li key={slug}>
          <SiteLink href={`/work/${slug}`} className={styles.product}>
            <span className={styles.strip} onPointerMove={follow} onPointerLeave={letGo}>
              <Image
                src={page.src}
                alt=""
                width={page.width}
                height={page.height}
                // The professional look is not the one the server sends, so nothing here may be fetched ahead of it.
                loading="lazy"
                sizes="(min-width: 900px) 40vw, 72vw"
                draggable={false}
              />
            </span>
            <span className={styles.name}>{title}</span>
            <span className={styles.kind}>{kind[0].toUpperCase() + kind.slice(1)}</span>
          </SiteLink>
        </li>
      ))}
    </ul>
    {/* A window with room for it has the same switch in the header. */}
    <div className="shell pt-9 lg:hidden">
      <LookSwitch />
    </div>
  </section>
);

export default Showcase;
