import PlayPage from "@/components/play/play-page";
import { PAGES, pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata(PAGES.play);

export default function Page() {
  return <PlayPage />;
}
