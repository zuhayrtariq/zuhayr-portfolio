import { SiteLink } from "@/components/site/audience";
import Say from "./say";

const NotFoundBody = () => (
  <main id="main" className="shell flex min-h-svh flex-col justify-center py-28">
    <h1 className="max-w-[14ch] text-h1">There’s no page here</h1>
    <p className="mt-7 max-w-[36ch] text-lead">
      <Say
        casual="This site is on its ninth design, and some pages went out with the old ones."
        professional="It may have been moved or taken down when the site was redesigned."
      />
    </p>
    <p className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-4">
      <SiteLink href="/" className="button">
        Go to the home page
      </SiteLink>
      <SiteLink href="/work" className="link py-3 font-semibold">
        See the work
      </SiteLink>
    </p>
  </main>
);

export default NotFoundBody;
