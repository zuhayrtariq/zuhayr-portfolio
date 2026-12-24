import { clamp, ease } from "./numbers";

/** Thrown inside a scene that has been cut short. */
export class Cut extends Error {
  constructor() {
    super("cut");
    this.name = "Cut";
  }
}

/** For something that goes on while the scene does other things: a cut is then only reported where it is waited for. */
export const quiet = <T>(work: Promise<T>): Promise<T> => {
  work.catch(() => {});
  return work;
};

interface Wait {
  /** Is called with every step. Ends the wait when it returns true. */
  step: (dt: number) => boolean;
  done: () => void;
  fail: (why: Cut) => void;
}

/** One run of a scene. Everything in it waits on the clock of the stage, and all of it ends when the scene is cut. */
export class Take {
  over = false;
  private readonly waits = new Set<Wait>();
  private readonly after: (() => void)[] = [];

  step(dt: number) {
    for (const wait of [...this.waits])
      if (wait.step(dt)) {
        this.waits.delete(wait);
        wait.done();
      }
  }

  private hold(step: Wait["step"]): Promise<void> {
    if (this.over) return Promise.reject(new Cut());
    return new Promise((done, fail) => this.waits.add({ step, done, fail }));
  }

  wait(seconds: number) {
    let left = seconds;
    return this.hold((dt) => (left -= dt) <= 0);
  }

  until(test: () => boolean) {
    return this.hold(() => test());
  }

  /** Moves something from 0 to 1. */
  move(seconds: number, set: (t: number) => void, curve: (t: number) => number = ease) {
    let t = 0;
    return this.hold((dt) => {
      t = clamp(t + dt / Math.max(seconds, 1e-3));
      set(curve(t));
      return t >= 1;
    });
  }

  /** Waits for something that does not know about this take, such as a walk. */
  for<T>(work: Promise<T>): Promise<T> {
    let out: { value: T } | null = null;
    let wrong: { why: unknown } | null = null;
    work.then(
      (value) => (out = { value }),
      (why: unknown) => (wrong = { why }),
    );
    return this.hold(() => Boolean(out ?? wrong)).then(() => {
      if (wrong) throw wrong.why;
      return (out as unknown as { value: T }).value;
    });
  }

  /** Does something when the scene ends, however it ends. */
  last(work: () => void) {
    this.after.push(work);
  }

  /** Ends the scene. What waits in it is told so. */
  end() {
    if (this.over) return;
    this.over = true;
    for (const { fail } of this.waits) fail(new Cut());
    this.waits.clear();
    for (const work of this.after.reverse()) work();
  }
}
