"use client";

import { useEffect } from "react";

/** For whoever opens the console. */
const ConsoleNote = () => {
  useEffect(() => {
    console.info(
      "%cZuhayr Tariq, full-stack developer%c\nThis site is built with Next.js, React and three.js. The room on the home page is modelled in code, without model files.",
      "font: 400 28px Rakkas, Georgia, serif; color: #3d0a1c; background: #f7b027; padding: 8px 14px",
      "font-size: 13px; line-height: 2"
    );
  }, []);
  return null;
};

export default ConsoleNote;
