import { Vector3 } from "three";
import type { StopId } from "@/constants/tour";
import { Store, type Director } from "./director";
import { lineOf, spoken } from "./lines";
import { Music, PIECES, roomSound, type Bank, type Mix, type Notes } from "./music";
import { clamp } from "./numbers";
import { lengthOf, Voice } from "./voice";
import type { Noise, World } from "./world";

/** How loud the layers of a record are, from 0 to 1. At the end of the tour everything plays, and the visitor's walk along the CV has its own instruments. */
const PLAYS: Partial<Mix> = { drone: 0.8, keys: 1, hold: 0.7, bass: 0.9, drums: 0.85, lead: 0.85 };
const FINALE: Partial<Mix> = { drone: 1, keys: 1, hold: 1, bass: 1, drums: 1, lead: 1 };
const SMALL: Partial<Mix> = { bells: 1, drone: 0.4, keys: 0.35, hold: 0.6, lead: 0.4, drums: 0.3 };

/** The record that plays at each stop of the tour. It ends with Muezza's own. */
const RECORDS: Record<StopId, number> = { welcome: 0, work: 5, claude: 2, cv: 3, clients: 1, contact: 4 };
/** After how many seconds the next record comes by itself while somebody walks around. */
const SIDE_OF_A_RECORD = 150;

/** How loud each noise is. The recordings are all equally loud. */
const LOUD: Record<Noise, number> = {
  step: 0.15,
  tap: 0.24,
  door: 0.32,
  switch: 0.3,
  book: 0.34,
  page: 0.24,
  paper: 0.34,
  pop: 0.26,
  laptop: 0.34,
  keys: 0.1,
  print: 0.17,
  hop: 0.3,
  sit: 0.32,
  roll: 0.24,
  needle: 0.4,
  spin: 0.26,
  clasp: 0.36,
  land: 0.2,
  meow: 0.3,
  rattle: 0.3,
  pour: 0.26,
  crunch: 0.2,
  bounce: 0.3,
  shutter: 0.34,
};
/** Noises that have been recorded more than once, so that no two in a row are the same. */
const TAKES: Partial<Record<Noise, number>> = { step: 3, keys: 4, crunch: 3 };

/** How loud Muezza purrs close by. */
const PURR = 0.45;

/** What is outside the window. */
const OUTSIDE = new Vector3(-4.5, 2.2, -0.6);
const VOLUME = 0.48;

/** Fetches the recordings, and finds where the browser has put the click at their start. */
export const openBank = async (base: string, signal?: AbortSignal): Promise<Bank> => {
  const [notes, data] = await Promise.all([
    fetch(`${base}/sounds.json`, { signal }).then((response) => (response.ok ? (response.json() as Promise<Notes>) : Promise.reject(new Error("no sounds")))),
    fetch(`${base}/sounds.mp3`, { signal }).then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error("no sounds")))),
  ]);
  // This kind of context may unpack a file before the visitor has pressed anything.
  const buffer = await new OfflineAudioContext(1, 1, 32000).decodeAudioData(data);
  const start = buffer.getChannelData(0).subarray(0, 0.2 * buffer.sampleRate);
  let top = 0;
  start.forEach((value, i) => {
    if (Math.abs(value) > Math.abs(start[top])) top = i;
  });
  return { buffer, notes, shift: top / buffer.sampleRate - 0.05 };
};

/** The last things that everything goes through: loud moments are held back a little. */
export const master = (context: BaseAudioContext) => {
  const into = new GainNode(context, { gain: 1 });
  const bright = new BiquadFilterNode(context, { type: "highshelf", frequency: 3200, gain: 3 });
  const calm = new DynamicsCompressorNode(context, { threshold: -20, knee: 14, ratio: 3, attack: 0.012, release: 0.24 });
  const out = new GainNode(context, { gain: VOLUME });
  into.connect(bright).connect(calm).connect(out).connect(context.destination);
  return { into, out };
};

interface Heard {
  context: AudioContext;
  bank: Bank;
  music: Music;
  /** The record player as a whole: the music and the crackle under it. */
  record: GainNode;
  noises: GainNode;
  /** Muezza's purring, which runs all the time and is mostly too quiet to hear. */
  purr: { source: AudioBufferSourceNode; loud: GainNode; side: StereoPannerNode };
  voice: Voice;
}

/** Everything that can be heard: the music, the things in the room and what is outside the window. */
export class Sound {
  /** Whether anything can be heard, and the name of the record that plays. */
  readonly state = new Store<{ on: boolean; piece: string }>({ on: false, piece: PIECES[0].name });
  private context: AudioContext | null = null;
  private out: GainNode | null = null;
  private heard: Heard | null = null;
  private bank: Promise<Bank> | null = null;
  private down = false;
  private playing = "";
  /** Which record is on the player, where the tour was when it was put on, and for how long it has played. */
  private record = 0;
  private stop: StopId | "free" | "" = "";
  private played = 0;
  private outside = 4;
  /** The line that the page shows, and the ones that have been said to somebody who walks around. Those are said once. */
  private line = "";
  private readonly told = new Set<string>();
  private readonly all = new AbortController();
  private readonly right = new Vector3();
  private readonly to = new Vector3();

