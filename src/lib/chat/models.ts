import { anthropic } from "@ai-sdk/anthropic";
import { openai } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";

/** The models that can answer, in the order they are tried. Without a key there are none, and the chat uses its written answers. */
export const chatModels = (): LanguageModel[] => [
  ...(process.env.ANTHROPIC_API_KEY ? [anthropic(process.env.ANTHROPIC_MODEL || "claude-sonnet-5-6")] : []),
  ...(process.env.OPENAI_API_KEY ? [openai(process.env.OPENAI_MODEL || "gpt-5.4-mini")] : []),
];
