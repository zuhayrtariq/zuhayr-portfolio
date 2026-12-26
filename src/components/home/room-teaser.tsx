import { SiteLink } from "@/components/site/audience";
import { tourFor, type StopId } from "@/constants/tour";
import { secondsOf } from "@/constants/trailer";
import RoomPreview from "./room-preview";
import styles from "./room-preview.module.css";

/** What a client finds in each part of the tour. */
const SAYS: Record<StopId, string> = {
  welcome: "Who I am and what I do best",
  work: "Five live products, tried out on my laptop",
  why: "Six books, one for each reason",
  cv: "A city made of paper, from university to today",
  claude: "The best models, small steps and a review of every change",
  clients: "My reviews and every contract, on the wall",
  contact: "What you get after your first message",
};

/** The parts of the tour, each with the seconds of the film that show it. */
const PARTS = tourFor("direct").map(({ id, name }) => ({ id, name, says: SAYS[id], ...secondsOf(id) }));

/** The way into the 3D tour, for both looks: a silent film of it as wide as the window, and under it a link to each of its parts. */
const RoomTeaser = () => (
  <RoomPreview parts={PARTS}>
    <h2 id="tour-title" className={styles.title}>
      Walk through my work in&nbsp;3D
    </h2>
    <p className="mt-4">
      I show a visitor around my room, from my work and my CV to what clients say about me. Come along for eight minutes, or start with the
      part that matters most to you.
    </p>
    <p className="mt-7">
      <SiteLink href="/room" className="button">
        Take the 3D tour
      </SiteLink>
    </p>
  </RoomPreview>
);

export default RoomTeaser;
