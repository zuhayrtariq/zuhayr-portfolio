import { SiteLink } from "@/components/site/audience";
import { LENGTH, tourFor } from "@/constants/tour";
import { secondsOf } from "@/constants/trailer";
import RoomPreview from "./room-preview";
import styles from "./room-preview.module.css";

/** The parts of the tour, each with the seconds of the film that show it. */
const PARTS = tourFor("direct").map(({ id, name }) => ({ id, name, ...secondsOf(id) }));

/** The way into the 3D tour, for both looks: a silent film of it as wide as the window, and under it a link to each of its parts. */
const RoomTeaser = () => (
  <RoomPreview parts={PARTS}>
    <h2 id="tour-title" className={styles.title}>
      Come and look around my&nbsp;room
    </h2>
    <p className="mt-4">
      It’s in 3D, with my own chair, the view over Karachi and my cat Muezza. I’ll show you around, which takes about {LENGTH}.
    </p>
    <p className="mt-7">
      <SiteLink href="/room" className="button">
        Take the 3D tour
      </SiteLink>
    </p>
  </RoomPreview>
);

export default RoomTeaser;
