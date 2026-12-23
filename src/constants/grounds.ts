/** The colours a visitor can paint the casual look. The first is its own. Ink text is easy to read on every one. */
export const GROUNDS = [
  { name: "Marigold", ground: "#f7b027", pale: "#ffe5ae" },
  { name: "Pistachio", ground: "#c3d08b", pale: "#e6ebc8" },
  { name: "Pink", ground: "#f59ab4", pale: "#fcd9e0" },
  { name: "Sky", ground: "#a8cbff", pale: "#dbe9ff" },
  { name: "Mint", ground: "#8fd9c0", pale: "#d3f1e6" },
  { name: "Lilac", ground: "#cdb4ee", pale: "#ebe0fa" },
];

export const GROUND_KEY = "paint";

/** Runs in the head, before anything is painted, so a repainted site never flashes its first colour. */
export const GROUND_SCRIPT = `try{var g=JSON.parse(localStorage.getItem("${GROUND_KEY}"));if(g&&/^#[0-9a-f]{6}$/.test(g.ground)&&/^#[0-9a-f]{6}$/.test(g.pale)){var s=document.documentElement.style;s.setProperty("--paint-ground",g.ground);s.setProperty("--paint-pale",g.pale)}}catch(e){}`;
