import { SiteLink } from "@/components/site/audience";
import { SITE } from "@/constants/site";
import type { Audience } from "@/lib/audience";
import type { ReactNode } from "react";
import styles from "./path.module.css";

const Out = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="link">
    {children}
  </a>
);

/** Something Zuhayr did at a place: what it was, where, and when. */
const Step = ({ what, when, children }: { what: string; when: string; children: ReactNode }) => (
  <li>
    <h4 className="font-sans font-semibold tracking-normal">{what}</h4>
    <p>{children}</p>
    <p className="text-small text-muted">{when}</p>
  </li>
);

const Stay = ({ place, when, children }: { place: string; when: string; children: ReactNode }) => (
  <li>
    <h3 className="text-h3">{place}</h3>
    <p className="text-muted">{when}</p>
    <ol className={styles.steps}>{children}</ol>
  </li>
);

/** Where Zuhayr studied and worked, from left to right. Each place has the line above it for as long as it has things to show. */
const Path = ({ audience }: { audience: Audience }) => (
  <section data-only="professional" data-part="story" aria-labelledby="path-title" className="overflow-clip bg-pale">
    <div className="shell py-20 lg:py-28">
      <div className="flex flex-wrap items-baseline justify-between gap-x-12 gap-y-4">
        <h2 id="path-title" className="text-h2">
          Where I studied and worked
        </h2>
        {audience === "direct" && (
          <a href={SITE.resume} className="link font-semibold">
            Résumé (PDF)
          </a>
        )}
      </div>
      <ol className={styles.path}>
        <Stay place="Karachi" when="From 2019">
          <Step what="BS in Computer Science" when="2019 to 2023">
            Institute of Business Management, on a merit scholarship, with a GPA of 3.8 out of 4 and the gold medal.
          </Step>
          <Step what="IT intern" when="November 2021 to January 2022">
            <Out href="https://lucky-cement.com">Lucky Cement</Out>. Reports and database queries in SAP.
          </Step>
        </Stay>
        <Stay place="Istanbul" when="Spring 2022">
          <Step what="Exchange semester" when="February to July 2022">
            Istanbul Aydin University in Turkey, on a scholarship. Web development and software testing.
          </Step>
        </Stay>
        <Stay place="Karachi again" when="August 2022 to 2024">
          <Step what="Full-stack developer" when="August 2022 to March 2023">
            <Out href="https://tfm.digital/">TFM Digital</Out>. Client web apps, front end and back end.
          </Step>
          <Step what="Web developer" when="2023">
            <Out href="https://www.upwork.com/agencies/1553342477126914048/">EZ Solvers</Out>. React apps and search optimisation for
            the agency’s clients.
          </Step>
          <Step what="Business application developer" when="August 2023 to July 2024">
            <Out href="https://piogcl.com/">Prime International Oil and Gas</Out>. I built the{" "}
            <SiteLink href="/work/contract-monitoring" className="link">
              dashboard that tracks their contracts
            </SiteLink>
            .
          </Step>
          <Step what="MS in Computer Science" when="After the first degree">
            FAST NUCES, with a GPA of 3.89 out of 4.
          </Step>
        </Stay>
        <Stay place="Karachi today" when="Since April 2025">
          <Step what="Freelance developer" when="Since April 2025">
            <Out href={SITE.upwork}>Upwork</Out>. More than 2,400 hours so far, 1,490 of them with one client.
          </Step>
          <Step what="Lead developer" when="Since April 2026">
            <Out href="https://www.starlingmx.com">Starling MX</Out>. I lead engineering on the product.
          </Step>
        </Stay>
      </ol>
    </div>
  </section>
);

export default Path;
