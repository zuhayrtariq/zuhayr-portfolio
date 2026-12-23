/** The sizes that pages need without loading the 3D, in decimetres. */

export const LAPTOP = { width: 3.12, depth: 2.21, base: 0.11, lid: 0.055 };

/** How much one closed laptop adds to a pile. */
export const LAPTOP_HEIGHT = LAPTOP.base + 0.012 + LAPTOP.lid;
