import { useCallback, useEffect, useState } from "react";

/** After how many milliseconds without a hand on anything the controls go away. */
const REST = 3500;

/** The full screen as Safari on a phone knows it, which is not at all, and as everybody else does. */
const root = () => document.documentElement as HTMLElement & { requestFullscreen?: HTMLElement["requestFullscreen"] };

/**
 * The tour as a film: the whole screen for the picture, the words at its foot, and nothing else until somebody moves.
 * Where a page may not have the whole screen, as on an iPhone, the film fills the window.
 */
export const useCinema = () => {
  const [wide, setWide] = useState(false);
  const [idle, setIdle] = useState(false);

  const turn = useCallback((on: boolean) => {
    setWide(on);
    setIdle(false);
    if (on) void root().requestFullscreen?.({ navigationUI: "hide" }).catch(() => {});
    else if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  }, []);

  useEffect(() => {
    const changed = () => {
      if (!document.fullscreenElement) setWide(false);
    };
    document.addEventListener("fullscreenchange", changed);
    return () => {
      document.removeEventListener("fullscreenchange", changed);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    };
  }, []);

  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat || document.querySelector("dialog[open]")) return;
      if (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable]")) return;
      if (event.code === "KeyF") turn(!wide);
      // A browser that shows the page on the whole screen leaves that by itself.
      else if (event.code === "Escape" && wide && !document.fullscreenElement) turn(false);
    };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  }, [wide, turn]);

  useEffect(() => {
    if (!wide) return;
    let rest = 0;
    let was = "";
    const wake = (event?: Event) => {
      // Chrome also says that the mouse moves when only the page under it does.
      if (event instanceof PointerEvent && event.type === "pointermove") {
        const at = `${event.screenX} ${event.screenY}`;
        if (at === was) return;
        was = at;
      }
      setIdle(false);
      clearTimeout(rest);
      rest = window.setTimeout(() => setIdle(true), REST);
    };
    wake();
    const names = ["pointermove", "pointerdown", "keydown", "focusin"] as const;
    for (const name of names) addEventListener(name, wake, { passive: true });
    return () => {
      clearTimeout(rest);
      for (const name of names) removeEventListener(name, wake);
    };
  }, [wide]);

  // Nobody touches the screen during a film, and a phone would turn it off.
  useEffect(() => {
    if (!wide || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    let over = false;
    const hold = () => {
      if (document.hidden) return;
      navigator.wakeLock.request("screen").then(
        (held) => {
          if (over) void held.release();
          else lock = held;
        },
        () => {},
      );
    };
    hold();
    document.addEventListener("visibilitychange", hold);
    return () => {
      over = true;
      document.removeEventListener("visibilitychange", hold);
      void lock?.release();
    };
  }, [wide]);

  return { wide, idle: wide && idle, turn };
};
