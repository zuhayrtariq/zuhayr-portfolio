"use client";

import Rocker from "@/components/site/rocker";
import Say from "@/components/site/say";
import { billFor, COMMON, EASY, PRICES, QUESTION, type Savings } from "@/lib/ai-bill";
import { useState } from "react";
import styles from "./ai-bill.module.css";

/** How many questions a month the slider stops at. */
const STOPS = [1_000, 2_500, 5_000, 10_000, 25_000, 50_000, 100_000, 250_000, 500_000];

const SAVINGS: { key: keyof Savings; name: string; says: string }[] = [
  {
    key: "remember",
    name: "Store the instructions",
    says: `Every question carries the same rules and documents. Claude can store them, and Opus rereads them for a twentieth of the price.`,
  },
  {
    key: "small",
    name: "Give easy questions to a small model",
    says: `Haiku reads for a fortieth of what Opus charges. Here I count ${EASY} questions in 10 as easy.`,
  },
  {
    key: "written",
    name: "Write the common answers by hand",
    says: `Say ${COMMON} questions in 10 are the ones everybody asks. The suggested questions in my chat work like this, and they cost nothing.`,
  },
];

const whole = new Intl.NumberFormat("en-US");
const cents = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
/** In a sentence, a large amount is easier to read without its cents. */
const about = (amount: number) => (amount >= 100 ? `$${whole.format(Math.round(amount))}` : cents.format(amount));

const Line = ({ name, amount }: { name: string; amount: string }) => (
  <div className={styles.line}>
    <dt>{name}</dt>
    <dd>{amount}</dd>
  </div>
);

/** What an AI feature costs to run, as a till receipt, and three switches that bring it down. */
const AiBill = () => {
  const [stop, setStop] = useState(5);
  const [savings, setSavings] = useState<Savings>({ remember: true, small: false, written: false });
  const count = STOPS[stop];
  const full = billFor(count, { remember: false, small: false, written: false });
  const bill = billFor(count, savings);
  const left = bill.total / full.total;

  return (
    <section id="ai-bill" aria-labelledby="bill-title" className="bg-second">
      <div className="shell grid gap-x-16 gap-y-12 py-20 lg:grid-cols-12 lg:py-32">
        <div className="lg:col-span-7">
          <h2 id="bill-title" className="max-w-[13ch] text-h2">
            <Say casual="I keep the AI bill small" professional="Keeping AI costs down" />
          </h2>
          <p className="mt-7 max-w-[40ch] text-lead">
            If your product has Claude in it, you pay for every word it reads and every word it writes. How it’s built
            decides how many that is. Try it.
          </p>

          <div className="mt-10 max-w-xl">
            <label htmlFor="bill-count" className="font-semibold">
              {whole.format(count)} questions a month
            </label>
            <input
              id="bill-count"
              type="range"
              min={0}
              max={STOPS.length - 1}
              step={1}
              value={stop}
              aria-valuetext={`${whole.format(count)} questions a month`}
              onChange={(event) => setStop(Number(event.target.value))}
              className={styles.range}
            />
          </div>

          <div className="mt-6 grid max-w-xl gap-1">
            {SAVINGS.map(({ key, name, says }) => (
              <Rocker
                key={key}
                on={savings[key]}
                onSwitch={(on) => setSavings({ ...savings, [key]: on })}
                aria-describedby={`bill-${key}`}
                aria-label={name}
                className="group -mx-3 flex items-start gap-5 px-3 py-3 text-left transition-colors duration-150 ease-out hover:bg-white/35"
              >
                <span className="block">
                  <span className="block font-semibold">{name}</span>
                  <span id={`bill-${key}`} className="mt-0.5 block text-small">
                    {says}
                  </span>
                </span>
              </Rocker>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 lg:self-center">
          <div className={`${styles.receipt} casual:lg:rotate-1`}>
            <p className="font-display text-h3">One month of Claude</p>
            <hr className={styles.rule} />
            <dl className="grid gap-2">
              <Line name="Questions" amount={whole.format(count)} />
              <Line name="Answered by a model" amount={whole.format(bill.answered)} />
            </dl>
            <hr className={styles.rule} />
            <dl className="grid gap-2">
              <Line name="Reading the instructions" amount={cents.format(bill.instructions)} />
              <Line name="Reading the questions" amount={cents.format(bill.questions)} />
              <Line name="Writing the answers" amount={cents.format(bill.answers)} />
            </dl>
            <hr className={styles.rule} />
            <dl aria-live="polite" className={`${styles.line} font-display text-h2`}>
              <dt className="text-h3">Total</dt>
              <dd>{cents.format(bill.total)}</dd>
            </dl>
            <div aria-hidden="true" className={`${styles.left} mt-5`}>
              <span style={{ width: `${left * 100}%` }} />
            </div>
            <p className="mt-3">
              {left > 0.995
                ? "That’s with every switch off."
                : `With every switch off it’s ${about(full.total)}, so this saves ${Math.round((1 - left) * 100)}%.`}
            </p>
            <p className="mt-6 text-small text-muted">
              An example, and yours will differ. Each question brings {whole.format(QUESTION.instructions)} tokens of
              instructions and {whole.format(QUESTION.asked)} of its own, and gets {QUESTION.answered} back.{" "}
              {PRICES.large.name} and {PRICES.small.name.replace("Claude ", "")} at{" "}
              <a href={PRICES.source} target="_blank" rel="noopener noreferrer" className="link">
                Anthropic’s prices
              </a>{" "}
              in {PRICES.checked}.
            </p>
          </div>
        </div>

        <p className="max-w-[52ch] lg:col-span-12">
          Already have a bill that’s too big?{" "}
          <a href="#call" className="link font-semibold">
            Book a call and we’ll go through it
          </a>
          .
        </p>
      </div>
    </section>
  );
};

export default AiBill;
