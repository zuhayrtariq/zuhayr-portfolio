"use client";

import { nameFrom } from "@/lib/visitor";
import { useSyncExternalStore } from "react";

const never = () => () => {};

/** The name in the address, for a visitor who came by a link that was written for them. */
export const useVisitorName = () =>
  useSyncExternalStore(
    never,
    () => nameFrom(location.search),
    () => undefined
  );

/** “Hello Sarah.” in front of a sentence, and nothing for everybody else. */
const Hello = ({ className }: { className?: string }) => {
  const name = useVisitorName();
  return name ? <span className={className}>Hello {name}. </span> : null;
};

export default Hello;
