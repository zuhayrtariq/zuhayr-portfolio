"use client";

import { SITE } from "@/constants/site";
import { briefOf, NO_PICKS, placeBrief } from "@/lib/brief";
import { useEffect, useRef, useState, type FormEvent } from "react";
import CopyButton from "../site/copy-button";
import LocalTime from "./local-time";
import Planner from "./planner";

const CHANNELS = [
  { label: "Email", value: SITE.email, href: `mailto:${SITE.email}` },
  { label: "WhatsApp", value: SITE.phone, href: SITE.whatsapp },
  { label: "Upwork", value: "Hire me on Upwork", href: SITE.upwork },
];

type Field = "name" | "email" | "phone" | "message";

/** The same rules the server applies, in FormValidator, in the order the fields are on the page. */
const problemWith: Record<Field, (value: string) => string | undefined> = {
  message: (value) =>
    value.trim().length < 10
      ? "Write a sentence or two about the project."
      : value.length > 2000
        ? "Use 2,000 characters or fewer."
        : undefined,
  name: (value) =>
    value.trim().length < 2 ? "Enter your name." : value.length > 50 ? "Use 50 characters or fewer." : undefined,
  email: (value) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? undefined : "Enter an email address I can reply to."),
  phone: (value) => (value.length > 30 ? "Use 30 characters or fewer." : undefined),
};

const inputClass =
  "mt-2 block w-full border border-transparent bg-white px-4 py-3.5 text-body text-ink placeholder:text-muted focus:outline-3 focus:outline-offset-3 focus:outline-ground aria-invalid:border-alarm";

/** Where a message that has not been sent waits, so that a reload or a look at another page doesn't lose it. */
const DRAFT = "message-draft";
const TYPED = ["name", "email", "phone"] as const;

