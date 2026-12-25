"use client";

import { useAudience } from "@/components/site/audience";
import { CALLS, HOURLY, priceOf } from "@/constants/call";
import { SITE } from "@/constants/site";
import { callInWords, dayOf, daysFrom, timeOf } from "@/lib/call";
import { aheadOf, timeThere } from "@/lib/clock";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { useMemo, useRef, useState, useSyncExternalStore, type FormEvent } from "react";

const HOUR = 3_600_000;
const never = () => () => {};

/** The hour it is, or nothing while the page has no clock yet. */
const useHour = () => useSyncExternalStore(never, () => Math.floor(Date.now() / HOUR) * HOUR, () => 0);

const shortDay = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });

type Field = "message" | "name" | "email";
const problemWith: Record<Field, (value: string) => string | undefined> = {
  message: (value) =>
    value.trim().length < 10 ? "Write a sentence about it, so I can prepare." : value.length > 2000 ? "Use 2,000 characters or fewer." : undefined,
  name: (value) => (value.trim().length < 2 ? "Enter your name." : value.length > 50 ? "Use 50 characters or fewer." : undefined),
  email: (value) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? undefined : "Enter an email address I can reply to."),
};

const chip =
  "flex min-h-12 cursor-pointer flex-col items-center justify-center border border-ink/45 py-1.5 text-small leading-tight transition-[background-color,color,scale] duration-150 ease-out hover:bg-pale active:scale-97 data-checked:border-ink data-checked:bg-ink data-checked:text-white";
const input =
  "mt-2 block w-full border border-ink/45 bg-white px-4 py-3.5 text-body text-ink placeholder:text-muted focus:outline-3 focus:outline-offset-3 focus:outline-ink aria-invalid:border-alarm";

