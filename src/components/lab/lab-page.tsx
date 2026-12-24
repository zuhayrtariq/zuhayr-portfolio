import { SiteLink } from "@/components/site/audience";
import PaintPots from "./paint-pots";
import ShotMaker from "./shot-maker";
import StackGame from "./stack-game";

const LabPage = () => (
  <main id="main">
    <div className="bg-white">
      <div className="shell pt-36 lg:pt-44 professional:lg:pt-40">
        <h1 className="text-h1">Lab</h1>
        <p className="mt-6 max-w-[46ch] text-lead">
          I learn a new technology by building something small with it. These run in your browser, and you can use them.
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
  </main>
);

export default LabPage;
