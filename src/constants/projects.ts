export interface Project {
  title: string;
  /** Present when the project has its own page at /work/[slug]. */
  slug?: string;
  /** What it is, in a few words, in the middle of a sentence: "a pet adoption platform". */
  kind: string;
  /** The title in search results, where the name and the kind together are too long for it. */
  searchTitle?: string;
  /** One or two sentences, for lists and search results. */
  summary: string;
  /** Zuhayr's part in it, when that was more than being one of its developers. */
  role?: string;
  year?: string;
  link?: string;
  github?: string;
  /** The paragraphs of its page: what the product does, then what Zuhayr built. */
  about?: string;
  built?: string;
  /** What a client with a similar project can expect from Zuhayr, as a sentence or two on its page. */
  forYou?: string;
  /** What it is made with, as it reads after "Made with". */
  tools?: string[];
  /** A 1600 by 1000 screenshot of the live product. */
  image?: string;
  /** The whole front page, from top to bottom. */
  page?: { src: string; width: number; height: number };
  /** The product's own colours: the ground its page and its part of the home page stand on, and the text on it. */
  ground?: string;
  text?: string;
}

export const PROJECTS: Project[] = [
  {
    title: "Starling MX",
    slug: "starling-mx",
    kind: "a knowledge platform for companies",
    summary:
      "Keeps a company’s approved knowledge in one library and gives it to the AI tools its team already uses. I’m the lead developer.",
    role: "Lead developer",
    year: "2026",
    link: "https://www.starlingmx.com",
    about:
      "Starling MX keeps a company’s approved knowledge, such as its contracts, pricing and policies, in one library that the company owns. The AI tools its people use then answer from that library. When two documents disagree, Starling flags the conflict and drafts a fix for someone to accept or discard.",
    built:
      "As lead developer, I run engineering on the Next.js web app, the live demos that visitors can try, and the layer that hands each model the documents it needs. I also set the technical direction for the team.",
    forYou:
      "If your team needs AI answers it can rely on, I can tie each one to a document your company has approved. I can also lead the engineers who build it.",
    tools: ["Next.js", "TypeScript", "Supabase", "Pinecone", "OpenAI", "Vercel AI SDK", "Tailwind CSS"],
    image: "/work/starling-mx.jpg",
    page: { src: "/work/starling-mx-long.webp", width: 1280, height: 3022 },
    ground: "#e2803a",
    text: "#1f1109",
  },
  {
    title: "Runes",
    slug: "runes",
    kind: "the website of a card game app",
    summary:
      "The website for Runes, a companion app for the Riftbound card game with more than 60,000 players. I built it on my own, including a searchable database of every card.",
    role: "Sole web developer",
    link: "https://www.runepage.app",
    about:
      "Runes is a companion app for Riftbound, the League of Legends trading card game. More than 60,000 players use it to track their collection, build decks and keep score at the table. It is rated 4.8 out of 5 from over 1,000 reviews on the App Store and Google Play.",
    built:
      "I built its website, runepage.app, on my own for the client. Players can search every Riftbound card, more than 1,100 of them, and filter by domain, type, set, rarity, cost and keyword. They can also browse decks shared by other players, including lists that placed at regional and national tournaments. The site reads its cards from the app’s own API and runs on Vercel.",
    forYou:
      "If your customers need to search a large amount of data, I can make that fast and simple. I can also take a whole website from first plan to launch on my own.",
    tools: ["Next.js", "Tailwind CSS", "Vercel"],
    image: "/work/runes.jpg",
    page: { src: "/work/runes-long.webp", width: 1280, height: 2568 },
    ground: "#0c0d14",
    text: "#ffffff",
  },
  {
    title: "Analytra",
    slug: "analytra",
    kind: "an analytics product for marketing teams",
    summary:
      "Brings the numbers from a company’s website, ad accounts, CRM and Stripe into one place. I built the assistant that answers questions about them in plain English.",
    link: "https://analytra.io",
    about:
      "Analytra combines numbers that marketing teams usually keep in separate tools: the website, ad accounts, CRM, social media and Stripe. You ask a question in plain English, and it answers from your own data.",
    built:
      "I built the assistant that answers those questions, the summaries it writes for each dashboard, and the reports, which teams can edit together and export as PDFs with their charts.",
    forYou:
      "If your numbers are spread across several tools, I can bring them together and let your team ask questions without technical help.",
    tools: ["Next.js", "TypeScript", "Supabase", "Snowflake", "OpenAI", "Vercel AI SDK"],
    image: "/work/analytra.jpg",
    page: { src: "/work/analytra-long.webp", width: 1280, height: 3022 },
    ground: "#3fbcc0",
    text: "#04262a",
  },
  {
    title: "Hypecaster",
    slug: "hypecaster",
    kind: "a tool that makes short video ads",
    summary:
      "Makes short video ads from start to finish: it writes the script, records the voiceover, finds the footage and adds the captions.",
    link: "https://hypecaster.ai",
    about:
      "Hypecaster makes short video ads. It writes the script, records a natural voiceover, matches it with footage and adds the captions, so you end up with a finished video.",
    built: "I built it with Next.js, TypeScript and Supabase, using Clerk for sign-in and OpenAI’s models for the AI.",
    forYou:
      "If your product needs several AI models to work together, I can combine them into one process that your customers run themselves.",
    tools: ["Next.js", "TypeScript", "Supabase", "Clerk", "OpenAI", "Tailwind CSS"],
    image: "/work/hypecaster.jpg",
    page: { src: "/work/hypecaster-long.webp", width: 1280, height: 3022 },
    ground: "#6a2fdc",
    text: "#ffffff",
  },
  {
    title: "Yip",
    slug: "yip",
    kind: "a pet adoption platform",
    summary:
      "A pet adoption platform with more than 48,000 listings. People describe the pet they want in their own words, and Yip ranks the listings by how well they fit. I built all of it on my own.",
    role: "Sole developer",
    year: "2026",
    link: "https://www.getyip.app",
    about:
      "Yip helps people adopt a pet without scrolling through thousands of profiles. You describe the animal you want in your own words, such as “playful dog good with kids”, or answer a few questions about how you live, and Yip ranks the listings by how well they fit. You can save favourites, message the shelter and apply, all in one place.",
    built:
      "I built all of it on my own. The website is a Next.js app, backed by a separate API on Google Cloud Run. Clerk handles sign-in with Apple, Google or email. Adopters and shelters message each other inside Yip, Mapbox shows what is nearby, and the listings come from shelters’ own data feeds. Sentry alerts me to any errors.",
    forYou:
      "If you have an idea but no team, I can build the whole product: the interface, the API, the data feeds, the hosting and the error monitoring.",
    tools: ["Next.js", "TypeScript", "Clerk", "Google Cloud Run", "Mapbox", "Sentry", "Tailwind CSS"],
    image: "/work/yip.jpg",
    page: { src: "/work/yip-long.webp", width: 1280, height: 3022 },
    ground: "#ffe5f2",
    text: "#2a1030",
  },
  {
    title: "Contract monitoring dashboard",
    slug: "contract-monitoring",
    kind: "an internal tool for an oil and gas company",
    searchTitle: "Contract monitoring dashboard for oil and gas",
    summary:
      "Cut missed contract deadlines at an oil and gas company from about 20% to nearly zero. It tracks every active contract and emails the person responsible before a date passes.",
    link: "https://zee-contracts-dashboard.vercel.app/",
    github: "https://github.com/zuhayrtariq/contract-tool-client",
    about:
      "This dashboard tracks every active contract at Prime International Oil and Gas. It takes the data from SAP, shows the status of each contract, opens its PDF in one click and emails the person responsible before a date passes. Missed call-offs and expiries fell from about 20% to nearly zero.",
    built: "I designed and built it while working there, with React, a NestJS API and a SQL Server database.",
    forYou:
      "If your staff track dates or documents by hand, I can build a tool that does it for them. I start by learning how your business works, and I judge the tool by its results.",
    tools: ["React", "NestJS", "TypeScript", "SQL Server", "TypeORM", "Nodemailer"],
    ground: "#c3d08b",
    text: "#14213d",
  },
  {
    title: "The Ticket Zone",
    slug: "the-ticket-zone",
    kind: "an event ticketing site",
    summary: "Sells event tickets with live queues, waiting lists and automatic refunds, and pays sellers through Stripe Connect.",
    link: "https://the-ticket-zone.vercel.app",
    github: "https://github.com/zuhayrtariq/the-ticket-zone",
    about:
      "The Ticket Zone sells tickets for events. Buyers queue in real time and can join a waiting list when an event is full. Refunds are automatic, and sellers are paid through Stripe Connect.",
    built:
      "I built it with Next.js and Convex, which updates every open screen as tickets sell. Clerk handles sign-in, and a rate limit on Upstash stops any single buyer from flooding the queue.",
    forYou:
      "If many customers will be buying from you at once, I can plan the queues, limits, payments and refunds before your first sale.",
    tools: ["Next.js", "TypeScript", "Convex", "Stripe Connect", "Clerk", "Upstash", "Tailwind CSS"],
    image: "/work/the-ticket-zone.jpg",
    ground: "#2458d6",
    text: "#ffffff",
  },
  {
    title: "ZFit",
    slug: "zfit-ai",
    kind: "a fitness coach you talk to",
    summary: "A fitness coach you talk to. Tell it your goals and injuries, and it writes your workout and diet plan.",
    link: "https://zfit-ai.vercel.app",
    github: "https://github.com/zuhayrtariq/zfit-ai",
    about:
      "ZFit is a fitness coach you talk to. You tell it about your goals, injuries and preferences, and it turns the conversation into a workout plan and a diet plan.",
    built: "I built it with Next.js and Convex. Vapi handles the voice call, and Gemini writes the plans.",
    forYou: "If your customers would rather talk than type, I can turn a voice call into a written result, as ZFit does with its plans.",
    tools: ["Next.js", "TypeScript", "Convex", "Clerk", "Vapi", "Gemini", "Tailwind CSS"],
    image: "/work/zfit-ai.jpg",
    page: { src: "/work/zfit-ai-long.webp", width: 1280, height: 2228 },
    ground: "#04141a",
    text: "#ffffff",
  },
  {
    title: "TrakLien",
    kind: "a company website",
    summary:
      "The website of a US company that handles medical billing and liens for personal injury and workers’ compensation providers.",
    link: "https://traklienwc.com",
  },
  {
    title: "ZeeTube",
    kind: "a video site",
    summary: "A working video platform modelled on YouTube, built with tRPC, Drizzle and Upstash.",
    link: "https://zee-tube.vercel.app/",
    github: "https://github.com/zuhayrtariq/youtube-clone",
  },
  {
    title: "Zee Docs",
    kind: "a document editor",
    summary: "A document editor that several people can type in at once, built on Liveblocks.",
    link: "https://zeedocs.vercel.app",
    github: "https://github.com/zuhayrtariq/zee-docs",
  },
  {
    title: "Startup Hub",
    kind: "a pitch site",
    summary: "A site where founders post a pitch and vote on others.",
    link: "https://startuphubb.vercel.app",
    github: "https://github.com/zuhayrtariq/startup-hub",
  },
  {
    title: "Uniboard",
    kind: "a university management system",
    summary:
      "My final-year project: a system that lets students, teachers and administrators handle a university’s everyday tasks, built with Node.js and MySQL.",
    github: "https://github.com/zuhayrtariq/FYP",
  },
];

export type PagedProject = Project & Required<Pick<Project, "slug" | "about" | "built" | "forYou" | "tools" | "ground" | "text">>;

/** The projects with a page of their own. */
export const CASES = PROJECTS.filter((project): project is PagedProject => Boolean(project.slug));
/** Everything listed by a line and a link. */
export const OTHERS = PROJECTS.filter((project) => !project.slug);

export const getCase = (slug: string) => CASES.find((project) => project.slug === slug);
