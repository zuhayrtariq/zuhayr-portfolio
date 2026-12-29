import { Pack } from "@/lib/room/pack";
import type { PeopleAbout } from "@/lib/room/people";

let pack: Promise<Pack<PeopleAbout>> | undefined;

/** Zuhayr's figure, the same file as in the tour. It is read once for the room and for the small one below it. */
export const hostPack = () => {
  pack ??= Pack.load<PeopleAbout>("/room/host.bin").catch((error: unknown) => {
    pack = undefined;
    throw error;
  });
  return pack;
};
