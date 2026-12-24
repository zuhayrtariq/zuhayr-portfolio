import { readingTime, tourFor } from "@/constants/tour";
import type { Audience } from "@/lib/audience";
import Invite from "@/components/site/invite";
import InWords from "./in-words";
import Tour from "./tour";

/** The room to walk through in 3D, and the same tour to read under it. */
const RoomPage = ({ audience }: { audience: Audience }) => {
  const stops = tourFor(audience);
  const minutes = Math.round(stops.flatMap(({ beats }) => beats).reduce((sum, beat) => sum + readingTime(beat), 0) / 60);

  return (
    <main id="main">
      <Tour stops={stops}>
        <h1 className="text-h1">Walk through my work in&nbsp;3D</h1>
        <p className="mt-6 max-w-[30ch] text-lead">
          See what I build and how I work, in about {minutes} minutes. You follow a visitor who tries five live products, walks through my CV
          and reads what clients say.
        </p>
      </Tour>
      <InWords stops={stops} />
      <Invite audience={audience} title="Would you like something like this for your product?" tour={false}>
        This tour runs in the browser, without an app or a download. Tell me what your customers should see, and I’ll reply with how I would build it.
      </Invite>
    </main>
  );
};

export default RoomPage;