/** The contact form, and the other ways to get in touch. */
const Contact = () => {
  const form = useRef<HTMLFormElement>(null);
  const [state, setState] = useState<"ready" | "sending" | "sent" | "failed">("ready");
  const [problems, setProblems] = useState<Partial<Record<Field, string>>>({});
  const [picks, setPicks] = useState(NO_PICKS);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const draft = JSON.parse(sessionStorage.getItem(DRAFT) ?? "null");
      if (!draft) return;
      setPicks({ ...NO_PICKS, ...draft.picks });
      setMessage(draft.message ?? "");
      for (const name of TYPED) (form.current!.elements.namedItem(name) as HTMLInputElement).value = draft[name] ?? "";
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const keep = (from: HTMLFormElement, draft: { picks?: typeof picks; message?: string } = {}) => {
    const typed = Object.fromEntries(TYPED.map((name) => [name, (from.elements.namedItem(name) as HTMLInputElement).value]));
    sessionStorage.setItem(DRAFT, JSON.stringify({ picks, message, ...typed, ...draft }));
  };

  const check = (field: Field, value: string) => {
    const problem = problemWith[field](value);
    setProblems((current) => ({ ...current, [field]: problem }));
    return problem;
  };

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = new FormData(event.currentTarget);
    const wrong = (Object.keys(problemWith) as Field[]).filter((field) => check(field, String(body.get(field) ?? "")));
    if (wrong.length) {
      form.current?.querySelector<HTMLElement>(`[name=${wrong[0]}]`)?.focus();
      return;
    }
    setState("sending");
    const sent = await fetch("/api/send", { method: "POST", body }).then(
      (response) => response.ok,
      () => false
    );
    setState(sent ? "sent" : "failed");
    if (!sent) return;
    sessionStorage.removeItem(DRAFT);
    setPicks(NO_PICKS);
    setMessage("");
  };

  const field = (name: Field) => ({
    name,
    id: `contact-${name}`,
    className: inputClass,
    "aria-invalid": problems[name] ? true : undefined,
    "aria-describedby": problems[name] ? `contact-${name}-problem` : undefined,
    // A field is only checked again as it is corrected, so nobody is told off while still typing.
    onChange: ({ target }: { target: HTMLInputElement | HTMLTextAreaElement }) => {
      if (problems[name]) check(name, target.value);
      keep(target.form!);
    },
  });

  const problem = (name: Field) =>
    problems[name] && (
      <p id={`contact-${name}-problem`} className="mt-2 text-small font-semibold text-[#ffb4a8]">
        {problems[name]}
      </p>
    );

  return (
    <section id="contact" aria-labelledby="contact-title" className="bg-ink text-white">
      <div className="shell grid gap-x-16 gap-y-10 py-20 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:py-32 professional:lg:gap-y-16">
        <div className="lg:col-span-5 professional:lg:col-span-12 professional:lg:flex professional:lg:items-end professional:lg:justify-between professional:lg:gap-16">
          <h2 id="contact-title" className="text-h2">
            What do you need built?
          </h2>
          <p className="mt-7 max-w-[36ch] text-lead professional:max-w-[54ch]">
            Select what applies, and the first lines of your message are written for you. I’ll look into it and reply with how I would
            approach it. Work starts once we have agreed on what is included and what it costs.
          </p>
        </div>
        <div className="lg:col-span-5 professional:lg:order-last professional:lg:col-span-4 professional:lg:col-start-9">
          <p className="max-w-[42ch] text-ground">
            <LocalTime />
          </p>
          <dl className="mt-10 grid gap-5">
            {CHANNELS.map(({ label, value, href }) => (
              <div key={label}>
                <dt className="text-small text-ground">{label}</dt>
                <dd>
                  <a
                    href={href}
                    {...(href.startsWith("mailto:") ? {} : { target: "_blank", rel: "noopener noreferrer" })}
                    className="link inline-block py-1 font-semibold"
                  >
                    {value}
                  </a>
                  {label === "Email" && (
                    <CopyButton text={value} label="Copy the email address" className="link ml-5 py-1 text-small text-ground" />
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="lg:col-span-7 lg:col-start-6 lg:row-span-2 lg:row-start-1 professional:lg:col-start-1 professional:lg:row-span-1 professional:lg:row-start-2">
          {state === "sent" ? (
            <div role="status">
              <h3 className="text-h3">Your message is on its way to me</h3>
              <p className="mt-4 max-w-[46ch]">I’ll reply to the email address you gave, usually the same day.</p>
              <button type="button" onClick={() => setState("ready")} className="link mt-6 py-2 font-semibold">
                Write another message
              </button>
            </div>
          ) : (
            <form ref={form} onSubmit={send} noValidate className="grid gap-6">
              <Planner
                picks={picks}
                onChange={(next) => {
                  const written = placeBrief(message, briefOf(picks), briefOf(next));
                  setMessage(written);
                  setPicks(next);
                  keep(form.current!, { picks: next, message: written });
                }}
              />
              <div>
                <label htmlFor="contact-message">Your message</label>
                <textarea
                  {...field("message")}
                  value={message}
                  onChange={(event) => {
                    setMessage(event.target.value);
                    if (problems.message) check("message", event.target.value);
                    keep(event.target.form!, { message: event.target.value });
                  }}
                  rows={6}
                  required
                  placeholder="What should it do, and who is it for?"
                />
                {problem("message")}
              </div>
              <div className="grid gap-6 sm:grid-cols-2">
                <div>
                  <label htmlFor="contact-name">Your name</label>
                  <input {...field("name")} autoComplete="name" required />
                  {problem("name")}
                </div>
                <div>
                  <label htmlFor="contact-email">Email</label>
                  <input {...field("email")} type="email" autoComplete="email" spellCheck={false} required />
                  {problem("email")}
                </div>
              </div>
              <div>
                <label htmlFor="contact-phone">Phone or WhatsApp (optional)</label>
                <input {...field("phone")} type="tel" autoComplete="tel" />
                {problem("phone")}
              </div>
              {state === "failed" && (
                <p role="alert" className="text-[#ffb4a8]">
                  Your message could not be sent. Try again, or email me at {SITE.email}.
                </p>
              )}
              <div>
                <button
                  type="submit"
                  disabled={state === "sending"}
                  className="button [--button-hover:var(--color-white)] [--button-text:var(--color-ink)] [--button:var(--color-ground)]"
                >
                  {state === "sending" ? "Sending…" : "Send message"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
};

export default Contact;
