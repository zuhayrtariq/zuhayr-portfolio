import { SiteLink } from "@/components/site/audience";
import Image from "next/image";
import evening from "../../../public/room/evening.webp";

/** The way into the 3D tour, for both looks: the room at sunset as wide as the window, with the words on a card like the ones in the tour. */
const RoomTeaser = () => (
  <section aria-labelledby="room-title" className="relative bg-ink">
    <Image src={evening} alt="Zuhayr’s room in 3D at sunset. Zuhayr works at the desk, and a visitor in a blue jacket stands by the window." sizes="100vw" className="aspect-3/2 w-full object-cover object-right lg:aspect-auto lg:h-[min(55vw,92svh)] lg:object-center" />
    <div className="lg:shell lg:absolute lg:inset-x-0 lg:bottom-0">
      <div className="bg-white px-5 py-10 sm:px-8 lg:w-[31rem] lg:px-9 lg:pt-9 lg:pb-10">
        <h2 id="room-title" className="text-h2">
          Take a tour of my room
        </h2>
        <p className="mt-5 max-w-[42ch]">
          A visitor comes in, tries my products on a laptop, walks through my CV and sees how I use Claude. It runs in your browser, in 3D and with music.
        </p>
        <p className="mt-8">
          <SiteLink href="/room" className="button">
            Open the room
          </SiteLink>
        </p>
      </div>
    </div>
  </section>
);

export default RoomTeaser;
