import { SiteLink } from "@/components/site/audience";
import Image from "next/image";
import evening from "../../../public/room/evening.webp";

/** The way into the 3D tour, for both looks: the room at sunset as wide as the window, with the words on a card like the ones in the tour. */
const RoomTeaser = () => (
  <section aria-labelledby="room-title" className="relative bg-ink">
    <Image src={evening} alt="Zuhayr’s room in 3D at sunset. Zuhayr works at the desk, a visitor in a blue jacket stands by the window, and Muezza, a golden Persian cat, sits on the table in front." sizes="100vw" className="aspect-3/2 w-full object-cover object-right lg:aspect-auto lg:h-[min(55vw,92svh)] lg:object-center" />
    <div className="lg:shell lg:absolute lg:inset-x-0 lg:bottom-0">
      <div className="bg-white px-5 py-10 sm:px-8 lg:w-[31rem] lg:px-9 lg:pt-9 lg:pb-10">
        <h2 id="room-title" className="text-h2">
          See my work in a 3D tour
        </h2>
        <p className="mt-5 max-w-[42ch]">
          Follow a visitor through my room as they try five live products, walk through my CV, read what clients say and see how I use Claude. It runs
          in your browser and has its own music.
        </p>
        <p className="mt-8">
          <SiteLink href="/room" className="button">
            Open the 3D tour
          </SiteLink>
        </p>
      </div>
    </div>
  </section>
);

export default RoomTeaser;
