import RoomPage from "@/components/room/room-page";
import JsonLd from "@/components/site/json-ld";
import { PAGES, pageMetadata } from "@/lib/metadata";
import { roomSchema } from "@/lib/structured-data";

export const metadata = pageMetadata({ ...PAGES.room, hasOwnImage: true });

export default function Page() {
  return (
    <>
      <JsonLd data={roomSchema} />
      <RoomPage audience="direct" />
    </>
  );
}
