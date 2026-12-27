import { LENGTH, tourFor } from "@/constants/tour";
import type { Audience } from "@/lib/audience";
import Invite from "@/components/site/invite";
import InWords from "./in-words";
import Tour from "./tour";

/** The room to walk through in 3D, and the same tour to read under it. */
const RoomPage = ({ audience }: { audience: Audience }) => {
  const stops = tourFor(audience);

  return (
    <main id="main">
      <Tour stops={stops}>
        <h1 className="text-h1">Walk through my work in&nbsp;3D</h1>
        <p className="mt-6 max-w-[30ch] text-lead">
          Try my chair, walk through my CV and meet Muezza, my cat. The tour takes about {LENGTH}, and then the room is yours to explore.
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
