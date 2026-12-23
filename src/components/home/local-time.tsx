"use client";

import { useEffect, useState } from "react";

const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi" });

/** What time it is for Zuhayr. Until the page has a clock, it says where that is. */
const LocalTime = () => {
  const [time, setTime] = useState("");

  useEffect(() => {
    const read = () => setTime(clock.format(new Date()));
    read();
    const timer = setInterval(read, 5_000);
    return () => clearInterval(timer);
  }, []);

  return <>{time ? `It’s ${time} here in Islamabad.` : "I’m in Islamabad, at UTC+5."}</>;
};

export default LocalTime;
