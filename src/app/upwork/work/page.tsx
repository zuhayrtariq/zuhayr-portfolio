import WorkPage from "@/components/work/work-page";
import { PAGES, pageMetadata, withoutCanonical } from "@/lib/metadata";

export const metadata = withoutCanonical(pageMetadata(PAGES.work));

export default function Page() {
  return <WorkPage audience="upwork" />;
}
