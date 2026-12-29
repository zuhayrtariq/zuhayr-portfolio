import LabPage from "@/components/lab/lab-page";
import { PAGES, pageMetadata, withoutCanonical } from "@/lib/metadata";

export const metadata = withoutCanonical(pageMetadata(PAGES.lab));

export default function Page() {
  return <LabPage audience="upwork" />;
}
