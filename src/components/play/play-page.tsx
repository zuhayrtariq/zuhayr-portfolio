import PaintPots from "./paint-pots";
import PastDesigns from "./past-designs";
import ShotMaker from "./shot-maker";
import StackGame from "./stack-game";
import ZNamer from "./z-namer";

const PlayPage = () => (
  <main id="main">
    <StackGame />
    <ZNamer />
    <PastDesigns />
    <ShotMaker />
    <PaintPots />
  </main>
);

export default PlayPage;
