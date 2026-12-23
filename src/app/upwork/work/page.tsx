import WorkPage from "@/components/work/work-page";
import { PAGES, pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata(PAGES.work);

export default function Page() {
  return <WorkPage audience="upwork" />;
}