  constructor(
    private readonly base: string,
    private readonly world: World,
    private readonly director: Director,
  ) {
    world.play = (noise, at, strength) => this.play(noise, at, strength);
    world.nextRecord = () => this.put(this.record + 1);
    const steps = (who: "guest" | "host") => (_: unknown, x: number, z: number, hard: number) =>
      who === "guest" && world.inPaper ? this.play("step", undefined, hard * 0.55, 1.55) : this.play("step", this.to.set(x, 0, z), hard * (who === "host" ? 0.8 : 1));
    world.guest.onStep = steps("guest");
    world.host.onStep = steps("host");
    // A moment of the tour lasts until Zuhayr has finished his sentence.
    director.speech = (beat) => (this.heard && this.state.get().on ? lengthOf(spoken(beat)) : 0);
    const { signal } = this.all;
    document.addEventListener("visibilitychange", this.wake, { signal });
    // A phone may have taken the sound away for a call.
    window.addEventListener("pointerdown", this.wake, { signal });
  }

  /** Puts a record on the player. */
  private put(record: number) {
    this.record = record % PIECES.length;
    this.played = 0;
    this.state.set({ piece: PIECES[this.record].name });
  }

  /** Gets the recordings, so that they are there when somebody wants to hear them. */
  fetch() {
    this.bank ??= openBank(this.base, this.all.signal);
    this.bank.catch(() => (this.bank = null));
    return this.bank;
  }

  /**
   * Switches everything on or off. It has to be called by something that the visitor does, or the browser keeps quiet.
   * A context that was made when they pressed something earlier can be given instead.
   */
  turn(on: boolean, made?: AudioContext) {
    const { world, state } = this;
    state.set({ on });
    world.music = on;
    if (on && !this.context) {
      this.context = made ?? new AudioContext();
      const { into, out } = master(this.context);
      this.out = out;
      out.gain.value = 0;
      this.fetch()
        .then((bank) => !this.all.signal.aborted && this.listen(bank, into))
        .catch(() => {
          state.set({ on: false });
          world.music = false;
        });
    }
    const { context, out } = this;
    if (!context || !out) return;
    out.gain.cancelScheduledValues(context.currentTime);
    out.gain.setTargetAtTime(on ? VOLUME : 0, context.currentTime, on ? 0.08 : 0.12);
    if (on) this.wake();
    else {
      this.heard?.voice.hush();
      setTimeout(this.wake, 700);
    }
  }

  private listen(bank: Bank, into: GainNode) {
    const context = this.context as AudioContext;
    const record = new GainNode(context, { gain: 0 });
    const under = new GainNode(context, { gain: 1 });
    record.connect(under).connect(into);
    const music = new Music(context, bank, record);
    const { at, long } = bank.notes.crackle;
    const crackle = new AudioBufferSourceNode(context, { buffer: bank.buffer, loop: true, loopStart: at + bank.shift, loopEnd: at + bank.shift + long });
    crackle.connect(new GainNode(context, { gain: 0.05 })).connect(record);
    crackle.start(0, at + bank.shift);
    const noises = new GainNode(context, { gain: 1 });
    const around = context.createConvolver();
    around.buffer = roomSound(context, 0.8);
    noises.connect(into);
    noises.connect(around).connect(new GainNode(context, { gain: 0.5 })).connect(into);
    const voice = new Voice(this.base, context, into, under, this.all.signal);
    this.heard = { context, bank, music, record, noises, purr: this.purring(context, bank, noises), voice };
    // The line that is on the page when the sound arrives is said too.
    this.line = "";
  }

  private purring(context: AudioContext, bank: Bank, into: GainNode) {
    const start = bank.notes.purr.at + bank.shift;
    const source = new AudioBufferSourceNode(context, { buffer: bank.buffer, loop: true, loopStart: start, loopEnd: start + bank.notes.purr.long });
    const loud = new GainNode(context, { gain: 0 });
    const side = new StereoPannerNode(context);
    source.connect(loud).connect(side).connect(into);
    source.start(0, start);
    return { source, loud, side };
  }

  /** Runs the sound only while it is wanted and the page can be seen. */
  private readonly wake = () => {
    const { context } = this;
    if (!context || context.state === "closed") return;
    const run = this.state.get().on && !document.hidden;
    if (run && context.state !== "running") context.resume().catch(() => {});
    if (!run && context.state === "running") context.suspend().catch(() => {});
  };

