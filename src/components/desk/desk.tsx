"use client";

import { SiteLink, useAudience } from "@/components/site/audience";
import UrduName from "@/components/site/urdu-name";
import type { PagedProject } from "@/constants/projects";
import { hrefFor } from "@/lib/audience";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import styles from "./desk.module.css";
import type { DeskScene } from "./scene";

/** A product with a picture of its whole front page to put on a screen. */
export type ScreenProject = Pick<PagedProject, "slug" | "title" | "summary"> & { image: string; picture: string };

/**
 * The opening of the home page: Zuhayr's desk, with a product on each of its five screens. Scrolling
 * walks from one screen to the next, and the photo opens the About page. Without scripts, 3D or motion it is a picture and a list.
 */
const Desk = ({ projects, children }: { projects: ScreenProject[]; children: ReactNode }) => {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const router = useRouter();
  const about = hrefFor(useAudience(), "/about");

  useEffect(() => {
    const root = section.current!;
    const surface = canvas.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const stops = projects.length;
    const parts = [...root.querySelectorAll<HTMLElement>("[data-stop]")];
    const tabs = [...root.querySelectorAll<HTMLButtonElement>("[data-tab]")];
    let scene: DeskScene | undefined;
    let left = false;
    let progress = 0;
    let shown = -1;

    /** Shows the words that belong to where the view is. In between two stops there are none. */
    const mark = (at: number) => {
      const nearest = Math.round(at);
      const current = Math.abs(at - nearest) < 0.36 ? nearest : -1;
      if (current === shown) return;
      shown = current;
      for (const part of parts) part.toggleAttribute("data-shown", Number(part.dataset.stop) === current);
      tabs.forEach((tab, index) => tab.setAttribute("aria-current", String(index + 1 === current)));
    };

    const read = () => {
      const { top, height } = root.getBoundingClientRect();
      progress = Math.min(1, Math.max(0, -top / (height - innerHeight))) * stops;
      mark(progress);
      scene?.goTo(progress);
    };

    const goTo = (stop: number) => {
      const top = root.getBoundingClientRect().top + scrollY;
      scrollTo({ top: top + ((root.offsetHeight - innerHeight) * stop) / stops, behavior: "smooth" });
    };

    /** Tabbing to a link in words that are out of sight goes to the stop where they show. */
    const reveal = ({ target }: FocusEvent) => {
      const stop = Number((target as HTMLElement).closest<HTMLElement>("[data-stop]")?.dataset.stop ?? progress);
      if (Math.abs(progress - stop) > 0.3) goTo(stop);
    };

    const under = ({ target, clientX, clientY }: MouseEvent) => {
      if ((target as Element).closest("a, button, [data-stop] > *")) return undefined;
      const box = surface.getBoundingClientRect();
      return scene?.thingAt(clientX - box.left, clientY - box.top);
    };

    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      scene?.lean(event.clientX / innerWidth - 0.5, event.clientY / innerHeight - 0.5);
      root.style.cursor = under(event) === undefined ? "" : "pointer";
    };

    const press = (event: MouseEvent) => {
      const screen = under(event);
      if (screen === undefined) return;
      if (screen === "photo") return router.push(about);
      if (screen + 1 === Math.round(progress)) {
        const link = root.querySelector<HTMLAnchorElement>(`[data-stop="${screen + 1}"] a`);
        if (link) router.push(link.pathname);
      } else goTo(screen + 1);
    };

    read();
    addEventListener("scroll", read, { passive: true });
    root.addEventListener("focusin", reveal);
    tabs.forEach((tab, index) => tab.addEventListener("click", () => goTo(index + 1)));

    const resize = new ResizeObserver(() => {
      scene?.resize();
      read();
    });
    const watch = new IntersectionObserver(([entry]) => scene?.setActive(entry.isIntersecting));

    // The scene is a large download, so it waits until the words and the still picture are on the page.
    const start = async () => {
      try {
        const { createDeskScene } = await import("./scene");
        if (left) return;
        const made = await createDeskScene(surface, projects.map(({ picture }) => picture));
        if (left) return made.dispose();
        scene = made;
        scene.goTo(progress, true);
        root.dataset.live = "";
        resize.observe(surface);
        watch.observe(root);
        root.addEventListener("pointermove", move);
        root.addEventListener("click", press);
      } catch (error) {
        // No 3D here. The page falls back to the picture and the list.
        console.error(error);
        root.dataset.still = "";
      }
    };
    void start();

    return () => {
      left = true;
      removeEventListener("scroll", read);
      root.removeEventListener("focusin", reveal);
      root.removeEventListener("pointermove", move);
      root.removeEventListener("click", press);
      resize.disconnect();
      watch.disconnect();
      scene?.dispose();
      delete root.dataset.live;
    };
  }, [projects, router, about]);

  return (
    <section ref={section} id="work" aria-label="Zuhayr’s desk, with five products on its screens" className={styles.desk}>
      <div className={styles.stage}>
        <div data-stop="0" data-shown="" className={styles.sign}>
          <UrduName />
        </div>
        <div aria-hidden="true" className={styles.still}>
          <Image src="/desk/desk.webp" alt="" width={2200} height={1720} priority sizes="(min-width: 900px) 96vw, 200vw" />
        </div>
        <canvas ref={canvas} aria-hidden="true" className={styles.canvas} />

        <div className={`${styles.words} shell`}>
          <div data-stop="0" data-shown="" className={styles.intro}>
            <div>{children}</div>
          </div>
          <ol className={styles.list}>
            {projects.map(({ slug, title, summary, image }, index) => (
              <li key={slug} data-stop={index + 1} className={styles.item}>
                <div className={styles.card}>
                  <Image
                    src={image}
                    alt=""
                    width={1600}
                    height={1000}
                    sizes="(min-width: 900px) 45vw, 100vw"
                    className={styles.picture}
                  />
                  <div className={styles.text}>
                    <h2 className="text-h3 lg:text-[2.75rem] lg:leading-none">{title}</h2>
                    <p className="mt-4">{summary}</p>
                    <p className="mt-4">
                      <SiteLink href={`/work/${slug}`} className="link font-semibold">
                        Read about {title}
                      </SiteLink>
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <nav aria-label="Products on the desk" className={`${styles.tabs} shell`}>
          {projects.map(({ slug, title }) => (
            <button key={slug} type="button" data-tab="">
              {title}
            </button>
          ))}
        </nav>
      </div>
    </section>
  );
};

export default Desk;
