import AboutPage from "@/components/about/about-page";
import { PAGES, pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata(PAGES.about);

export default function Page() {
  return <AboutPage audience="upwork" />;
}
