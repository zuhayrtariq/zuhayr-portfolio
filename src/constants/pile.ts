/** One laptop in the game on the Play page: a thing Zuhayr has built, and the colours of its lid. */
export interface Lid {
  title: string;
  /** Said when it lands. */
  line: string;
  ground: string;
  text: string;
}

/** Everything in the pile, roughly from the oldest to the newest. */
export const PILE: Lid[] = [
  { title: "Booking site", line: "August 2022. A WordPress site that takes bookings, and my first job on Upwork.", ground: "#ffffff", text: "#3d0a1c" },
  { title: "Gamers Den", line: "Video games, sorted by genre.", ground: "#c3d08b", text: "#3d0a1c" },
  { title: "Nike page", line: "My version of Nike’s front page. I put it at nike-z.", ground: "#ff6b3d", text: "#2a0d02" },
  { title: "Cinemate", line: "Look up a film and see how it’s rated.", ground: "#5b1730", text: "#ffd9a0" },
  { title: "Uniboard", line: "My final-year project. It gave a university’s courses their rooms.", ground: "#0d5742", text: "#ffffff" },
  { title: "Contracts", line: "I built this one at an oil and gas company. It emails people before a contract runs out.", ground: "#f4a0b7", text: "#3d0a1c" },
  { title: "Startup Hub", line: "You post a pitch and strangers vote on it.", ground: "#f7b027", text: "#3d0a1c" },
  { title: "Zee Store", line: "An online shop. There are more names with a Z coming.", ground: "#21444d", text: "#ffffff" },
  { title: "Zee Docs", line: "My copy of Google Docs. Two people can type in it at once.", ground: "#a8cbff", text: "#3d0a1c" },
  { title: "ZeeTube", line: "My copy of YouTube.", ground: "#e11d48", text: "#ffffff" },
  { title: "Ticket Zone", line: "Event tickets, with a queue that moves while you watch it.", ground: "#2458d6", text: "#ffffff" },
  { title: "ZFit", line: "A fitness coach you talk to. It writes your workout and your diet.", ground: "#04141a", text: "#39c8e6" },
  { title: "iPhone page", line: "Apple’s page for the iPhone 15 Pro, rebuilt with the phone in 3D.", ground: "#d9d3c9", text: "#1d1b18" },
  { title: "Analytra", line: "A client’s product. You ask it about your numbers in plain English.", ground: "#3fbcc0", text: "#04262a" },
  { title: "FinSentra", line: "It shows you where your money went.", ground: "#ffffff", text: "#3d0a1c" },
  { title: "TrakLien", line: "The website of a medical billing company in the US.", ground: "#0d5742", text: "#ffffff" },
  { title: "Hypecaster", line: "It makes short video ads, voiceover included.", ground: "#6a2fdc", text: "#ffffff" },
  { title: "Runes", line: "Every card in Riftbound. The app it belongs to has more than 60,000 players.", ground: "#0c0d14", text: "#ffffff" },
  { title: "Yip", line: "48,000 pets looking for a home.", ground: "#ffd3e8", text: "#2a1030" },
  { title: "Starling MX", line: "The one I lead now.", ground: "#e2803a", text: "#1f1109" },
];
