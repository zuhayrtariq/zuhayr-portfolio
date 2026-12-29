import RoomPage from "@/components/room/room-page";
import { PAGES, pageMetadata, withoutCanonical } from "@/lib/metadata";

export const metadata = withoutCanonical(pageMetadata(PAGES.room));

export default function Page() {
  return <RoomPage audience="upwork" />;
}
