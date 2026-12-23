"use client";

import { useEffect } from "react";

/** For whoever opens the console. */
const ConsoleNote = () => {
  useEffect(() => {
    console.log(
      "%cYou’re looking under the desk.%c\nIt’s Next.js, React and three.js. Everything on top was modelled in code, down to the pen on the notebook.",
      "font: 400 28px Rakkas, Georgia, serif; color: #3d0a1c; background: #f7b027; padding: 8px 14px",
      "font-size: 13px; line-height: 2"
    );
  }, []);
  return null;
};

export default ConsoleNote;
