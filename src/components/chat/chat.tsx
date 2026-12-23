"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useState } from "react";
import portrait from "../../../public/images/zuhayr-tariq.jpg";

const load = () => import("./chat-panel");
const ChatPanel = dynamic(load, { ssr: false });

/** The button that stays in the corner of every page, and the panel it opens. A link to #ask opens it as well. */
const Chat = () => {
  const [open, setOpen] = useState(false);
  // The panel is only downloaded once someone reaches for it.
  const [wanted, setWanted] = useState(false);

  useEffect(() => {
    const read = () => {
      if (location.hash !== "#ask") return;
      history.replaceState(history.state, "", location.pathname + location.search);
      setWanted(true);
      setOpen(true);
    };
    read();
    addEventListener("hashchange", read);
    // Next changes the address without a hashchange event, so clicks on these links are caught here.
    const press = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.<HTMLAnchorElement>('a[href$="#ask"]');
      if (!link || link.pathname !== location.pathname) return;
      event.preventDefault();
      setWanted(true);
      setOpen(true);
    };
    document.addEventListener("click", press, true);
    return () => {
      removeEventListener("hashchange", read);
      document.removeEventListener("click", press, true);
    };
  }, []);

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onPointerEnter={() => void load()}
        onFocus={() => void load()}
        onClick={() => {
          setWanted(true);
          setOpen(!open);
        }}
        className="fixed right-4 bottom-4 z-40 flex min-h-13 items-center gap-3 border border-white/25 bg-ink pr-5 text-small font-semibold text-white transition-[background-color,scale,opacity] duration-200 ease-out hover:bg-blue active:scale-97 aria-expanded:pointer-events-none aria-expanded:opacity-0 sm:right-6 sm:bottom-6"
      >
        <Image src={portrait} alt="" width={52} height={52} className="size-13 object-cover" />
        Ask a question
      </button>
      {wanted && <ChatPanel open={open} onOpenChange={setOpen} />}
    </>
  );
};

export default Chat;
