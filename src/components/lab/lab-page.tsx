import { SiteLink } from "@/components/site/audience";
import Invite from "@/components/site/invite";
import type { Audience } from "@/lib/audience";
import PaintPots from "./paint-pots";
import ShotMaker from "./shot-maker";
import StackGame from "./stack-game";

const LabPage = ({ audience }: { audience: Audience }) => (
  <main id="main">
    <div className="bg-white">
      <div className="shell pt-36 lg:pt-44 professional:lg:pt-40">
        <h1 className="text-h1">Lab</h1>
        <p className="mt-6 max-w-[46ch] text-lead">
          I build small things with new technology, so that I know what it can do before I recommend it to a client. You can use all of
          them in your browser.
        </p>
        <p className="mt-5 max-w-[46ch]">
          The largest one has a page of its own:{" "}
          <SiteLink href="/room" className="link font-semibold">
            a tour of my room in 3D
          </SiteLink>
          .
        </p>
      </div>
    </div>
    <ShotMaker />
    <StackGame />
    <PaintPots />
    <Invite audience={audience} title="Would 3D help you show your product?" band="bg-second professional:bg-white">
      Tell me what your customers should see, and I’ll reply with how I would build it and what it would cost.
    </Invite>
  </main>
);

export default LabPage;