  private sounds(name: string, at: Vector3, strength: number, rate = 1) {
    const { heard } = this;
    if (!heard || heard.context.state !== "running" || !this.state.get().on) return;
    const { context, bank, noises } = heard;
    const note = bank.notes[name];
    if (!note) return;
    const { near, pan } = this.from(at);
    const source = new AudioBufferSourceNode(context, { buffer: bank.buffer, playbackRate: rate * (0.96 + Math.random() * 0.08) });
    source.connect(new GainNode(context, { gain: strength * near })).connect(new StereoPannerNode(context, { pan })).connect(noises);
    source.start(0, note.at + bank.shift, note.long);
  }

  /** How much of a noise reaches the camera from a place, and from which side. */
  private from(at: Vector3) {
    const { camera } = this.world.stage;
    const way = this.to.copy(at).sub(camera.position);
    const far = way.length();
    const side = way.dot(this.right.set(1, 0, 0).applyQuaternion(camera.quaternion)) / Math.max(far, 0.8);
    return { near: 1 / (1 + (far / 4.5) ** 1.5), pan: clamp(side, -1, 1) * 0.7 };
  }

  private play(noise: Noise, at?: Vector3, strength = 1, rate = 1) {
    const takes = TAKES[noise];
    this.sounds(takes ? `${noise}${Math.floor(Math.random() * takes)}` : noise, at ?? this.world.guestAt(new Vector3()), LOUD[noise] * strength, rate);
  }

  /** Follows what happens in the room. */
  step(dt: number) {
    const { heard, world, director } = this;
    if (!heard || heard.context.state !== "running") return;
    const { context, music, record } = heard;
    const now = context.currentTime;
    const hour = world.mood.hour.goal;

    // Each stop of the tour has its record. Somebody who walks around hears one after the other, or chooses at the player.
    const { mode, stop } = director.scene.get();
    const id = mode === "free" ? "free" : director.stops[stop].id;
    if (id !== this.stop) {
      this.stop = id;
      if (id !== "free" && RECORDS[id] !== this.record) this.put(RECORDS[id]);
    }
    if (id === "free" && this.played > SIDE_OF_A_RECORD) this.put(this.record + 1);
    music.choice = this.record;

    // The music plays for as long as the needle is on the record.
    const down = world.prop.needle >= 1;
    if (down !== this.down) {
      this.down = down;
      record.gain.cancelScheduledValues(now);
      record.gain.setTargetAtTime(down ? 1 : 0, now, down ? 0.02 : 0.07);
      if (down) {
        this.play("needle", RECORD);
        music.start(now + 0.7);
      } else music.stop();
    }
    if (down) {
      this.played += dt;
      music.plan(now + 1);
    }

    this.speak(heard.voice);

    const mix = world.inPaper ? "small" : id === "contact" ? "finale" : "plays";
    if (mix !== this.playing) {
      this.playing = mix;
      music.mix({ small: SMALL, finale: FINALE, plays: PLAYS }[mix], 2.4, world.inPaper);
    }

    // Somebody small hears a giant.
    const { source, loud, side } = heard.purr;
    const { near, pan } = this.from(world.cat.eyesAt());
    loud.gain.setTargetAtTime(world.cat.purring ? PURR * near : 0, now, world.cat.purring ? 0.5 : 0.25);
    side.pan.setTargetAtTime(pan, now, 0.1);
    source.playbackRate.setTargetAtTime(world.inPaper ? 0.68 : 1, now, 0.1);

    // Birds by day, crickets by night.
    this.outside -= dt;
    if (this.outside < 0) {
      if (hour < 0.42) {
        this.sounds("bird", OUTSIDE, 0.07 + Math.random() * 0.05, 0.92 + Math.random() * 0.2);
        this.outside = Math.random() < 0.4 ? 1.1 : 5 + Math.random() * 9;
      } else if (hour > 0.55) {
        this.sounds("cricket", OUTSIDE, 0.03);
        this.outside = 0.9 + Math.random() * (Math.random() < 0.2 ? 4 : 0.5);
      } else this.outside = 2;
    }
  }

  /** Zuhayr reads out what the page shows. During the tour that is every line, and the next one is fetched meanwhile. */
  private speak(voice: Voice) {
    const { director, told } = this;
    const scene = director.scene.get();
    const line = lineOf(scene, director.stops);
    if (line === this.line) return;
    this.line = line;
    const free = scene.mode === "free";
    if (!line || (free && told.has(line))) return voice.hush();
    if (free) told.add(line);
    voice.say(line);
    if (free) return;
    const { stop, beat } = scene;
    const next = director.stops[stop].beats[beat + 1] ?? director.stops[stop + 1]?.beats[0];
    if (next) void voice.fetch(spoken(next));
  }

  dispose() {
    this.all.abort();
    this.context?.close().catch(() => {});
  }
}

const RECORD = new Vector3(2.73, 0.7, -0.5);
