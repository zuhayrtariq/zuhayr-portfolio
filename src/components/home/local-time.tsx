"use client";

import { aheadOf, hourThere, timeThere } from "@/lib/clock";
import { useEffect, useState } from "react";

/** The moment it is now, or nothing until the page has a clock. */
const useNow = () => {
  const [now, setNow] = useState<Date>();

  useEffect(() => {
    const read = () => setNow(new Date());
    read();
    const timer = setInterval(read, 5_000);
    return () => clearInterval(timer);
  }, []);

  return now;
};

/** The time in Karachi, for the map. */
export const Clock = () => {
  const now = useNow();
  return <>{now ? `Now, ${timeThere(now)}` : "Now"}</>;
};

/** What time it is for Zuhayr, how far that is from the visitor, and when to expect an answer. */
const LocalTime = () => {
  const now = useNow();
  if (!now) return <>I’m in Karachi, at UTC+5. I usually reply the same day.</>;
  return (
    <>
      It is {timeThere(now)} in Karachi, {aheadOf(now)}.{" "}
      {hourThere(now) < 8 ? "I’ll reply in the morning." : "I usually reply the same day."}
    </>
  );
};

export default LocalTime;
