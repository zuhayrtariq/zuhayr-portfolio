import TAKES from "@/constants/voice.json";
import { nameOf } from "./lines";

/** How long the recording of each line is, in seconds, by the name of the line. `npm run voice` writes the list. */
const LONG: Record<string, number> = TAKES;

/** How loud Zuhayr speaks, and how much of the music is left under him. */
const LOUD = 1.3;
const UNDER = 0.4;
/** How long he waits before he speaks, in seconds, so that a line does not start on top of a door or a footstep. */
const BREATH = 0.35;
/** A recording that arrives later than this, in seconds, is not played any more: the visitor has read the line by then. */
const TOO_LATE = 2.5;

/** For how long a line is heard, in seconds, with the pauses around it. Nothing for a line that has not been recorded. */
export const lengthOf = (line: string) => {
  const long = LONG[nameOf(line)];
  return long ? BREATH + long + 0.5 : 0;
};

/** Zuhayr's voice: it reads the line that the page shows, and the music steps back for it. */
export class Voice {
  private readonly kept = new Map<string, Promise<AudioBuffer | null>>();
  private said: { source: AudioBufferSourceNode; loud: GainNode } | null = null;
  /** Counts the lines, so that a recording that arrives late knows whether it is still wanted. */
  private turn = 0;

  constructor(
    private readonly base: string,
    private readonly context: AudioContext,
    private readonly into: AudioNode,
    /** What the music goes through. */
    private readonly music: GainNode,
    private readonly signal: AbortSignal,
  ) {}

  /** Gets the recording of a line, so that it is there when it is wanted. */
  fetch(line: string) {
    const name = nameOf(line);
    if (!LONG[name]) return null;
    let take = this.kept.get(name);
    if (!take) {
      take = fetch(`${this.base}/voice/${name}.mp3`, { signal: this.signal })
        .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error("no recording"))))
        .then((data) => this.context.decodeAudioData(data))
        .catch(() => null);
      this.kept.set(name, take);
    }
    return take;
  }

  /** Says a line, and stops the one before it. A line without a recording is only read. */
  say(line: string) {
    this.hush();
    const mine = this.turn;
    const asked = this.context.currentTime;
    void this.fetch(line)?.then((buffer) => {
      const { context, music } = this;
      if (!buffer || mine !== this.turn || context.state === "closed") return;
      const now = context.currentTime;
      if (now - asked > TOO_LATE) return;
      const start = Math.max(now, asked + BREATH);
      const source = new AudioBufferSourceNode(context, { buffer });
      const loud = new GainNode(context, { gain: LOUD });
      source.connect(loud).connect(this.into);
      source.start(start);
      music.gain.cancelScheduledValues(now);
      music.gain.setTargetAtTime(UNDER, start, 0.12);
      const said = (this.said = { source, loud });
      source.onended = () => {
        if (this.said !== said) return;
        this.said = null;
        music.gain.setTargetAtTime(1, context.currentTime, 0.4);
      };
    });
  }

  /** Stops him in the middle of a line, quickly but without a click. */
  hush() {
    this.turn++;
    const { context, said, music } = this;
    if (!said || context.state === "closed") return;
    this.said = null;
    const now = context.currentTime;
    said.loud.gain.setTargetAtTime(0, now, 0.04);
    said.source.stop(now + 0.25);
    music.gain.cancelScheduledValues(now);
    music.gain.setTargetAtTime(1, now, 0.4);
  }
}
