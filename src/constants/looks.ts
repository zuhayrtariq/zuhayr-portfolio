/** The two looks of the site. src/themes says how they differ in colour and type. */
export type Look = "casual" | "professional";

/** The look of a first visit. A link that ends in ?look=professional opens the other one. */
export const FIRST_LOOK: Look = "casual";

export const LOOK_KEY = "look";

/** Runs in the head, before anything is painted, so the page never shows the wrong look first. The address wins over the last visit. */
export const LOOK_SCRIPT = `try{var l=new URLSearchParams(location.search).get("${LOOK_KEY}")||localStorage.getItem("${LOOK_KEY}");if(/^(casual|professional)$/.test(l)){document.documentElement.dataset.astryxTheme=l;localStorage.setItem("${LOOK_KEY}",l)}}catch(e){}`;
