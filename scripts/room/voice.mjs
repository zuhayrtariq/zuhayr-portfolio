// Records what Zuhayr says in the 3D tour, in his own voice as ElevenLabs has learnt it: `npm run voice`.
//
// It reads ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID from the environment or from .env.local. A line that has a
// recording is left alone, so after a change to the words only the changed lines are recorded and paid for.
//
//   npm run voice              records the lines that have no recording yet, and removes the ones nobody says any more
//   npm run voice -- --list    only shows the lines and what recording them would cost, which needs no key
//   npm run voice -- --again   records every line again, for a new voice or other settings
import { build } from "esbuild";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";

const FOLDER = "public/room/voice";
const LIST = "src/constants/voice.json";
/** The model that speaks. ELEVENLABS_MODEL chooses another one. */
const MODEL = "eleven_multilingual_v2";
/** Calm enough for every line to sound like the same afternoon, and close to the voice that was recorded. */
const SETTINGS = { stability: 0.5, similarity_boost: 0.8, style: 0, use_speaker_boost: true };

const flags = new Set(process.argv.slice(2));
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const { ELEVENLABS_API_KEY: key, ELEVENLABS_VOICE_ID: voice, ELEVENLABS_MODEL: model = MODEL } = process.env;

const { outputFiles } = await build({ entryPoints: ["scripts/room/voice.ts"], bundle: true, write: false, format: "esm", platform: "node", logLevel: "error" });
const { lines } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString("base64")}`);

/** How long an MP3 is, in seconds, counted frame by frame. */
const seconds = (file) => {
  const RATES = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
  const HERTZ = [44100, 48000, 32000];
  // A file may start with a label, whose length is written in four bytes of seven bits.
  let at = file.toString("latin1", 0, 3) === "ID3" ? 10 + ((file[6] << 21) | (file[7] << 14) | (file[8] << 7) | file[9]) : 0;
  let long = 0;
  while (at + 4 <= file.length) {
    const rate = RATES[file[at + 2] >> 4];
    const hertz = HERTZ[(file[at + 2] >> 2) & 3];
    // Only the kind of file that is asked for below: MPEG 1, layer III.
    if (file[at] !== 0xff || (file[at + 1] & 0xfe) !== 0xfa || !rate || !hertz) {
      at++;
      continue;
    }
    at += Math.floor((144000 * rate) / hertz) + ((file[at + 2] >> 1) & 1);
    long += 1152 / hertz;
  }
  return Math.round(long * 100) / 100;
};

const record = async (line) => {
  const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": key, "content-type": "application/json" },
    body: JSON.stringify({ text: line, model_id: model, voice_settings: SETTINGS }),
  });
  if (!response.ok) throw new Error(`ElevenLabs answered ${response.status}: ${(await response.text()).slice(0, 300)}`);
  return Buffer.from(await response.arrayBuffer());
};

await mkdir(FOLDER, { recursive: true });
const there = new Set((await readdir(FOLDER)).filter((file) => file.endsWith(".mp3")).map((file) => file.slice(0, -4)));
const missing = lines.filter(({ name }) => flags.has("--again") || !there.has(name));
const letters = missing.reduce((sum, { line }) => sum + line.length, 0);

if (flags.has("--list")) {
  for (const { line, name } of lines) console.log(`${there.has(name) ? "recorded" : "missing "}  ${name}  ${line}`);
  console.log(`\n${lines.length} lines, ${missing.length} to record: ${letters.toLocaleString("en-US")} characters, which is as many credits with ${model}.`);
  process.exit();
}
if (missing.length && !(key && voice)) {
  console.error(`${missing.length} lines have no recording. Set ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID, in .env.local or before the command, to record them.`);
  process.exit(1);
}

for (const [index, { line, name }] of missing.entries()) {
  await writeFile(`${FOLDER}/${name}.mp3`, await record(line));
  there.add(name);
  console.log(`${index + 1}/${missing.length}  ${line.slice(0, 70)}`);
}

// What nobody says any more is taken away, and the page is told how long each line is.
const wanted = new Set(lines.map(({ name }) => name));
for (const name of there) if (!wanted.has(name)) await rm(`${FOLDER}/${name}.mp3`);
const long = {};
for (const name of [...wanted].sort()) if (there.has(name)) long[name] = seconds(await readFile(`${FOLDER}/${name}.mp3`));
await writeFile(LIST, `${JSON.stringify(long, null, 2)}\n`);
const total = Object.values(long).reduce((sum, one) => sum + one, 0);
console.log(`${Object.keys(long).length} of ${lines.length} lines are recorded, ${Math.round(total)} seconds in all. ${missing.length ? `Used about ${letters.toLocaleString("en-US")} credits.` : "Nothing was missing."}`);
