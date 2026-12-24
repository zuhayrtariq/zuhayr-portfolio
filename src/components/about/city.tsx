import Scene from "@/components/room/scene";
import cv from "../../../public/room/cv.webp";

/** What the words above it say, as the part of the 3D tour that shows it. */
const City = () => (
  <section aria-labelledby="city-title" className="overflow-clip bg-pale">
    <div className="shell grid gap-x-[clamp(2.5rem,5vw,6rem)] gap-y-9 py-20 lg:grid-cols-12 lg:items-center lg:py-28 professional:pt-0 professional:lg:pt-0">
      <div className="lg:col-span-4">
        <h2 id="city-title" className="max-w-[12ch] text-h2">
          My CV as a city made of paper
        </h2>
        <p className="mt-6 max-w-[40ch] text-lead">
          In the 3D tour it folds open on a table, and you walk through it, from the university in Karachi to the clients I work for today.
        </p>
      </div>
      <Scene
        part="cv"
        still={cv}
        alt="A visitor, very small, stands between towers and signs made of paper. One sign says Top Rated Plus, 100% Job Success."
        sizes="(min-width: 1024px) 62vw, 92vw"
        className="lg:col-span-8"
      >
        Walk through my CV in 3D
      </Scene>
    </div>
  </section>
);

export default City;
