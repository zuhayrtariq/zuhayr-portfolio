import JsonLd from "@/components/site/json-ld";
import WorkPage from "@/components/work/work-page";
import { PAGES, pageMetadata } from "@/lib/metadata";
import { projectsSchema } from "@/lib/structured-data";

export const metadata = pageMetadata(PAGES.work);

export default function Page() {
  return (
    <>
      <JsonLd data={projectsSchema} />
      <WorkPage audience="direct" />
    </>
  );
}
