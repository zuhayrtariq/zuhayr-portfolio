"use client";

import { useLook } from "@/components/site/look";
import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { useEffect, useLayoutEffect, useRef, useState, type DragEvent } from "react";
import type { ShotScene } from "./shot-scene";
import { VIEWS, type View } from "./views";

/** Puts the visitor's own screenshot on the desk, and lets them keep the picture. Nothing is sent anywhere. */
const ShotMaker = () => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const scene = useRef<ShotScene | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "unavailable">("loading");
  const [view, setView] = useState<View>("monitor");
  const [name, setName] = useState("");
  const [problem, setProblem] = useState("");
  const [over, setOver] = useState(false);
  const look = useLook();
  const wears = useRef(look);

  // Before the page is painted again, so that the desk changes together with everything around it.
  useLayoutEffect(() => {
    wears.current = look;
    scene.current?.setLook(look);
  }, [look]);

  useEffect(() => {
    const surface = canvas.current!;
    let left = false;
    const resize = new ResizeObserver(() => scene.current?.resize());
    // It waits until someone scrolls near it: this is a second 3D scene on the page.
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        watch.disconnect();
        import("./shot-scene")
          .then(({ createShotScene }) => createShotScene(surface))
          .then(async (made) => {
            if (left) return made.dispose();
            scene.current = made;
            made.setLook(wears.current);
            await made.setPicture("/work/runes.jpg");
            resize.observe(surface);
            setState("ready");
          })
          .catch((error) => {
            console.error(error);
            setState("unavailable");
          });
      },
      { rootMargin: "300px" }
    );
    watch.observe(surface);
    return () => {
      left = true;
      watch.disconnect();
      resize.disconnect();
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  const take = async (picture?: File) => {
    if (!picture || !scene.current) return;
    try {
      await scene.current.setPicture(await createImageBitmap(picture));
      setName(picture.name);
      setProblem("");
    } catch {
      setProblem("This file could not be opened as a picture. Use a PNG, JPG or WebP.");
    }
  };

  const drop = (event: DragEvent) => {
    event.preventDefault();
    setOver(false);
    void take(event.dataTransfer.files[0]);
  };

  const save = async () => {
    const ground = getComputedStyle(document.documentElement).getPropertyValue("--color-ground").trim();
    const blob = await scene.current!.save(ground);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "on-the-desk.png";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  };

  return (
    <section aria-labelledby="shot-title" className="bg-white">
      <div className="shell grid gap-x-12 gap-y-10 py-20 lg:grid-cols-12 lg:items-center lg:py-28">
        <div className="lg:col-span-4">
          <h2 id="shot-title" className="text-h2 lg:text-[3.25rem]">
            Show your product on a 3D desk
          </h2>
          <p className="mt-6 max-w-[42ch]">
            Choose a screenshot of your site or app and the screen it appears on, then save the picture for a launch post or a
            presentation. The screenshot stays on your device.
          </p>
          <div className="mt-8 grid gap-6">
            <div>
              <input
                ref={file}
                id="shot-file"
                type="file"
                accept="image/*"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => void take(event.target.files?.[0])}
              />
              <button type="button" disabled={state !== "ready"} onClick={() => file.current?.click()} className="button">
                {name ? "Choose another picture" : "Choose a picture"}
              </button>
              <p aria-live="polite" className={`mt-3 text-small ${problem ? "font-semibold text-alarm" : "text-muted"}`}>
                {problem || (name ? `Showing ${name}` : "You can also drop one onto the desk. A wide screenshot works best.")}
              </p>
            </div>
            <ToggleGroup
              aria-label="Where the picture goes"
              value={[view]}
              onValueChange={([next]) => {
                if (!next) return;
                setView(next as View);
                scene.current?.setView(next as View);
              }}
              className="flex flex-wrap gap-2"
            >
              {VIEWS.map(({ value, label }) => (
                <Toggle
                  key={value}
                  value={value}
                  className="min-h-12 border border-ink/40 px-4 text-small transition-[background-color,color,scale] duration-150 ease-out hover:bg-pale active:scale-97 data-pressed:border-ink data-pressed:bg-ink data-pressed:text-white"
                >
                  {label}
                </Toggle>
              ))}
            </ToggleGroup>
            <p>
              <button type="button" disabled={state !== "ready"} onClick={() => void save()} className="link py-2 font-semibold disabled:opacity-60">
                Save the picture
              </button>
            </p>
          </div>
        </div>
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={drop}
          className={`relative aspect-[8/5] overflow-hidden bg-ground lg:col-span-8 ${over ? "outline-4 outline-offset-4 outline-strong" : ""}`}
        >
          <canvas ref={canvas} role="img" aria-label="A desk in 3D, with the picture on its screens" className="absolute inset-0 h-full w-full" />
          {state !== "ready" && (
            <p className="absolute inset-0 grid place-content-center p-6 text-center">
              {state === "loading" ? "Loading the desk…" : "This tool needs 3D graphics, which your browser does not support."}
            </p>
          )}
        </div>
      </div>
    </section>
  );
};

export default ShotMaker;
