import { SiteLink } from "@/components/site/audience";
import type { Stop } from "@/constants/tour";
import Image, { type StaticImageData } from "next/image";
import claude from "../../../public/room/claude.webp";
import clients from "../../../public/room/clients.webp";
import contact from "../../../public/room/contact.webp";
import cv from "../../../public/room/cv.webp";
import welcome from "../../../public/room/welcome.webp";
import work from "../../../public/room/work.webp";

/** One picture for each part of the tour. scripts/room/stills.mjs takes them from the 3D. */
const PICTURES: Record<Stop["id"], { image: StaticImageData; alt: string }> = {
  welcome: { image: welcome, alt: "Zuhayr and a visitor in a blue jacket shake hands. Muezza, a golden Persian cat, sits between them and looks up." },
  work: { image: work, alt: "The visitor sits on Zuhayr’s chair at the desk. The two monitors show one of the products, and Zuhayr stands beside them and points at it." },
  cv: { image: cv, alt: "The visitor, now very small, stands in front of Karachi made of paper. A sign says Lead developer, Starling MX. Muezza looks over the paper like a giant." },
  claude: { image: claude, alt: "Muezza sits on the desk with a paw on the keyboard. On the monitor, Claude Code asks: I’m not sure I understand. Was that Muezza?" },
  clients: { image: clients, alt: "Zuhayr shows the visitor a red poster with their Upwork record: a 100% Job Success Score, Top Rated Plus, 13 reviews. Framed client reviews hang next to it." },
  contact: { image: contact, alt: "Zuhayr, the visitor and Muezza look into the camera for a photo. Zuhayr waves, and their name shines on the wall in Urdu." },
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
