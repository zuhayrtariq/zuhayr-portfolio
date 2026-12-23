/**
 * Renames things the way Zuhayr does. ZFit, ZeeTube, Zee Docs and Zee Store are real, and each of
 * the rules below is one of them.
 */

export interface ZName {
  name: string;
  /** Which of the real names it follows. */
  like?: "ZFit" | "ZeeTube" | "Zee Docs";
}

/** Names that are two words run together, which spelling alone does not show. */
const SEAMS = [
  "air|bnb", "cloud|flare", "deep|seek", "door|dash", "drop|box", "duo|lingo", "face|book", "food|panda", "git|hub", "git|lab",
  "in|drive", "insta|gram", "kick|starter", "linked|in", "mail|chimp", "mid|journey", "net|flix", "pay|pal", "photo|shop", "pin|terest",
  "post|man", "quick|books", "sales|force", "share|point", "snap|chat", "sound|cloud", "space|x", "stack|overflow", "sub|stack",
  "tele|gram", "tik|tok", "trust|pilot", "up|work", "whats|app", "wiki|pedia", "word|press", "you|tube",
].map((name) => name.split("|"));

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** How many syllables a word has, near enough. An e at the end is silent, except in words like Google. */
const beats = (word: string) =>
  (word
    .toLowerCase()
    .replace(/([^aeiou])le$/, "$1el")
    .replace(/e$/, "")
    .match(/[aeiouy]+/g) ?? ["a"]).length;

/** Starts a line of text with a Z, and leaves the rest of it alone. */
export const zLine = (text: string) =>
  text.replace(/\p{L}[\p{L}\p{N}]*/u, (word) => {
    if (/^z/i.test(word)) return word;
    const rest = /^[aeiou]/i.test(word) ? word.toLowerCase() : word.toLowerCase().replace(/^(y|[^aeiouy]+)/, "");
    return `Z${rest || word.toLowerCase()}`;
  });

export const zName = (input: string): ZName | undefined => {
  const text = input.replace(/[^\p{L}\p{N}\s.&'’-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 28);
  if (!text) return undefined;
  if (/^z/i.test(text)) return { name: capital(text) };

  const words = text.split(" ").filter((word, index, all) => !(index === 0 && all.length > 1 && /^(the|a|an|my)$/i.test(word)));
  if (words.length > 1) return { name: ["Zee", ...words.slice(1).map(capital)].join(" "), like: "Zee Docs" };

  const [word] = words;
  const seam = SEAMS.find((parts) => parts.join("") === word.toLowerCase());
  if (seam) return { name: `Zee${capital(seam.at(-1)!)}`, like: "ZeeTube" };
  const inner = word.search(/(?<=\p{Ll})\p{Lu}/u);
  if (inner > 0) return { name: `Zee${word.slice(inner)}`, like: "ZeeTube" };

  if (beats(word) === 1 && !/^[aeiou]/i.test(word)) return { name: `Z${capital(word)}`, like: "ZFit" };
  // The rest swap whatever they start with for a Z, as in Zoogle.
  return { name: capital(`z${word.toLowerCase().replace(/^[^aeiouy]+/, "")}`) };
};
