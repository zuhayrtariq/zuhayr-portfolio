import RoomPage from "@/components/room/room-page";
import { PAGES, pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata(PAGES.room);

export default function Page() {
  return <RoomPage audience="upwork" />;
}
