/** The colours a visitor can paint the site. The first is its own. Ink text is easy to read on every one. */
export const GROUNDS = [
  { name: "Sky", sky: "#a8cbff", haze: "#dbe9ff" },
  { name: "Butter", sky: "#ffd966", haze: "#fff1c4" },
  { name: "Peach", sky: "#ffb59a", haze: "#ffe3d8" },
  { name: "Mint", sky: "#9fe0bf", haze: "#d9f4e6" },
  { name: "Lilac", sky: "#cdb9ff", haze: "#ebe3ff" },
  { name: "Fog", sky: "#d3d8e2", haze: "#edeff4" },
];

export const GROUND_KEY = "ground";

/** Runs in the head, before anything is painted, so a repainted site never flashes its first colour. */
export const GROUND_SCRIPT = `try{var g=JSON.parse(localStorage.getItem("${GROUND_KEY}"));if(g&&/^#[0-9a-f]{6}$/.test(g.sky)&&/^#[0-9a-f]{6}$/.test(g.haze)){var s=document.documentElement.style;s.setProperty("--color-sky",g.sky);s.setProperty("--color-haze",g.haze)}}catch(e){}`;
