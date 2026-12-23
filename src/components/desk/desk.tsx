"use client";

import { SiteLink, useAudience } from "@/components/site/audience";
import LookSwitch, { useLook } from "@/components/site/look";
import Rocker from "@/components/site/rocker";
import UrduName from "@/components/site/urdu-name";
import type { PagedProject } from "@/constants/projects";
import { hrefFor } from "@/lib/audience";
import { timeThere } from "@/lib/islamabad";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import styles from "./desk.module.css";
import type { DeskScene, Thing } from "./scene";

/** A product with a picture of its whole front page to put on a screen. */
export type ScreenProject = Pick<PagedProject, "slug" | "title" | "summary"> & { image: string; picture: string };

/** A drag this long, in pixels, is a look around and not a press. */
const SLIP = 6;

/**
 * The opening of the home page: Zuhayr's room, with a product on each of the five screens on the desk. Scrolling
 * walks from one screen to the next, and dragging looks around. Everything in the room answers to being pressed, and
 * a tag beside the mouse says what it is. Without scripts, 3D or motion it is a picture and a list.
 */
const Desk = ({ projects, children }: { projects: ScreenProject[]; children: ReactNode }) => {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tag = useRef<HTMLDivElement>(null);
  const wall = useRef<HTMLDivElement>(null);
  const room = useRef<DeskScene>(undefined);
  const [night, setNight] = useState(false);
  const look = useLook();
  const wears = useRef(look);
  const router = useRouter();
  const about = hrefFor(useAudience(), "/about");

  // Before the page is painted, so that the other look comes in with its room.
  useLayoutEffect(() => {
    wears.current = look;
    room.current?.setLook(look);
  }, [look]);

  useEffect(() => {
    const root = section.current!;
    const surface = canvas.current!;
    const label = tag.current!;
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
      root.toggleAttribute("data-opening", current === 0);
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

    /** What the tag beside the mouse says. */
    const nameOf = (thing: Thing) => {
      if (typeof thing === "number") return thing + 1 === Math.round(progress) ? `Read about ${projects[thing].title}` : projects[thing].title;
      const casual = wears.current === "casual";
      return {
        photo: casual ? "Me in Paris. The rest is on the About page" : "More about me on the About page",
        chair: casual ? "My chair. Give it a spin" : "My own chair, modelled from a photo",
        standard: casual ? `Pull the cord to turn it ${scene?.isOn("standard") ? "off" : "on"}` : `Turn the lamp ${scene?.isOn("standard") ? "off" : "on"}`,
        suitcase: casual ? "When I travel, one of the laptops comes along" : "I work from the road too, with one of the laptops",
        rug: casual ? "Every shape on the rug is a Z" : "The pattern is my initial, Z",
        lamp: `It’s ${timeThere()} in Islamabad. Switch the lamp ${scene?.isOn("lamp") ? "off" : "on"}`,
        medal: "Gold medal, for my computer science degree",
        notebook: "Write to me",
        mini: "Mac mini",
        plant: casual ? "Give it a shake" : "Plant",
        mug: casual ? "Careful, it’s full" : "Mug",
      }[thing];
    };

    let over: Thing | undefined;
    let fading: ReturnType<typeof setTimeout> | undefined;
    const point = (thing: Thing | undefined) => {
      over = thing;
      root.style.cursor = thing === undefined ? (root.hasAttribute("data-opening") ? "grab" : "") : thing === "mini" || thing === "rug" ? "" : "pointer";
      label.toggleAttribute("data-shown", thing !== undefined);
      if (thing !== undefined) label.textContent = nameOf(thing);
    };

    /** The tag stays inside the window. */
    const place = ({ clientX, clientY }: MouseEvent) => {
      const x = Math.min(clientX + 18, innerWidth - label.offsetWidth - 12);
      const y = Math.min(clientY + 22, innerHeight - label.offsetHeight - 12);
      label.style.translate = `${Math.max(12, x)}px ${y}px`;
    };

    /** Where the pointer went down, and whether it has moved far enough since to be a look around the room. */
    let held: { x: number; y: number; looking: boolean } | undefined;
    const hold = (event: PointerEvent) => {
      held = undefined;
      if (event.button || shown !== 0 || (event.target as Element).closest("a, button, [data-stop] > *")) return;
      held = { x: event.clientX, y: event.clientY, looking: false };
    };
    const look = (event: PointerEvent) => {
      if (!held) return false;
      const across = event.clientX - held.x;
      const up = event.clientY - held.y;
      if (!held.looking && Math.hypot(across, up) < SLIP) return true;
      if (!held.looking) {
        held.looking = true;
        root.dataset.looked = root.dataset.looking = "";
        root.setPointerCapture(event.pointerId);
        point(undefined);
        root.style.cursor = "grabbing";
      }
      const span = Math.min(innerWidth, 1200);
      scene?.turn((-across / span) * 110, event.pointerType === "mouse" ? (up / span) * 60 : 0);
      held.x = event.clientX;
      held.y = event.clientY;
      return true;
    };
    const letGo = () => {
      if (held?.looking) {
        root.style.cursor = "grab";
        delete root.dataset.looking;
        scene?.comeBack();
      }
      // The click that ends a drag comes after this, and is not a press.
      setTimeout(() => (held = undefined));
    };

    const move = (event: PointerEvent) => {
      if (look(event) || event.pointerType !== "mouse") return;
      scene?.lean(event.clientX / innerWidth - 0.5, event.clientY / innerHeight - 0.5);
      const thing = under(event);
      if (thing !== over) point(thing);
      if (thing !== undefined) place(event);
    };

    const leave = () => point(undefined);

    const press = (event: MouseEvent) => {
      if (held?.looking) return;
      const thing = under(event);
      if (thing === undefined) return;
      if (thing === "photo") return router.push(about);
      if (thing === "notebook") return document.getElementById("contact")?.scrollIntoView();
      if (typeof thing === "string") {
        if (thing === "lamp" || thing === "standard") scene!.switchLamp(thing);
        else scene!.touch(thing);
        point(thing);
        place(event);
        // A finger doesn't move away the way a mouse does, so there the tag goes by itself.
        clearTimeout(fading);
        if (matchMedia("(hover: none)").matches) fading = setTimeout(leave, 2_200);
        return;
      }
      if (thing + 1 === Math.round(progress)) {
        const link = root.querySelector<HTMLAnchorElement>(`[data-stop="${thing + 1}"] a`);
        if (link) router.push(link.pathname);
      } else goTo(thing + 1);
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
        const made = await createDeskScene(surface, projects.map(({ picture }) => picture), { wall: wall.current!, look: wears.current });
        if (left) return made.dispose();
        // It may have been switched while this was loading.
        made.setLook(wears.current);
        scene = room.current = made;
        scene.goTo(progress, true);
        root.dataset.live = "";
        resize.observe(surface);
        watch.observe(root);
        root.addEventListener("pointerdown", hold);
        root.addEventListener("pointerup", letGo);
        root.addEventListener("pointercancel", letGo);
        root.addEventListener("pointermove", move);
        root.addEventListener("pointerleave", leave);
        root.addEventListener("click", press);
        addEventListener("scroll", leave, { passive: true });
      } catch (error) {
        // No 3D here. The page falls back to the picture and the list.
        console.error(error);
        root.dataset.still = "";
      }
    };
    void start();

    return () => {
      left = true;
      clearTimeout(fading);
      removeEventListener("scroll", read);
      root.removeEventListener("focusin", reveal);
      root.removeEventListener("pointerdown", hold);
      root.removeEventListener("pointerup", letGo);
      root.removeEventListener("pointercancel", letGo);
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", leave);
      root.removeEventListener("click", press);
      removeEventListener("scroll", leave);
      resize.disconnect();
      watch.disconnect();
      scene?.dispose();
      room.current = undefined;
      delete root.dataset.live;
    };
  }, [projects, router, about]);

  const flip = (on: boolean) => {
    setNight(!on);
    room.current?.setNight(!on);
  };

  return (
    <section
      ref={section}
      id="work"
      aria-label="Zuhayr’s room, with five products on the screens on the desk"
      data-opening=""
      data-night={night ? "" : undefined}
      className={styles.desk}
    >
      <div className={styles.stage}>
        <div ref={wall} className={styles.wall}>
          <div data-stop="0" data-shown="" className={styles.sign}>
            <UrduName />
          </div>
        </div>
        <div aria-hidden="true" className={styles.still}>
          <Image src="/desk/room.webp" alt="" width={2203} height={1836} priority sizes="(min-width: 900px) 76vw, 144vw" data-only="casual" />
          {/* A browser leaves this one alone until the professional look puts it on the page. */}
          <Image src="/desk/room-professional.webp" alt="" width={2203} height={1836} loading="lazy" sizes="(min-width: 900px) 76vw, 144vw" data-only="professional" />
        </div>
        <canvas ref={canvas} aria-hidden="true" className={styles.canvas} />
        <div ref={tag} aria-hidden="true" className={styles.tag} />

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

        <div className={`${styles.bar} shell`}>
          <nav aria-label="Products on the desk" className={styles.tabs}>
            {projects.map(({ slug, title }) => (
              <button key={slug} type="button" data-tab="">
                {title}
              </button>
            ))}
          </nav>
          <div data-stop="0" data-shown="" className={styles.controls}>
            <Rocker on={!night} onSwitch={flip} className={styles.switch}>
              Lights
            </Rocker>
            <LookSwitch className={styles.looks} />
            <p aria-hidden="true" className={styles.hint}>
              Drag to look around
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Desk;
