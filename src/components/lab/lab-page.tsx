import Scene from "@/components/room/scene";
import Invite from "@/components/site/invite";
import type { Audience } from "@/lib/audience";
import evening from "../../../public/room/evening.webp";
import PaintPots from "./paint-pots";
import ShotMaker from "./shot-maker";
import StackGame from "./stack-game";

const LabPage = ({ audience }: { audience: Audience }) => (
  <main id="main">
    <div className="bg-white">
      <div className="shell pt-36 lg:pt-44 professional:lg:pt-40">
        <h1 className="text-h1">Lab</h1>
        <p className="mt-6 max-w-[46ch] text-lead">
          Small things I built to try something out. They all run in your browser.
        </p>
        <h2 className="mt-14 text-h3 lg:mt-20">The largest one has its own page</h2>
        <Scene
          still={evening}
          alt="Zuhayr’s room in 3D at sunset. Zuhayr and a visitor in a blue jacket stand between the window and the desk, and Muezza, a golden Persian cat, sits on the table in front."
          sizes="(min-width: 1024px) 88vw, 92vw"
          className="mt-5"
        >
          Take the 3D tour
        </Scene>
      </div>
    </div>
    <ShotMaker />
    <StackGame />
    <PaintPots />
    <Invite audience={audience} title="Want your product in 3D?" band="bg-second professional:bg-white">
      Tell me what people should see, and I’ll tell you how I’d build it and what it would cost.
    </Invite>
  </main>
);

export default LabPage;
