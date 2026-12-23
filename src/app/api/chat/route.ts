import { keepOnUpwork } from "@/lib/chat/contact-guard";
import { instructionsFor } from "@/lib/chat/instructions";
import { chatModels } from "@/lib/chat/models";
import { writtenAnswer } from "@/lib/chat/written";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { streamText, type LanguageModel, type ModelMessage } from "ai";
import { z } from "zod";

export const maxDuration = 30;

const MAX_MESSAGES = 10;
const MAX_CHARS = 1000;

const Body = z.object({
  audience: z.enum(["direct", "upwork"]).default("direct"),
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(8000) }))
    .min(1)
    .max(60),
});

/** Asks one model, and returns its words once the first of them has arrived. Undefined means it could not answer. */
const ask = async (model: LanguageModel, instructions: string, messages: ModelMessage[], signal: AbortSignal) => {
  let failed = false;
  const result = streamText({
    model,
    // The notes are the same for every visitor, so Claude keeps them and the next question costs less.
    instructions: { role: "system", content: instructions, providerOptions: { anthropic: { cacheControl: { type: "ephemeral" } } } },
    messages,
    // Room for the model to think as well as answer. The instructions keep the answer itself short.
    maxOutputTokens: 1500,
    maxRetries: 1,
    abortSignal: signal,
    providerOptions: { anthropic: { effort: "low" } },
    onError: ({ error }) => {
      failed = true;
      console.error("The chat model could not answer", error);
    },
  });
  const words = result.textStream.getReader();
  const first = await words.read().catch(() => ({ done: true as const, value: undefined }));
  if (first.done || failed) return undefined;
  return new ReadableStream<string>({
    start: (controller) => controller.enqueue(first.value),
    async pull(controller) {
      const next = await words.read().catch(() => ({ done: true as const, value: undefined }));
      if (next.done) controller.close();
      else controller.enqueue(next.value);
    },
    cancel: () => words.cancel(),
  });
};

export async function POST(request: Request) {
  const limit = rateLimit(clientKey(request, "chat"), 24, 10 * 60_000);
  if (!limit.ok) {
    return Response.json({ error: "busy" }, { status: 429, headers: { "Retry-After": String(limit.retryAfter) } });
  }
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success || parsed.data.messages.at(-1)!.role !== "user") {
    return Response.json({ error: "bad request" }, { status: 400 });
  }

  const { audience } = parsed.data;
  const messages = parsed.data.messages.slice(-MAX_MESSAGES).map(({ role, content }) => ({ role, content: content.slice(0, MAX_CHARS) }));
  while (messages[0].role === "assistant") messages.shift();
  const headers = { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" };

  for (const model of chatModels()) {
    const words = await ask(model, instructionsFor(audience), messages, request.signal);
    if (!words) continue;
    const safe = audience === "upwork" ? words.pipeThrough(keepOnUpwork()) : words;
    return new Response(safe.pipeThrough(new TextEncoderStream()), { headers: { ...headers, "X-Answer": "model" } });
  }
  return new Response(writtenAnswer(messages.at(-1)!.content, audience), { headers: { ...headers, "X-Answer": "written" } });
}
