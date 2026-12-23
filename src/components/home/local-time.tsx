"use client";

import { aheadOf, hourThere, timeThere } from "@/lib/islamabad";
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

/** The time in Islamabad, for the map. */
export const Clock = () => {
  const now = useNow();
  return <>{now ? `Now, where it’s ${timeThere(now)}` : "Now"}</>;
};

/** What time it is for Zuhayr, how far that is from the visitor, and when to expect an answer. */
const LocalTime = () => {
  const now = useNow();
  if (!now) return <>I’m in Islamabad, at UTC+5. I usually reply the same day.</>;
  return (
    <>
      It’s {timeThere(now)} here in Islamabad, {aheadOf(now)}.{" "}
      {hourThere(now) < 8 ? "I’ll probably reply in the morning." : "I usually reply the same day."}
    </>
  );
};

export default LocalTime;
