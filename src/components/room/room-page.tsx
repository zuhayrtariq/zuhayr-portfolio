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
        <h1 className="text-h1">Come and look around my&nbsp;room</h1>
        <p className="mt-6 max-w-[30ch] text-lead">
          I’ll show you around, which takes about {LENGTH}. After that you can walk around by yourself and play with my cat, Muezza.
        </p>
      </Tour>
      <InWords stops={stops} />
      <Invite audience={audience} title="Want your product in 3D?">
        The tour runs in the browser, with nothing to install. Tell me what people should see, and I’ll tell you how I’d build it.
      </Invite>
    </main>
  );
};

export default RoomPage;
