import type { ThingId } from "@/constants/tour";
import type { Director } from "./director";

/** Keys that walk, and where they lead: to the right and forwards. */
const WALK: Record<string, [number, number]> = {
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  KeyW: [0, 1],
  KeyS: [0, -1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
};

/** Whether a key belongs to what has the focus, such as a slider or a field. */
const taken = (target: EventTarget | null, code: string) => {
  if (!(target instanceof HTMLElement)) return false;
  if (target.closest("input, textarea, select, dialog, [contenteditable], [role=tablist], [role=dialog]")) return true;
  return (code === "Space" || code === "Enter") && Boolean(target.closest("button, a, summary"));
};

/** What the visitor does with the mouse, with their fingers and with the keys. */
export class Hands {
  private onPoint: (thing: ThingId | null) => void = () => {};
  private onUse: (thing: ThingId) => void = (thing) => this.director.use(thing);
  private readonly fingers = new Map<number, { x: number; y: number }>();
  private moved = 0;
  private apart = 0;
  private readonly held = new Set<string>();
  private readonly all = new AbortController();

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly director: Director,
  ) {
    const { signal } = this.all;
    canvas.addEventListener("pointerdown", this.down, { signal });
    canvas.addEventListener("pointermove", this.move, { signal });
    for (const name of ["pointerup", "pointercancel"] as const) canvas.addEventListener(name, this.up, { signal });
    canvas.addEventListener("pointerleave", () => this.onPoint(null), { signal });
    canvas.addEventListener("wheel", this.wheel, { signal, passive: false });
    window.addEventListener("keydown", this.press, { signal });
    window.addEventListener("keyup", this.lift, { signal });
    window.addEventListener("blur", () => this.letGo(), { signal });
  }

  /** Tells the page what the mouse points at, and which thing the visitor presses. */
  tell(point: (thing: ThingId | null) => void, use: (thing: ThingId) => void) {
    this.onPoint = point;
    this.onUse = use;
  }

  private place({ clientX, clientY, pointerType }: PointerEvent) {
    const { left, top, width, height } = this.canvas.getBoundingClientRect();
    const under = this.director.at(((clientX - left) / width) * 2 - 1, 1 - ((clientY - top) / height) * 2, pointerType === "mouse" ? 0.02 : 0.12);
    // During the tour only Muezza answers, wherever she is.
    if (this.director.scene.get().mode === "free") return under;
    return under && "thing" in under && under.thing === "cat" && !this.director.world.inPaper ? under : null;
  }

  private readonly down = (event: PointerEvent) => {
    if (event.pointerType === "mouse" && event.button) return;
    this.canvas.setPointerCapture(event.pointerId);
    this.fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (this.fingers.size === 1) this.moved = 0;
    this.apart = this.spread();
  };

  private spread() {
    const [a, b] = [...this.fingers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  private readonly move = (event: PointerEvent) => {
    const { director } = this;
    const finger = this.fingers.get(event.pointerId);
    if (!finger) {
      if (event.pointerType !== "mouse") return;
      const under = this.place(event);
      this.onPoint(under && "thing" in under ? under.thing : null);
      return;
    }
    const [dx, dy] = [event.clientX - finger.x, event.clientY - finger.y];
    Object.assign(finger, { x: event.clientX, y: event.clientY });
    this.moved += Math.hypot(dx, dy);
    const { rig } = director.world;
    if (this.fingers.size > 1) {
      const now = this.spread();
      if (this.apart && now) rig.zoom(this.apart / now);
      this.apart = now;
      // Two fingers turn the view together, so each counts for half.
      rig.turn(-dx * 0.0025, dy * 0.0025);
    } else if (this.moved > 5) rig.turn(-dx * 0.005, dy * 0.005);
  };

  private readonly up = (event: PointerEvent) => {
    if (!this.fingers.delete(event.pointerId)) return;
    this.apart = this.spread();
    if (this.fingers.size || this.moved > 8 || event.type === "pointercancel") return;
    const under = this.place(event);
    if (!under) return;
    if ("thing" in under) this.onUse(under.thing);
    else this.director.walkTo(under.floor);
  };

  private readonly wheel = (event: WheelEvent) => {
    if (this.director.scene.get().mode !== "free") return;
    event.preventDefault();
    this.director.world.rig.zoom(Math.exp(event.deltaY * (event.deltaMode ? 0.05 : 0.0012)));
  };

  private readonly press = (event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented || taken(event.target, event.code)) return;
    const { director } = this;
    const { mode, playing } = director.scene.get();
    if (mode === "free") {
      if (event.code in WALK) {
        event.preventDefault();
        this.held.add(event.code);
        this.walk();
      } else if (event.code === "KeyE" || event.code === "Enter") {
        const { near } = director;
        if (near) this.onUse(near);
      } else if (event.code === "Escape") director.close();
      return;
    }
    if (event.code === "ArrowRight") director.next();
    else if (event.code === "ArrowLeft") director.back();
    else if (event.code === "Space") director.play(!playing);
    else return;
    event.preventDefault();
  };

  private readonly lift = (event: KeyboardEvent) => {
    if (this.held.delete(event.code)) this.walk();
  };

  /** Lets go of every key, as when the window loses the focus. */
  letGo() {
    this.held.clear();
    this.walk();
  }

  private walk() {
    const { keys } = this.director;
    keys.x = keys.y = 0;
    if (this.director.scene.get().mode !== "free") this.held.clear();
    for (const code of this.held) {
      const [x, y] = WALK[code];
      keys.x += x;
      keys.y += y;
    }
  }

  dispose() {
    this.all.abort();
  }
}
