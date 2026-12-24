/** Where a visitor's picture can go. `screen` is its place in the desk's list of screens, and -1 is all of them. */
export const VIEWS = [
  { value: "monitor", label: "On a monitor", screen: 1 },
  { value: "laptop", label: "On a laptop", screen: 2 },
  { value: "desk", label: "On all five screens", screen: -1 },
] as const;

export type View = (typeof VIEWS)[number]["value"];
