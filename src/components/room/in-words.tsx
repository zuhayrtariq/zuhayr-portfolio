import { SiteLink } from "@/components/site/audience";
import type { Stop } from "@/constants/tour";
import Image, { type StaticImageData } from "next/image";
import claude from "../../../public/room/claude.webp";
import clients from "../../../public/room/clients.webp";
import contact from "../../../public/room/contact.webp";
import cv from "../../../public/room/cv.webp";
import welcome from "../../../public/room/welcome.webp";
import why from "../../../public/room/why.webp";
import work from "../../../public/room/work.webp";

/** One picture for each part of the tour. scripts/room/stills.mjs takes them from the 3D. */
const PICTURES: Record<Stop["id"], { image: StaticImageData; alt: string }> = {
  welcome: { image: welcome, alt: "A visitor in a blue jacket comes in through a pink door. The room has orange and green walls, a floor lamp and a record player." },
  work: { image: work, alt: "The visitor sits at the window with a laptop on their lap." },
  why: { image: why, alt: "The visitor reads a book with the title I research before I build. It is one of six, and each is about one strength." },
  cv: { image: cv, alt: "The visitor, now very small, stands between towers and signs made of paper. One sign says Top Rated Plus, 100% Job Success." },
  claude: { image: claude, alt: "Over Zuhayr’s shoulder: two monitors at night, with Claude Code on one and the dashboard that it is changing on the other." },
  clients: { image: clients, alt: "The visitor looks at a wall with framed client reviews and a chart of the contracts since April 2025." },
  contact: { image: contact, alt: "The visitor and Zuhayr shake hands." },
};

/** The whole tour to read: for search engines, for people who would rather read, and for browsers without 3D. */
const InWords = ({ stops }: { stops: Stop[] }) => (
  <section id="words" aria-labelledby="words-title" className="bg-white">
    <div className="shell py-20 lg:py-32">
      <h2 id="words-title" className="max-w-[16ch] text-h2">
        The tour in pictures and words
      </h2>
      {stops.map(({ id, name, beats }) => {
        const { image, alt } = PICTURES[id];
        return (
          <section key={id} aria-labelledby={`words-${id}`} className="mt-14 grid gap-x-12 gap-y-7 border-t border-ink/25 pt-10 lg:mt-20 lg:grid-cols-12">
            <div className="self-start lg:sticky lg:top-24 lg:col-span-5">
              <h3 id={`words-${id}`} className="text-h3">
                {name}
              </h3>
              <Image src={image} alt={alt} sizes="(min-width: 1024px) 40vw, 92vw" className="mt-5 h-auto w-full" />
            </div>
            <div className="grid content-start gap-9 lg:col-span-7">
              {beats.map(({ title, text, quote, link }) => (
                <div key={title} className="max-w-[38rem]">
                  <h4 className="font-bold">{title}</h4>
                  {text && <p className="mt-2">{text}</p>}
                  {quote && (
                    <blockquote className="mt-2">
                      <p>“{quote.text}”</p>
                      <footer className="mt-2 text-small text-muted">{quote.from}</footer>
                    </blockquote>
                  )}
                  {link && (
                    <p className="mt-2">
                      {link.href.startsWith("http") || link.href.endsWith(".pdf") ? (
                        <a href={link.href} target="_blank" rel="noopener noreferrer" className="link font-semibold">
                          {link.name}
                        </a>
                      ) : (
                        <SiteLink href={link.href} className="link font-semibold">
                          {link.name}
                        </SiteLink>
                      )}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  </section>
);

export default InWords;
