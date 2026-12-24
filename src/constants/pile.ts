/** One laptop in the experiment on the Lab page: a thing Zuhayr has built, and the colours of its lid. */
export interface Lid {
  title: string;
  /** Said when it lands. */
  line: string;
  ground: string;
  text: string;
}

/** Everything in the pile, roughly from the oldest to the newest. */
export const PILE: Lid[] = [
  { title: "Booking site", line: "A WordPress booking site, and my first project on Upwork, in August 2022.", ground: "#ffffff", text: "#3d0a1c" },
  { title: "Gamers Den", line: "A catalogue of video games, sorted by genre.", ground: "#c3d08b", text: "#3d0a1c" },
  { title: "Nike page", line: "A practice rebuild of Nike’s front page.", ground: "#ff6b3d", text: "#2a0d02" },
  { title: "Cinemate", line: "Film search with ratings.", ground: "#5b1730", text: "#ffd9a0" },
  { title: "Uniboard", line: "My final-year project, a management system for a university.", ground: "#0d5742", text: "#ffffff" },
  { title: "Contracts", line: "Contract monitoring for an oil and gas company. It sends an email before a deadline passes.", ground: "#f4a0b7", text: "#3d0a1c" },
  { title: "Startup Hub", line: "Founders post a pitch and others vote on it.", ground: "#f7b027", text: "#3d0a1c" },
  { title: "Zee Store", line: "An online shop.", ground: "#21444d", text: "#ffffff" },
  { title: "Zee Docs", line: "A document editor for several people at once.", ground: "#a8cbff", text: "#3d0a1c" },
  { title: "ZeeTube", line: "A working video platform, modelled on YouTube.", ground: "#e11d48", text: "#ffffff" },
  { title: "Ticket Zone", line: "Event tickets with a live queue.", ground: "#2458d6", text: "#ffffff" },
  { title: "ZFit", line: "A voice assistant that writes a workout and diet plan.", ground: "#04141a", text: "#39c8e6" },
  { title: "iPhone page", line: "A practice rebuild of Apple’s iPhone 15 Pro page, with the phone in 3D.", ground: "#d9d3c9", text: "#1d1b18" },
  { title: "Analytra", line: "Analytics for marketing teams that answers questions in plain English.", ground: "#3fbcc0", text: "#04262a" },
  { title: "FinSentra", line: "Personal finance that shows where your money went.", ground: "#ffffff", text: "#3d0a1c" },
  { title: "TrakLien", line: "The website of a US medical billing company.", ground: "#0d5742", text: "#ffffff" },
  { title: "Hypecaster", line: "Short video ads, from script to voiceover.", ground: "#6a2fdc", text: "#ffffff" },
  { title: "Runes", line: "The website of a card game app with more than 60,000 players.", ground: "#0c0d14", text: "#ffffff" },
  { title: "Yip", line: "Pet adoption, with more than 48,000 listings.", ground: "#ffd3e8", text: "#2a1030" },
  { title: "Starling MX", line: "The knowledge platform where I lead engineering.", ground: "#e2803a", text: "#1f1109" },
];
