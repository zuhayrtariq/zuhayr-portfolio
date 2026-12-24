import { SiteLink } from "@/components/site/audience";
import { HIRE_LABEL } from "@/constants/site";
import type { Audience } from "@/lib/audience";
import type { ReactNode } from "react";

interface InviteProps {
  audience: Audience;
  title: string;
  children: ReactNode;
  /** The colour of the band in each look, where the usual one is already above it. */
  band?: string;
  /** Left out at the end of the tour itself. */
  tour?: boolean;
}

/** The end of a page below the home page: what a client does next. */
const Invite = ({ audience, title, children, band = "bg-ground professional:bg-second", tour = true }: InviteProps) => (
  <section aria-labelledby="invite-title" className={band}>
    <div className="shell grid gap-x-16 gap-y-8 py-20 lg:grid-cols-12 lg:items-end lg:py-28">
      <h2 id="invite-title" className="max-w-[16ch] text-h2 lg:col-span-7">
        {title}
      </h2>
      <div className="lg:col-span-5">
        <p className="max-w-[44ch] text-lead">{children}</p>
        <p className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-4">
          <SiteLink href="/#contact" className="button">
            {HIRE_LABEL[audience]}
          </SiteLink>
          <SiteLink href="/#call" className="link py-3 font-semibold">
            Book a call
          </SiteLink>
          {tour && (
            <SiteLink href="/room" className="link py-3 font-semibold">
              Take the 3D tour
            </SiteLink>
          )}
        </p>
      </div>
    </div>
  </section>
);

export default Invite;
