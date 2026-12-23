"use client";

import { SiteLink, useAudience } from "@/components/site/audience";
import { useLook } from "@/components/site/look";
import { faqFor } from "@/constants/faq";
import { PERSONAL } from "@/constants/personal";
import type { Look } from "@/constants/looks";
import { CASES } from "@/constants/projects";
import type { Audience } from "@/lib/audience";
import { Dialog } from "@base-ui/react/dialog";
import { domAnimation, LazyMotion, MotionConfig } from "motion/react";
import * as m from "motion/react-m";
import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import portrait from "../../../public/images/zuhayr-tariq.jpg";

interface Message {
  role: "user" | "assistant";
  content: string;
  /** Set on an answer that did not arrive. It is shown, and never sent back to the model. */
  failed?: boolean;
}

/** Questions with an answer that is already written. They are answered on the spot, without a model. The professional look asks about the work first. */
const writtenFor = (audience: Audience, look: Look) => {
  const first = ["What do you build?", "How do you keep AI costs down?", "Can I book a call with you?"].map(
    (asked) => faqFor(audience).find(({ question }) => question === asked)!
  );
  const personal = ["What does the big lettering say?", "Why do so many of your projects start with a Z?", "What do you do when you’re not working?"].map(
    (asked) => PERSONAL.find(({ question }) => question === asked)!
  );
  const work = faqFor(audience).filter(({ question }) =>
    /^(How does a project|How do I hire|What do you charge|I have a prototype|How can I check|Where are you)/.test(question)
  );
  const rest = PERSONAL.filter(({ question }) => /^(Is that your real|What is the gold|How many times)/.test(question));
  return look === "professional" ? [...first, ...work, ...personal, ...rest] : [...first, ...personal, ...work, ...rest];
};

/** Pages worth opening after an answer, going by what it mentions. */
const linksIn = (answer: string) => {
  const links = CASES.filter(({ title }) => answer.includes(title)).map(({ title, slug }) => ({
    name: `Read about ${title}`,
    href: `/work/${slug}`,
  }));
  if (/\bplay page\b/i.test(answer)) links.push({ name: "Open the Play page", href: "/play" });
  if (/\babout page\b/i.test(answer)) links.push({ name: "Open the About page", href: "/about" });
  if (/\bsample bill\b/i.test(answer)) links.push({ name: "Try the sample bill", href: "/#ai-bill" });
  if (/\bBook an hour with me\b/i.test(answer)) links.push({ name: "Pick a time", href: "/#call" });
  if (/\bform\b/i.test(answer)) links.push({ name: "Go to the form", href: "/#contact" });
  return links.slice(0, 3);
};

const PROBLEM = {
  busy: "That’s a lot of questions in a short time. Give it a few minutes and ask again.",
  lost: "That didn’t go through. Check your connection and ask again.",
};

