import LabPage from "@/components/lab/lab-page";
import { PAGES, pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata(PAGES.lab);

export default function Page() {
  return <LabPage audience="upwork" />;
}
