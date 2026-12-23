import { Print, Slab, type SlabColors } from "@/components/slab/slab";
import { SiteLink } from "@/components/site/audience";
import { getCase, type PagedProject } from "@/constants/projects";
import { hostOf } from "@/lib/utils";
import Image from "next/image";
import styles from "./rooms.module.css";

const Links = ({ project }: { project: PagedProject }) => (
  <p className="mt-8 flex flex-wrap gap-x-7 gap-y-3 font-semibold">
    <SiteLink href={`/work/${project.slug}`} className="link">
      Read about {project.title}
    </SiteLink>
    <a href={project.link} target="_blank" rel="noopener noreferrer" className="link">
      Open {hostOf(project.link!)}
    </a>
  </p>
);

const Page = ({ project, className, colors }: { project: PagedProject; className: string; colors: SlabColors }) => (
  <div className={`${styles.scene} ${className}`} aria-hidden="true">
    <div className={styles.camera}>
      <Slab name={hostOf(project.link!)} colors={colors} face={<Print src={project.image!} />} />
    </div>
  </div>
);

const Starling = ({ project }: { project: PagedProject }) => (
  <div className="shell grid items-center gap-y-14 py-20 lg:grid-cols-12 lg:py-10">
    <div className="lg:col-span-5">
      <h3 className="text-h2">Starling MX</h3>
      <p className="mt-6 text-lead">
        Keeps a company’s contracts, pricing and policies in one approved library, and gives them to the AI tools its
        team already uses.
      </p>
      <p className="mt-5 max-w-[46ch]">
        I’m the lead developer. I run engineering on the web app and on the layer that hands each model the documents it
        needs.
      </p>
      <Links project={project} />
    </div>
    <div className="lg:col-span-7">
      <Page
        project={project}
        className={styles.starling}
        colors={{ top: "#171717", south: "#5b2a0d", west: "#3f1c08", spine: "#ffd9b8" }}
      />
    </div>
  </div>
);

const Runes = ({ project }: { project: PagedProject }) => (
  <div className="pb-20 lg:pb-28">
    <div className="relative aspect-square overflow-hidden sm:aspect-[1600/690]">
      <Image
        src={project.image!}
        alt="The front page of runepage.app: a dark blue page with three phones showing cards, a deck and card prices."
        fill
        sizes="(min-width: 640px) 100vw, 235vw"
        quality={75}
        className="origin-[80%_24%] scale-[1.62] object-cover object-[82%_10%] sm:scale-100 sm:object-[50%_23%]"
      />
    </div>
    <div className="shell mt-10 grid gap-x-12 gap-y-6 lg:mt-14 lg:grid-cols-12">
      <h3 className="text-h2 lg:col-span-5">Runes</h3>
      <div className="lg:col-span-7">
        <p className="max-w-[34ch] text-lead">
          The website of a companion app for the card game Riftbound, with more than 60,000 players.
        </p>
        <p className="mt-5 max-w-[60ch]">
          I built the site on my own. Players search more than 1,100 cards by name, cost or keyword and read each other’s
          decks, including ones that placed at tournaments.
        </p>
        <Links project={project} />
      </div>
    </div>
  </div>
);

const Hypecaster = ({ project }: { project: PagedProject }) => (
  <div className="overflow-hidden pt-20 lg:pt-28">
    <div className="shell">
      <h3 className="text-h2">Hypecaster</h3>
      <p className="mt-6 max-w-[30ch] text-h3 leading-[1.3]">
        It writes the script, records the voice, finds the footage and adds the captions. You get a finished video ad.
      </p>
      <p className="mt-5 max-w-[46ch]">I built it in Next.js and TypeScript on Supabase, with OpenAI’s models behind it.</p>
      <Links project={project} />
    </div>
    <Page
      project={project}
      className={styles.hypecaster}
      colors={{ top: "#131519", south: "#2a0d6b", west: "#21085a", spine: "#e4d6ff" }}
    />
  </div>
);

const Analytra = ({ project }: { project: PagedProject }) => (
  <div className="shell grid items-center gap-y-6 py-20 lg:grid-cols-12 lg:py-10">
    <div className="order-last lg:order-first lg:col-span-7">
      <Page
        project={project}
        className={styles.analytra}
        colors={{ top: "#fdfdfd", south: "#0f5d61", west: "#0a474a", spine: "#d9fbfc" }}
      />
    </div>
    <div className="lg:col-span-5">
      <h3 className="text-h2">Analytra</h3>
      <p className="mt-6 text-lead">
        Puts the numbers from a company’s website, ad accounts, CRM and Stripe in one place, and answers questions about
        them in plain English.
      </p>
      <p className="mt-5 max-w-[46ch]">
        I built the assistant, the summary it writes for each dashboard, and reports that export as PDFs with their
        charts.
      </p>
      <Links project={project} />
    </div>
  </div>
);

const ROOMS = { "starling-mx": Starling, runes: Runes, hypecaster: Hypecaster, analytra: Analytra } as const;

const DEFAULT_ORDER = Object.keys(ROOMS) as (keyof typeof ROOMS)[];

interface RoomsProps {
  title?: string;
  intro?: string;
  /** Slugs to show first. */
  order?: string[];
}

/** The four products after Yip, each in its own colours. */
const Rooms = ({
  title = "Four more products you can open",
  intro = "All four are live, so you can try them before you write to me.",
  order = [],
}: RoomsProps) => {
  const slugs = [...DEFAULT_ORDER].sort((a, b) => rank(order, a) - rank(order, b));
  return (
    <section id="work" aria-labelledby="work-title">
      <div className="bg-white">
        <div className="shell grid gap-x-12 gap-y-6 py-20 lg:grid-cols-12 lg:items-end lg:py-28">
          <h2 id="work-title" className="text-h2 lg:col-span-7">
            {title}
          </h2>
          <p className="max-w-[46ch] text-lead lg:col-span-5">{intro}</p>
        </div>
      </div>
      {slugs.map((slug) => {
        const Room = ROOMS[slug];
        const project = getCase(slug)!;
        return (
          <article key={slug} className="overflow-x-clip" style={{ background: project.ground, color: project.text }}>
            <Room project={project} />
          </article>
        );
      })}
    </section>
  );
};

const rank = (order: string[], slug: string) => {
  const place = order.indexOf(slug);
  return place < 0 ? order.length : place;
};

export default Rooms;
