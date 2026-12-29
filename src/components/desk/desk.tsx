"use client";

import { SiteLink, useAudience } from "@/components/site/audience";
import LookSwitch, { useIsCasual } from "@/components/site/look";
import Rocker from "@/components/site/rocker";
import UrduName from "@/components/site/urdu-name";
import type { PagedProject } from "@/constants/projects";
import { hrefFor } from "@/lib/audience";
import { timeThere } from "@/lib/clock";
import { nameFrom } from "@/lib/visitor";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import still from "../../../public/desk/room.webp";
import styles from "./desk.module.css";
import type { DeskScene, Thing } from "./scene";

/** A product with a picture of its whole front page to put on a screen. */
export type ScreenProject = Pick<PagedProject, "slug" | "title" | "summary"> & { image: string; picture: string };

/** A drag this long, in pixels, is a look around and not a press. */
const SLIP = 6;

/**
 * The opening of the casual home page: Zuhayr's room, with a product on each of the five screens on the desk. Pressing
 * a screen or a product's name flies to that screen, and dragging looks around. Scrolling is left alone: it goes on
 * to the rest of the page. Everything in the room answers to being pressed, and a tag beside the mouse says what it
 * is. Without scripts, 3D or motion it is a picture and a list.
 */
const Desk = ({ projects, children }: { projects: ScreenProject[]; children: ReactNode }) => {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tag = useRef<HTMLDivElement>(null);
  const wall = useRef<HTMLDivElement>(null);
  const room = useRef<DeskScene>(undefined);
  const [night, setNight] = useState(false);
  const casual = useIsCasual();
  const router = useRouter();
  const about = hrefFor(useAudience(), "/about");

  useEffect(() => {
    const root = section.current!;
    const surface = canvas.current!;
    const label = tag.current!;
    // The professional look has an opening of its own, so there the room is never fetched.
    if (!casual || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const parts = [...root.querySelectorAll<HTMLElement>("[data-stop]")];
    const tabs = [...root.querySelectorAll<HTMLButtonElement>("[data-tab]")];
    const next = root.querySelector<HTMLButtonElement>("[data-next]")!;
    let scene: DeskScene | undefined;
    let left = false;
    /** Where the view is: 0 is the whole desk, 1 the first screen. */
    let shown = 0;

    /** Goes to the desk or to one of the screens, and shows the words that belong there. The page itself stays where it is. */
    const show = (stop: number, straightAway = false) => {
      shown = stop;
      root.toggleAttribute("data-opening", stop === 0);
      for (const part of parts) part.toggleAttribute("data-shown", Number(part.dataset.stop) === stop);
      tabs.forEach((tab, index) => tab.setAttribute("aria-current", String(index + 1 === stop)));
      next.textContent = `Next: ${projects[stop % projects.length].title}`;
      scene?.goTo(stop, straightAway);
    };

    /** Tabbing to a link in words that are out of sight goes to where they show. */
    const reveal = ({ target }: FocusEvent) => {
      const stop = Number((target as HTMLElement).closest<HTMLElement>("[data-stop]")?.dataset.stop ?? shown);
      if (stop !== shown) show(stop);
    };

    const leaveScreen = ({ key }: KeyboardEvent) => {
      if (key === "Escape" && shown) show(0);
    };

    const under = ({ target, clientX, clientY }: MouseEvent) => {
      if ((target as Element).closest("a, button, [data-stop] > *")) return undefined;
      const box = surface.getBoundingClientRect();
      return scene?.thingAt(clientX - box.left, clientY - box.top);
    };

    /** What the tag beside the mouse says. */
    const nameOf = (thing: Thing) => {
      if (typeof thing === "number") return thing + 1 === shown ? `Read about ${projects[thing].title}` : projects[thing].title;
      return {
        photo: "In Paris. More on the About page",
        chair: "My chair. Select it to turn it",
        cat: "My cat Muezza. Select her to stroke her",
        me: "This is me. Select me and I’ll wave",
        standard: `Turn the lamp ${scene?.isOn("standard") ? "off" : "on"}`,
        suitcase: "Where I have studied, lived and travelled",
        lamp: `${timeThere()} in Karachi. Turn the lamp ${scene?.isOn("lamp") ? "off" : "on"}`,
        medal: "Gold medal, BS in Computer Science",
        notebook: "Contact me",
        mini: "My Mac mini. Select it to restart the screens",
        plant: "Plant",
        mug: "Coffee mug",
      }[thing];
    };

    const visitor = nameFrom(location.search);
    let greets: ReturnType<typeof setTimeout> | undefined;
    let over: Thing | undefined;
    let fading: ReturnType<typeof setTimeout> | undefined;
    const point = (thing: Thing | undefined) => {
      over = thing;
      root.style.cursor = thing === undefined ? (root.hasAttribute("data-opening") ? "grab" : "") : "pointer";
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
      if (thing + 1 === shown) {
        const link = root.querySelector<HTMLAnchorElement>(`[data-stop="${thing + 1}"] a`);
        if (link) router.push(link.pathname);
      } else show(thing + 1);
    };

    /** The buttons under the room: a product's name, the way in on a phone, the next product, and the way back. */
    const steer = ({ target }: MouseEvent) => {
      const button = (target as Element).closest<HTMLButtonElement>("[data-tab], [data-enter], [data-next], [data-back]");
      if (!button) return;
      const tab = tabs.indexOf(button);
      // The name of the product that is showing leads back to the desk.
      if (tab >= 0) show(tab + 1 === shown ? 0 : tab + 1);
      else if ("back" in button.dataset) show(0);
      else show((shown % projects.length) + 1);
    };

    show(0);
    root.addEventListener("focusin", reveal);
    root.addEventListener("click", steer);
    addEventListener("keydown", leaveScreen);

    const resize = new ResizeObserver(() => scene?.resize());
    // Whoever scrolls on and comes back finds the whole desk again. The chat stays away while the room fills the window.
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting && shown) show(0, true);
        root.toggleAttribute("data-in-view", entry.intersectionRatio > 0.3);
        scene?.setActive(entry.isIntersecting);
      },
      { threshold: [0, 0.3] }
    );
    watch.observe(root);

    // The scene is a large download, so it waits until the words and the still picture are on the page.
    const start = async () => {
      try {
        const { createDeskScene } = await import("./scene");
        if (left) return;
        const made = await createDeskScene(surface, projects.map(({ picture }) => picture), { wall: wall.current!, visitor });
        if (left) return made.dispose();
        scene = room.current = made;
        scene.goTo(shown, true);
        root.dataset.live = "";
        // Somebody who came by a link with their name in it is greeted on the monitors.
        if (visitor && !shown) greets = setTimeout(() => scene?.touch("mini"), 900);
        resize.observe(surface);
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
      clearTimeout(greets);
      root.removeEventListener("focusin", reveal);
      root.removeEventListener("click", steer);
      removeEventListener("keydown", leaveScreen);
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
      root.removeAttribute("data-in-view");
    };
  }, [projects, router, about, casual]);

  const flip = (on: boolean) => {
    setNight(!on);
    room.current?.setNight(!on);
  };

  return (
    <section
      ref={section}
      id="work"
      data-only="casual"
      data-part="opening"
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
          <Image src={still} alt="" priority sizes="(min-width: 900px) 76vw, 144vw" />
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
            <button type="button" data-enter="" className={styles.enter}>
              See the five products
            </button>
            <Rocker on={!night} onSwitch={flip} className={styles.switch}>
              Lights
            </Rocker>
            <LookSwitch className={styles.looks} />
            <p aria-hidden="true" className={styles.hint}>
              Drag to look around
            </p>
          </div>
          <div className={styles.away}>
            <button type="button" data-back="">
              Back to the desk
            </button>
            <button type="button" data-next="" className={styles.next}>
              Next product
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Desk;
