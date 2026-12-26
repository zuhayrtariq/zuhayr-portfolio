"use client";

import { useAudience } from "@/components/site/audience";
import { fileOf } from "@/lib/room/print";
import { useEffect, useRef, useState } from "react";
import styles from "./photo.module.css";

const TITLE = "Zuhayr, Muezza and me";
const NAME = "zuhayr-muezza-and-me.jpg";

/** The photo that a visitor has just taken, to keep or to send to somebody. */
const Photo = ({ print, onClose, onAgain }: { print: HTMLCanvasElement; onClose: () => void; onAgain: () => void }) => {
  const dialog = useRef<HTMLDialogElement>(null);
  const [photo, setPhoto] = useState<{ file: File; href: string; shares: boolean }>();
  const direct = useAudience() === "direct";

  useEffect(() => {
    dialog.current!.showModal();
  }, []);

  useEffect(() => {
    let href = "";
    let gone = false;
    void fileOf(print, NAME).then((file) => {
      if (gone) return;
      href = URL.createObjectURL(file);
      setPhoto({ file, href, shares: Boolean(navigator.canShare?.({ files: [file] })) });
    });
    return () => {
      gone = true;
      URL.revokeObjectURL(href);
    };
  }, [print]);

  const share = () => {
    // Somebody who closes the list of apps again has done nothing wrong.
    if (photo) navigator.share({ files: [photo.file], title: TITLE, ...(direct ? { text: "I visited Zuhayr’s room in 3D: https://www.zuhayrr.com/room" } : {}) }).catch(() => {});
  };

  return (
    <dialog ref={dialog} aria-labelledby="photo-title" className={styles.box} onClose={onClose} onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}>
      <div className={styles.sheet}>
        <h2 id="photo-title" className="sr-only">
          Your photo
        </h2>
        <div className={styles.print}>
          {/* The browser has just made this picture, so there is nothing for the server to make smaller. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {photo && <img src={photo.href} width={1080} height={1350} alt="Zuhayr, Muezza and you under Zuhayr’s name in Urdu. Zuhayr waves at the camera." />}
        </div>
        <p className={styles.hint}>Or hold a finger on the photo to save it.</p>
        <p className={styles.buttons}>
          {photo?.shares && (
            <button type="button" className="button" onClick={share}>
              Share the photo
            </button>
          )}
          <a href={photo?.href} download={NAME} className={photo?.shares ? styles.quiet : "button"}>
            Save the photo
          </a>
          <button type="button" className={styles.quiet} onClick={onAgain}>
            Take another one
          </button>
          <button type="button" className={styles.quiet} onClick={() => dialog.current!.close()}>
            Close
          </button>
        </p>
      </div>
    </dialog>
  );
};

export { TITLE };
export default Photo;
