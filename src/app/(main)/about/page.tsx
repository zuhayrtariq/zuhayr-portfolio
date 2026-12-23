import AboutPage from "@/components/about/about-page";
import JsonLd from "@/components/site/json-ld";
import { PAGES, pageMetadata } from "@/lib/metadata";
import { aboutSchema } from "@/lib/structured-data";

export const metadata = pageMetadata(PAGES.about);

export default function Page() {
  return (
    <>
      <JsonLd data={aboutSchema} />
      <AboutPage audience="direct" />
    </>
  );
}
