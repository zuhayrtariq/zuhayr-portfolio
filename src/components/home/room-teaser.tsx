import { SiteLink } from "@/components/site/audience";
import { LENGTH, tourFor, type StopId } from "@/constants/tour";
import { secondsOf } from "@/constants/trailer";
import RoomPreview from "./room-preview";
import styles from "./room-preview.module.css";

/** What a client finds in each part of the tour. */
const SAYS: Record<StopId, string> = {
  welcome: "Come in and meet Muezza, my cat",
  work: "Five live products, seen from my own chair",
  claude: "A plan first, small steps, and a review of every change",
  cv: "A city made of paper that you walk through",
  clients: "Reviews from Upwork, framed on the wall",
  contact: "A game with Muezza, a group photo, and your project",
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
      Come in and try my chair, walk through my CV and see what clients say. The tour takes about {LENGTH}, and then the room is yours to
      explore.
    </p>
    <p className="mt-7">
      <SiteLink href="/room" className="button">
        Take the 3D tour
      </SiteLink>
    </p>
  </RoomPreview>
);

export default RoomTeaser;