/** A paid call: how long, which day and what time, in the visitor's own time zone. A client from Upwork gets a message to send there. */
const BookCall = () => {
  const upwork = useAudience() === "upwork";
  const form = useRef<HTMLFormElement>(null);
  const hour = useHour();
  const days = useMemo(() => (hour ? daysFrom(new Date(hour)).filter(({ starts }) => starts.length) : []), [hour]);
  /** Nothing below the lengths is shown until one is chosen. */
  const [minutes, setMinutes] = useState<number>();
  const [day, setDay] = useState(0);
  const [start, setStart] = useState<number>();
  const [problems, setProblems] = useState<Partial<Record<Field | "at", string>>>({});
  const [state, setState] = useState<"ready" | "sending" | "sent" | "failed">("ready");
  const [copied, setCopied] = useState(false);

  const at = start ? new Date(start) : undefined;
  const wanted = at && minutes && callInWords(minutes, at);

  const check = (field: Field, value: string) => {
    const problem = problemWith[field](value);
    setProblems((current) => ({ ...current, [field]: problem }));
    return problem;
  };

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = new FormData(event.currentTarget);
    if (!at) setProblems((current) => ({ ...current, at: "Choose a time first." }));
    const wrong = (Object.keys(problemWith) as Field[]).filter((field) => check(field, String(body.get(field) ?? "")));
    if (!at) return form.current!.querySelector<HTMLElement>("[data-times] [role=radio]")?.focus();
    if (wrong.length) return form.current!.querySelector<HTMLElement>(`[name=${wrong[0]}]`)?.focus();
    for (const [key, value] of Object.entries({ minutes: String(minutes), at: at.toISOString(), zone: Intl.DateTimeFormat().resolvedOptions().timeZone }))
      body.set(key, value);
    setState("sending");
    const sent = await fetch("/api/send", { method: "POST", body }).then(
      (response) => response.ok,
      () => false
    );
    setState(sent ? "sent" : "failed");
  };

  const field = (name: Field) => ({
    name,
    id: `call-${name}`,
    className: input,
    "aria-invalid": problems[name] ? true : undefined,
    "aria-describedby": problems[name] ? `call-${name}-problem` : undefined,
    onChange: ({ target }: { target: { value: string } }) => {
      if (problems[name]) check(name, target.value);
    },
  });

  const problem = (name: Field | "at") =>
    problems[name] && (
      <p id={`call-${name}-problem`} className="mt-2 text-small font-semibold text-alarm">
        {problems[name]}
      </p>
    );

  const picker = (
    <>
      <fieldset>
        <legend id="call-length" className="font-semibold">
          Length
        </legend>
        <RadioGroup
          aria-labelledby="call-length"
          value={minutes ?? null}
          onValueChange={(value) => setMinutes(value as number)}
          className="mt-3 border-b border-ink/25"
        >
          {CALLS.map((call) => (
            <Radio.Root
              key={call.minutes}
              value={call.minutes}
              nativeButton
              render={<button type="button" />}
              className="group grid w-full cursor-pointer grid-cols-[1.5rem_1fr_auto] items-start gap-x-4 border-t border-ink/25 py-4 text-left transition-colors duration-150 ease-out hover:bg-pale/60 data-checked:bg-pale"
            >
              <span aria-hidden="true" className="ml-1.5 mt-[0.35em] size-5 border-2 border-ink p-0.5">
                <span className="block size-full bg-ink opacity-0 group-data-checked:opacity-100" />
              </span>
              <span>
                <span className="block font-semibold">{call.name}</span>
                <span className="block text-small">{call.says}</span>
              </span>
              <span className="pr-3 font-display text-h3">${priceOf(call.minutes)}</span>
            </Radio.Root>
          ))}
        </RadioGroup>
      </fieldset>

      {minutes && (
        <fieldset className="min-h-[27rem] sm:min-h-[21rem]">
          <legend id="call-day" className="font-semibold">
            Date and time
          </legend>
          {days.length > 0 && (
            <>
              <RadioGroup
                aria-labelledby="call-day"
                value={day}
                onValueChange={(value) => {
                  setDay(value as number);
                  setStart(undefined);
                }}
                className="mt-3 flex flex-wrap gap-2"
              >
                {days.map(({ date }, index) => (
                  <Radio.Root key={date.getTime()} value={index} nativeButton render={<button type="button" />} className={`${chip} px-3.5`}>
                    {shortDay.format(date)}
                  </Radio.Root>
                ))}
              </RadioGroup>
              <p id="call-time" className="mt-7">
                {dayOf(days[day].date)}, in your time. I’m {aheadOf(days[day].date)}.
              </p>
              <RadioGroup
                data-times=""
                aria-labelledby="call-time"
                aria-describedby={problems.at ? "call-at-problem" : undefined}
                value={start ?? null}
                onValueChange={(value) => {
                  setStart(value as number);
                  setCopied(false);
                  setProblems((current) => ({ ...current, at: undefined }));
                }}
                className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(6.75rem,1fr))] gap-2"
              >
                {days[day].starts.map((time) => (
                  <Radio.Root key={time.getTime()} value={time.getTime()} nativeButton render={<button type="button" />} className={`${chip} px-1`}>
                    <span className="font-bold">{timeOf(time)}</span>
                    {timeOf(time) !== timeThere(time) && <span className="text-[1rem]">{timeThere(time)} for me</span>}
                  </Radio.Root>
                ))}
              </RadioGroup>
              {problem("at")}
            </>
          )}
        </fieldset>
      )}
    </>
  );

  return (
    <section id="call" aria-labelledby="call-title" className="bg-white">
      <div className="shell grid gap-x-16 gap-y-12 py-20 lg:grid-cols-12 lg:py-32">
        <div className="lg:sticky lg:top-28 lg:col-span-5 lg:self-start">
          <h2 id="call-title" className="max-w-[10ch] text-h2">
            Book a consultation
          </h2>
          <p className="mt-7 max-w-[34ch] text-lead">
            Bring me a question about your plan, your code or your use of AI. You leave with a clear recommendation and the reasons for it. The
            rate is ${HOURLY} an hour
            {upwork ? ", the rate on my profile." : ", the same as on Upwork."}
          </p>
          <p className="mt-5 max-w-[44ch]">
            {upwork
              ? "Choose a length and a time, and the message is written for you. Send it to me on Upwork, where the call is booked and paid for."
              : "Choose a length and a time, and I’ll reply to confirm it and explain how to pay. Nothing is charged on this site."}
          </p>
          {!upwork && (
            <p className="mt-5 max-w-[44ch]">
              You can also book through Upwork at the same rate,{" "}
              <a href={SITE.upwork} target="_blank" rel="noopener noreferrer" className="link font-semibold">
                from my profile there
              </a>
              .
            </p>
          )}
        </div>

        <div className="lg:col-span-7">
          {upwork ? (
            <div className="grid gap-9">
              {picker}
              {minutes && (
                <div>
                  <p aria-live="polite" className="max-w-[52ch] text-lead">
                    {wanted ? `I’d like to book ${wanted}. Does that time work for you?` : "Choose a time, and your message appears here."}
                  </p>
                  <p className="mt-6 flex flex-wrap items-center gap-x-7 gap-y-4">
                    <a href={SITE.upwork} target="_blank" rel="noopener noreferrer" className="button">
                      Message me on Upwork
                    </a>
                    {wanted && (
                      <button
                        type="button"
                        onClick={() =>
                          void navigator.clipboard.writeText(`I’d like to book ${wanted}. Does that time work for you?`).then(() => setCopied(true))
                        }
                        className="link py-3 font-semibold"
                      >
                        {copied ? "Copied. Paste it there" : "Copy this message"}
                      </button>
                    )}
                  </p>
                </div>
              )}
            </div>
          ) : state === "sent" ? (
            <div role="status">
              <h3 className="text-h3">Your request has been sent</h3>
              <p className="mt-4 max-w-[46ch]">
                You asked for {wanted}. I’ll reply to the email address you gave to confirm it, usually the same day.
              </p>
              <button type="button" onClick={() => setState("ready")} className="link mt-6 py-2 font-semibold">
                Choose another time
              </button>
            </div>
          ) : (
            <form ref={form} onSubmit={(event) => void send(event)} noValidate className="grid gap-9">
              {picker}
              {minutes && (
                <>
                  <div>
                    <label htmlFor="call-message" className="font-semibold">
                      What would you like to discuss?
                    </label>
                    <textarea {...field("message")} rows={3} required placeholder="A sentence or two, and a link if there is one" />
                    {problem("message")}
                    <div className="mt-6 grid gap-6 sm:grid-cols-2">
                      <div>
                        <label htmlFor="call-name">Your name</label>
                        <input {...field("name")} autoComplete="name" required />
                        {problem("name")}
                      </div>
                      <div>
                        <label htmlFor="call-email">Email</label>
                        <input {...field("email")} type="email" autoComplete="email" spellCheck={false} required />
                        {problem("email")}
                      </div>
                    </div>
                  </div>
                  {state === "failed" && (
                    <p role="alert" className="text-alarm">
                      Your request could not be sent. Try again, or email me at {SITE.email}.
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-x-7 gap-y-4">
                    <button type="submit" disabled={state === "sending"} className="button">
                      {state === "sending" ? "Sending…" : "Request this time"}
                    </button>
                    <p aria-live="polite" className="max-w-[40ch] text-small">
                      {wanted && `${wanted[0].toUpperCase()}${wanted.slice(1)}, for $${priceOf(minutes)}.`}
                    </p>
                  </div>
                </>
              )}
            </form>
          )}
        </div>
      </div>
    </section>
  );
};

export default BookCall;