const ChatPanel = ({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) => {
  const audience = useAudience();
  const written = writtenFor(audience, useLook());
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [waiting, setWaiting] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  const ask = async (question: string) => {
    const text = question.trim();
    if (!text || waiting) return;
    setDraft("");
    const known = written.find((item) => item.question === text);
    if (known) {
      setMessages((all) => [...all, { role: "user", content: text }, { role: "assistant", content: known.answer }]);
      return;
    }

    const history = [...messages.filter(({ failed, content }) => !failed && content), { role: "user" as const, content: text }];
    setMessages((all) => [...all, { role: "user", content: text }, { role: "assistant", content: "" }]);
    setWaiting(true);
    const write = (content: string, failed = false) =>
      setMessages((all) => [...all.slice(0, -1), { role: "assistant", content, failed }]);

    request.current = new AbortController();
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audience, messages: history.map(({ role, content }) => ({ role, content })) }),
        signal: request.current.signal,
      });
      if (response.status === 429) return write(PROBLEM.busy, true);
      if (!response.ok || !response.body) return write(PROBLEM.lost, true);
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let answer = "";
      for (let part = await reader.read(); !part.done; part = await reader.read()) {
        answer += part.value;
        write(answer);
      }
      if (!answer.trim()) write(PROBLEM.lost, true);
    } catch {
      if (!request.current.signal.aborted) write(PROBLEM.lost, true);
    } finally {
      setWaiting(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void ask(draft);
  };

  const sendOnEnter = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    void ask(draft);
  };

  const asked = new Set(messages.map(({ content }) => content));
  const suggestions = written.filter(({ question }) => !asked.has(question)).slice(0, messages.length ? 2 : 6);
  const last = messages.at(-1);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange} modal={false} disablePointerDismissal>
      <Dialog.Portal>
        <Dialog.Popup
          initialFocus={(how) => (how === "touch" ? null : input.current)}
          className="fixed inset-x-0 bottom-0 z-60 flex h-[min(40rem,86svh)] origin-bottom-right flex-col bg-white text-small text-ink shadow-[0_24px_80px_-12px_rgb(40_4_16/0.5)] outline-none transition-[translate,scale,opacity] duration-300 ease-out data-ending-style:translate-y-4 data-ending-style:scale-97 data-ending-style:opacity-0 data-ending-style:duration-150 data-starting-style:translate-y-4 data-starting-style:scale-97 data-starting-style:opacity-0 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-104"
        >
          <div className="flex items-center gap-4 bg-ink p-4 text-white">
            <Image src={portrait} alt="" width={56} height={56} className="size-14 shrink-0 object-cover" />
            <div className="min-w-0 flex-1">
              <Dialog.Title className="font-display text-[1.25rem] leading-tight">Ask me something</Dialog.Title>
              <Dialog.Description className="mt-1 text-[0.9375rem] leading-snug text-ground">
                An AI answers for me, from what’s on this site. It can get things wrong.
              </Dialog.Description>
            </div>
            <Dialog.Close className="-m-1 self-start p-1 underline decoration-2 underline-offset-4 hover:text-ground">Close</Dialog.Close>
          </div>

          <LazyMotion features={domAnimation} strict>
            <MotionConfig reducedMotion="user" transition={{ type: "spring", duration: 0.35, bounce: 0 }}>
              <div role="log" aria-label="Conversation" className="flex flex-1 flex-col gap-5 overflow-y-auto overscroll-contain p-4">
                {messages.map(({ role, content }, index) => {
                  const answered = role === "assistant" && !(waiting && index === messages.length - 1);
                  const links = answered ? linksIn(content) : [];
                  return (
                    <m.div
                      key={index}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={role === "user" ? "max-w-[85%] self-end bg-pale px-4 py-2.5" : "max-w-[92%]"}
                    >
                      <span className="sr-only">{role === "user" ? "You: " : "Answer: "}</span>
                      <p className="whitespace-pre-wrap">{content || "Writing…"}</p>
                      {links.length > 0 && (
                        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-semibold">
                          {links.map(({ name, href }) => (
                            <SiteLink key={href} href={href} className="link">
                              {name}
                            </SiteLink>
                          ))}
                        </p>
                      )}
                    </m.div>
                  );
                })}

                {suggestions.length > 0 && !waiting && (
                  <div className={messages.length ? "mt-auto pt-2" : ""}>
                    <p className="mb-2 text-muted">{messages.length ? "You could also ask" : "Pick one, or type your own below."}</p>
                    <ul className="grid gap-2">
                      {suggestions.map(({ question }) => (
                        <li key={question}>
                          <button
                            type="button"
                            onClick={() => void ask(question)}
                            className="w-full border border-ink/25 px-4 py-2.5 text-left font-semibold transition-[background-color,scale] duration-150 ease-out hover:bg-pale active:scale-99"
                          >
                            {question}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <div ref={end} />
              </div>
            </MotionConfig>
          </LazyMotion>

          <form onSubmit={submit} className="flex items-end gap-2 border-t border-ink/25 p-3">
            <label htmlFor="chat-question" className="sr-only">
              Your question
            </label>
            <textarea
              ref={input}
              id="chat-question"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={sendOnEnter}
              rows={1}
              maxLength={1000}
              placeholder="Your question"
              className="field-sizing-content max-h-32 min-h-12 flex-1 resize-none border border-ink/40 px-3 py-2.5 placeholder:text-muted"
            />
            <button type="submit" disabled={waiting || !draft.trim()} className="button min-h-12 px-5 disabled:cursor-default">
              Send
            </button>
          </form>
          <p aria-live="polite" className="sr-only">
            {waiting ? "Writing an answer" : last?.role === "assistant" ? "Answered" : ""}
          </p>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

export default ChatPanel;
