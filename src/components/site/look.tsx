"use client";

import { FIRST_LOOK, LOOK_KEY, type Look } from "@/constants/looks";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { useEffect, useRef, useSyncExternalStore } from "react";
import styles from "./look.module.css";

const watch = (listener: () => void) => {
  const observer = new MutationObserver(listener);
  observer.observe(document.documentElement, { attributeFilter: ["data-astryx-theme", "data-wants"] });
  return () => observer.disconnect();
};

const lookNow = () => document.documentElement.dataset.astryxTheme as Look;

/** The look the page is in. For words and colours the CSS does the work; this is for the parts that are drawn by scripts. */
export const useLook = () => useSyncExternalStore(watch, lookNow, () => FIRST_LOOK);

/** Whether the page is in the casual look. It is not on the server, so nothing that only that look needs starts too soon. */
export const useIsCasual = () => useSyncExternalStore(watch, () => lookNow() === "casual", () => false);

/** The look that was asked for last. The page follows a moment later, and by then something else may have been pressed. */
const lookWanted = () => (document.documentElement.dataset.wants as Look | undefined) ?? lookNow();

/** The professional look is set in a typeface that this page may not have asked for yet. */
const loadType = () => {
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-plain").split(",")[0];
  return document.fonts.load(`600 40px ${family}`).catch(() => []);
};

/** The part of the page that has to stay where it is while the words around it change: what was pressed, or what is at the top of the window. */
const anchorOf = (pressed: Element) =>
  pressed.closest("header") ? [...document.querySelectorAll("main > *")].find((part) => part.getBoundingClientRect().bottom > 80) : pressed;

/** The part of the page that says the same thing in the look that is on now. */
const twinOf = (gone: Element) => {
  const name = gone.closest<HTMLElement>("[data-part]")?.dataset.part;
  return [...document.querySelectorAll(`[data-part="${name}"]`)].find((part) => part.checkVisibility());
};

const setLook = (look: Look, pressed: Element) => {
  const anchor = anchorOf(pressed);
  const before = anchor?.getBoundingClientRect().top ?? 0;
  const root = document.documentElement;
  root.dataset.astryxTheme = look;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", getComputedStyle(root).getPropertyValue("--color-ground").trim());
  if (!anchor) return;
  if (anchor.checkVisibility()) return scrollBy({ top: anchor.getBoundingClientRect().top - before, behavior: "instant" });
  // That part has gone with its look. Its twin starts where it started, or at the top of the window.
  const twin = twinOf(anchor);
  if (!twin) return;
  scrollBy({ top: twin.getBoundingClientRect().top - (anchor === pressed ? 0 : Math.max(0, before)), behavior: "instant" });
  // The switch that was pressed went too, so whoever used the keyboard goes on from the one that took its place.
  if (anchor === pressed) twin.querySelector<HTMLElement>(`[data-look="${look}"]`)?.focus({ preventScroll: true });
};

/** Changes the look of the whole site, and remembers it on this device. */
export const switchLook = async (look: Look, pressed: Element) => {
  if (look === lookWanted()) return;
  document.documentElement.dataset.wants = look;
  try {
    localStorage.setItem(LOOK_KEY, look);
  } catch {
    // Without storage the look lasts until the next page is loaded.
  }
  // A link that asked for the other look should not bring it back on a reload.
  const address = new URL(location.href);
  if (address.searchParams.has(LOOK_KEY)) {
    address.searchParams.delete(LOOK_KEY);
    history.replaceState(history.state, "", address);
  }
  await Promise.race([loadType(), new Promise((done) => setTimeout(done, 500))]);
  let changed = false;
  const change = () => {
    changed = true;
    if (look === lookWanted() && look !== lookNow()) setLook(look, pressed);
  };
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return change();
  const wipe = document.startViewTransition(change);
  // Another press takes over from this one.
  wipe.ready.catch(() => {});
  // A device that is too busy to draw the wipe gets the new look without it.
  setTimeout(() => changed || wipe.skipTransition(), 400);
};

const SHIRT = "M8.4 3.6 3 6.6l1.9 4L7 9.7v10.7h10V9.7l2.1.9 1.9-4-5.4-3";

/** What Zuhayr has on: the T-shirt from the photos, or a shirt with a tie. */
const Shirt = ({ look }: { look: Look }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" className={styles.shirt}>
    {look === "casual" ? (
      <path d={`${SHIRT}c-.4 1.9-1.8 2.9-3.6 2.9s-3.2-1-3.6-2.9Z`} />
    ) : (
      <>
        <path d={SHIRT} />
        <path d="m8.4 3.6 3.6 3.6 3.6-3.6m-7.2 0-.5 4 2.4 1.3L12 7.2l1.7 1.7 2.4-1.3-.5-4" />
        <path d="m12 7.2-1.1 1.5.6 1-.9 5.3 1.4 1.7 1.4-1.7-.9-5.3.6-1Z" fill="currentColor" strokeWidth="1" />
      </>
    )}
  </svg>
);

const LOOKS: { look: Look; name: string }[] = [
  { look: "casual", name: "Casual" },
  { look: "professional", name: "Professional" },
];

/** Chooses between the two looks. Which one is on shows through CSS, so it is right before any script has run. */
const LookSwitch = ({ className = "" }: { className?: string }) => {
  const wanted = useSyncExternalStore(watch, lookWanted, () => FIRST_LOOK);
  const group = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // The bar of a phone's browser starts in the first look's colour, because that is what the server sent.
    const ground = getComputedStyle(document.documentElement).getPropertyValue("--color-ground").trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", ground);
  }, []);

  return (
    <RadioGroup
      ref={group}
      aria-label="Dress code of this site"
      value={wanted}
      onPointerEnter={() => void loadType()}
      onValueChange={(value) => group.current && void switchLook(value as Look, group.current)}
      className={`${styles.looks} ${className}`}
    >
      {LOOKS.map(({ look, name }) => (
        <Radio.Root key={look} value={look} data-look={look} nativeButton render={<button type="button" />} className={styles.look}>
          <Shirt look={look} />
          {name}
        </Radio.Root>
      ))}
    </RadioGroup>
  );
};

export default LookSwitch;
