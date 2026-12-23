import { version as ai } from "ai/package.json";
import { version as next } from "next/package.json";
import { version as react } from "react/package.json";
import {
  siClaude,
  siClaudecode,
  siCloudflare,
  siCursor,
  siExpo,
  siModelcontextprotocol,
  siN8n,
  siNextdotjs,
  siPostgresql,
  siReact,
  siStripe,
  siSupabase,
  siTailwindcss,
  siThreedotjs,
  siTypescript,
  siVercel,
} from "simple-icons";

export interface Sticker {
  name: string;
  /** What Zuhayr uses it for. */
  says: string;
  icon: string;
  ground: string;
  text: string;
  /** The colour of its logo, where that is not the colour of its letters. */
  mark: string;
  shape: "round" | "square" | "strip";
  /** The middle of it, in hundredths of the lid, how large it is, and how far it is turned. */
  x: number;
  y: number;
  size: number;
  turn: number;
}

const sticker = (
  icon: { path: string },
  name: string,
  says: string,
  ground: string,
  text: string,
  shape: Sticker["shape"],
  [x, y, size, turn]: [number, number, number, number],
  mark = text
): Sticker => ({ name, says, icon: icon.path, ground, text, mark, shape, x, y, size, turn });

/** The tools Zuhayr builds with, as stickers on the lid of a laptop. The first is the one that is talked about at the start. */
export const STICKERS: Sticker[] = [
  sticker(siClaudecode, "Claude Code", "I use it every day to move fast. I read, test and understand every change before it ships.", "#d97757", "#26100a", "strip", [24, 19, 38, -5]),
  sticker(siSupabase, "Supabase", "Your database, sign-in and files in one place, with rules that keep each customer’s data to themselves.", "#1c1c1c", "#3fcf8e", "strip", [73, 16, 35, 4]),
  sticker(siVercel, "Vercel", "Where this site lives. Every change gets its own link to look at before it goes live.", "#ffffff", "#000000", "round", [52, 37, 17, -8]),
  sticker(siClaude, "Claude", "Chat, answers from your own documents, and agents that use your tools.", "#f0eee6", "#26100a", "round", [12, 47, 18, 9], "#d97757"),
  sticker(siNextdotjs, "Next.js", "What I build web apps with, from the pages to the server behind them.", "#000000", "#ffffff", "strip", [80, 41, 29, -6]),
  sticker(siReact, "React", "Every screen I make is React. On phones it’s React Native.", "#20232a", "#61dafb", "square", [33, 48, 16, 7]),
  sticker(siTypescript, "TypeScript", "Nearly everything I write is in it, so a wrong field name shows up before a customer does.", "#3178c6", "#ffffff", "square", [65, 62, 14, -10]),
  sticker(siPostgresql, "PostgreSQL", "Where the data goes. I design the tables, and I fix the slow queries.", "#4169e1", "#ffffff", "strip", [24, 74, 34, 4]),
  sticker(siStripe, "Stripe", "Checkout, subscriptions, billing by usage, and marketplaces that pay other people.", "#635bff", "#ffffff", "strip", [86, 64, 23, 8]),
  sticker(siModelcontextprotocol, "MCP", "Lets an AI such as Claude work with your product’s own data.", "#ffe5ae", "#3d0a1c", "square", [48, 65, 14, 5]),
  sticker(siThreedotjs, "three.js", "The room at the top of this page is made with it.", "#c21f45", "#ffffff", "round", [58, 86, 15, -6]),
  sticker(siExpo, "Expo", "iPhone and Android apps from the same code.", "#ffffff", "#1c2024", "strip", [79, 86, 24, -4]),
  sticker(siN8n, "n8n", "Automations between the tools you already have.", "#f4a0b7", "#3d0a1c", "strip", [40, 90, 19, -7]),
  sticker(siCloudflare, "Cloudflare", "Domains, files and small jobs on the server.", "#f38020", "#1c0409", "round", [9, 86, 14, -12]),
  sticker(siCursor, "Cursor", "The other AI tool I write code with.", "#111111", "#ffffff", "square", [93, 26, 11, 12]),
  sticker(siTailwindcss, "Tailwind CSS", "It does the styling on this site.", "#0b3b48", "#38bdf8", "square", [48, 13, 12, 8]),
];

const short = (version: string) => version.split("-")[0];

/** What this copy of the site was built with, read from the packages themselves. */
export const RUNS_ON = [
  { name: "Next.js", version: short(next) },
  { name: "React", version: short(react) },
  { name: "the AI SDK", version: short(ai) },
];

/** The day the site’s packages were last updated. */
export const UPDATED = "2026-12-23";
