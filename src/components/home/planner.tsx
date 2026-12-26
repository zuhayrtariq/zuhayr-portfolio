"use client";

import { KINDS, NEEDS, TIMES, type Picks } from "@/lib/brief";
import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";

const QUESTIONS = [
  { key: "kind", question: "What kind of project is it?", options: KINDS, multiple: false },
  { key: "needs", question: "What does it need?", options: NEEDS, multiple: true },
  { key: "time", question: "When would you like to start?", options: TIMES, multiple: false },
] as const;

/** Three questions to answer by pressing. The answers write the message for the visitor. */
const Planner = ({ picks, onChange }: { picks: Picks; onChange: (picks: Picks) => void }) => (
  <div className="grid gap-7">
    {QUESTIONS.map(({ key, question, options, multiple }) => (
      <div key={key}>
        <h3 id={`planner-${key}`} className="font-sans font-semibold tracking-normal">
          {question}
        </h3>
        <ToggleGroup
          aria-labelledby={`planner-${key}`}
          multiple={multiple}
          value={picks[key]}
          onValueChange={(value) => onChange({ ...picks, [key]: value })}
          className="mt-3 flex flex-wrap gap-2"
        >
          {options.map(({ value, label }) => (
            <Toggle
              key={value}
              value={value}
              className="group inline-flex min-h-12 items-center border border-ground/60 px-4 text-small transition-[background-color,color,scale] duration-150 ease-out hover:bg-white/12 focus-visible:outline-ground active:scale-97 data-pressed:border-ground data-pressed:bg-ground data-pressed:text-ink"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                className="hidden h-4 w-4 fill-none stroke-current stroke-[2.5] group-data-pressed:mr-2 group-data-pressed:block"
              >
                <path d="M2.5 8.5 6.3 12 13.5 4" />
              </svg>
              {label}
            </Toggle>
          ))}
        </ToggleGroup>
      </div>
    ))}
  </div>
);

export default Planner;
