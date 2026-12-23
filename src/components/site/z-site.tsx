"use client";

import { zLine } from "@/lib/z-name";
import { useEffect, useSyncExternalStore } from "react";

const KEY = "z-site";
const listeners = new Set<() => void>();

const isOn = () => sessionStorage.getItem(KEY) === "on";

export const switchZ = (on: boolean) => {
  if (on) sessionStorage.setItem(KEY, "on");
  else sessionStorage.removeItem(KEY);
  listeners.forEach((listener) => listener());
};

/** Whether every heading on the site starts with a Z for this visitor. They ask for it on the Play page. */
export const useZ = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    isOn,
    () => false
  );

/** The names on the site: its headings, the pages in the header, the main buttons and the products under the desk. */
const NAMES = "h1, h2, h3, header nav a, .button, [data-tab]";

const firstWordsIn = (element: Element) => {
  const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) if (/\p{L}/u.test(texts.currentNode.nodeValue!)) return texts.currentNode as Text;
  return undefined;
};

/** Puts the Zs on while they are wanted, on every page that is opened, and has the button that takes them off. */
const ZSite = () => {
  const on = useZ();

  useEffect(() => {
    if (!on) return;
    /** What each piece of text said before, and what it says now. */
    const changed = new Map<Text, { before: string; after: string }>();

    const rename = () => {
      for (const element of document.querySelectorAll(NAMES)) {
        const text = firstWordsIn(element);
        if (!text || changed.get(text)?.after === text.nodeValue) continue;
        const before = text.nodeValue!;
        const after = zLine(before);
        changed.set(text, { before, after });
        if (after !== before) text.nodeValue = after;
      }
      for (const text of changed.keys()) if (!text.isConnected) changed.delete(text);
    };

    rename();
    const watch = new MutationObserver(rename);
    watch.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => {
      watch.disconnect();
      // Text that React has written since then is left as it is.
      for (const [text, { before, after }] of changed) if (text.nodeValue === after) text.nodeValue = before;
    };
  }, [on]);

  if (!on) return null;
  return (
    <button
      type="button"
      onClick={() => switchZ(false)}
      className="fixed right-[13.25rem] bottom-4 z-40 min-h-13 border border-ink/40 bg-white px-4 text-small font-semibold text-ink active:scale-97 sm:right-[14.5rem] sm:bottom-6"
    >
      No more Zs
    </button>
  );
};

export default ZSite;
