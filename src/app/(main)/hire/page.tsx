import HirePage from "@/components/hire/hire-page";
import JsonLd from "@/components/site/json-ld";
import { PAGES, pageMetadata } from "@/lib/metadata";
import { hireSchema } from "@/lib/structured-data";

export const metadata = pageMetadata(PAGES.hire);

export default function Page() {
  return (
    <>
      <JsonLd data={hireSchema} />
      <HirePage />
    </>
  );
}
