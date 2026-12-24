import Rocker from "@/components/site/rocker";
import { about, cents, PRICES, QUESTION, SAVINGS, STOPS, whole, type Bill as Amounts, type Savings } from "@/lib/ai-bill";
import type { CSSProperties } from "react";
import styles from "./bill.module.css";

const PARTS: { key: "instructions" | "questions" | "answers"; name: string }[] = [
  { key: "instructions", name: "Reading the instructions" },
  { key: "questions", name: "Reading the questions" },
  { key: "answers", name: "Writing the answers" },
];

interface BillProps {
  stop: number;
  onStop: (stop: number) => void;
  savings: Savings;
  onSavings: (savings: Savings) => void;
  /** What the month costs as it is set, and with every saving off. */
  bill: Amounts;
  full: Amounts;
}

/** The same sums as on the casual receipt, as one bar: the whole of it is the bill with nothing saved. */
const Bill = ({ stop, onStop, savings, onSavings, bill, full }: BillProps) => {
  const count = STOPS[stop];
  const saved = Math.round((1 - bill.total / full.total) * 100);

  return (
    <div data-only="professional" className="shell py-20 lg:py-32">
      <div className="grid gap-x-16 gap-y-10 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-7">
          <h2 className="text-h2">
            Know what your AI will cost before I build it
          </h2>
          <p className="mt-6 max-w-[52ch] text-lead">
            An AI feature costs money every time somebody uses it, and the way it is built decides how much. Move the slider, then switch
            on each saving to see what it takes off the bill.
          </p>
        </div>
        <p aria-live="polite" className="lg:col-span-5 lg:text-right">
          <span className="block font-display text-h1 tabular-nums">{about(bill.total)}</span>
          <span className="mt-1 block">
            a month, {saved > 0 ? `${saved}% less than ${about(full.total)}` : "with nothing done to save"}
          </span>
        </p>
      </div>

      <div aria-hidden="true" className={styles.bar}>
        {PARTS.map(({ key }) => (
          <span key={key} data-part-of-bill={key} style={{ width: `${(bill[key] / full.total) * 100}%` }} />
        ))}
      </div>
      <dl className={styles.parts}>
        {PARTS.map(({ key, name }) => (
          <div key={key} data-part-of-bill={key}>
            <dt>{name}</dt>
            <dd className="font-semibold tabular-nums">{cents.format(bill[key])}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-14 grid gap-x-12 gap-y-9 md:grid-cols-2 xl:grid-cols-4">
        <div>
          <label htmlFor="bill-count-plain" className="font-semibold">
            {whole.format(count)} questions a month
          </label>
          <input
            id="bill-count-plain"
            type="range"
            min={0}
            max={STOPS.length - 1}
            step={1}
            value={stop}
            aria-valuetext={`${whole.format(count)} questions a month`}
            onChange={(event) => onStop(Number(event.target.value))}
            className={styles.range}
            style={{ "--at": stop / (STOPS.length - 1) } as CSSProperties}
          />
        </div>
        {SAVINGS.map(({ key, name, says }) => (
          <Rocker
            key={key}
            on={savings[key]}
            onSwitch={(on) => onSavings({ ...savings, [key]: on })}
            aria-describedby={`plain-bill-${key}`}
            aria-label={name}
            className={styles.saving}
          >
            <span className="block">
              <span className="block font-semibold">{name}</span>
              <span id={`plain-bill-${key}`} className="mt-1 block text-small">
                {says}
              </span>
            </span>
          </Rocker>
        ))}
      </div>

      <p className="mt-12 max-w-[92ch] text-small text-muted">
        Your numbers will differ. Each question here brings {whole.format(QUESTION.instructions)} tokens of instructions and{" "}
        {whole.format(QUESTION.asked)} of its own, and gets {QUESTION.answered} back. {PRICES.large.name} and{" "}
        {PRICES.small.name.replace("Claude ", "")} are at{" "}
        <a href={PRICES.source} target="_blank" rel="noopener noreferrer" className="link">
          Anthropic’s prices
        </a>{" "}
        in {PRICES.checked}. Is your current AI bill too high?{" "}
        <a href="#call" className="link font-semibold text-ink">
          Book a call and we’ll review it
        </a>
        .
      </p>
    </div>
  );
};

export default Bill;
