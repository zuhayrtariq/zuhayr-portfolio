import { readingTime, tourFor } from "@/constants/tour";
import type { Audience } from "@/lib/audience";
import InWords from "./in-words";
import Tour from "./tour";

/** The room to walk through in 3D, and the same tour to read under it. */
const RoomPage = ({ audience }: { audience: Audience }) => {
  const stops = tourFor(audience);
  const minutes = Math.round(stops.flatMap(({ beats }) => beats).reduce((sum, beat) => sum + readingTime(beat), 0) / 60);

  return (
    <main id="main">
      <Tour stops={stops}>
        <h1 className="text-h1">Take a tour of my room</h1>
        <p className="mt-6 max-w-[30ch] text-lead">
          A visitor comes into the room I work in, tries my products on a laptop, walks through my CV and sees how I use Claude. It takes about {minutes} minutes.
        </p>
      </Tour>
      <InWords stops={stops} />
    </main>
  );
};

export default RoomPage;
