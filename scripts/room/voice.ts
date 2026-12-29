import { everyLine, nameOf } from "@/lib/room/lines";

/** Every line of the room with the name of its recording, for `voice.mjs`. */
export const lines = everyLine().map((line) => ({ line, name: nameOf(line) }));
