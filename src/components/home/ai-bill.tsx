"use client";

import Bill from "@/components/plain/bill";
import Rocker from "@/components/site/rocker";
import { about, billFor, cents, PRICES, QUESTION, SAVINGS, STOPS, whole, type Savings } from "@/lib/ai-bill";
import { useState } from "react";
import styles from "./ai-bill.module.css";

const Line = ({ name, amount }: { name: string; amount: string }) => (
  <div className={styles.line}>
    <dt>{name}</dt>
    <dd>{amount}</dd>
  </div>
);

/** What an AI feature costs to run, as a till receipt, and three switches that bring it down. The professional look draws it as a bar. */
const AiBill = () => {
  const [stop, setStop] = useState(5);
  const [savings, setSavings] = useState<Savings>({ remember: true, small: false, written: false });
  const count = STOPS[stop];
  const full = billFor(count, { remember: false, small: false, written: false });
  const bill = billFor(count, savings);
  const left = bill.total / full.total;

  return (
    <section id="ai-bill" data-part="bill" aria-label="What an AI feature costs to run" className="bg-second professional:bg-pale">
      <Bill stop={stop} onStop={setStop} savings={savings} onSavings={setSavings} bill={bill} full={full} />
      <div data-only="casual" className="shell grid gap-x-16 gap-y-12 py-20 lg:grid-cols-12 lg:py-32">
        <div className="lg:col-span-7">
          <h2 className="max-w-[15ch] text-h2">Know what your AI will cost before I build it</h2>
          <p className="mt-7 max-w-[40ch] text-lead">
            An AI feature costs money every time somebody uses it, and the way it is built decides how much. Move the slider, then
            switch on each saving to see what it takes off the bill.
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
          <div className={`${styles.receipt} lg:rotate-1`}>
            <p className="font-display text-h3">One month of Claude usage</p>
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
                ? "This is the cost with every saving switched off."
                : `Without these savings it is ${about(full.total)}, so this setup costs ${Math.round((1 - left) * 100)}% less.`}
            </p>
            <p className="mt-6 text-small text-muted">
              This is an example, and your numbers will differ. Each question brings {whole.format(QUESTION.instructions)} tokens of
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
          Is your current AI bill too high?{" "}
          <a href="#call" className="link font-semibold">
            Book a call and we’ll review it
          </a>
          .
        </p>
      </div>
    </section>
  );
};

export default AiBill;
