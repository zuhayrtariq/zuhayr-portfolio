import type { ReactNode } from "react";

/** The same thing in the words of each look. Both are on the page, and globals.css shows one of them. */
const Say = ({ casual, professional }: Record<"casual" | "professional", ReactNode>) => (
  <>
    <span data-only="casual">{casual}</span>
    <span data-only="professional">{professional}</span>
  </>
);

export default Say;
