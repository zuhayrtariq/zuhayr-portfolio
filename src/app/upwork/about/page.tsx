import AboutPage from "@/components/about/about-page";
import { PAGES, pageMetadata, withoutCanonical } from "@/lib/metadata";

export const metadata = withoutCanonical(pageMetadata(PAGES.about));

export default function Page() {
  return <AboutPage audience="upwork" />;
}
