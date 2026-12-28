"use client";

import { SITE } from "@/constants/site";
import { briefOf, NO_PICKS } from "@/lib/brief";
import { useState } from "react";
import LocalTime from "./local-time";
import Planner from "./planner";

/** The end of the page for a client from Upwork, who may only be sent back there. */
const ContactUpwork = () => {
  const [picks, setPicks] = useState(NO_PICKS);
  const [copied, setCopied] = useState(false);
  const brief = briefOf(picks);

  const copy = async () => {
    await navigator.clipboard.writeText(brief);
    setCopied(true);
  };

  return (
    <section id="contact" aria-labelledby="contact-title" className="bg-ink text-white">
      <div className="shell grid gap-x-16 gap-y-14 py-16 lg:grid-cols-12 lg:py-24">
        <div className="lg:col-span-5">
          <h2 id="contact-title" className="text-h2">
            What do you need built?
          </h2>
          <p className="mt-7 max-w-[38ch] text-lead">
            Reply to my proposal, or message me from my profile. You’ll get a written plan with a price and dates. Once you approve it, I build an early version for you to try. After launch, I fix bugs in my work free for 30 days.
          </p>
          <p className="mt-5 max-w-[42ch] text-ground">
            <LocalTime />
          </p>
        </div>
        <div className="lg:col-span-7">
          <Planner
            picks={picks}
            onChange={(next) => {
              setPicks(next);
              setCopied(false);
            }}
          />
          <p aria-live="polite" className="mt-9 min-h-24 max-w-[52ch] text-lead">
            {brief || "Select what applies, and the first lines of your message appear here."}
          </p>
          <p className="mt-7 flex flex-wrap items-center gap-x-7 gap-y-4">
            <a
              href={SITE.upwork}
              target="_blank"
              rel="noopener noreferrer"
              className="button [--button-hover:var(--color-white)] [--button-text:var(--color-ink)] [--button:var(--color-ground)]"
            >
              Message me on Upwork
            </a>
            {brief && (
              <button type="button" onClick={() => void copy()} className="link py-3 font-semibold">
                {copied ? "Copied. Paste it there" : "Copy this message"}
              </button>
            )}
          </p>
        </div>
      </div>
    </section>
  );
};

export default ContactUpwork;
