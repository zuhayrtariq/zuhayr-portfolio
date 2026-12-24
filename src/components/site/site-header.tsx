"use client";

import { SiteLink, useAudience } from "@/components/site/audience";
import { NAV_LINKS, SHORT_HIRE_LABEL } from "@/constants/site";
import { barePath } from "@/lib/audience";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import LookSwitch from "./look";
import UrduName from "./urdu-name";

/** Sits on the page at the top, then stays out of the way until the visitor scrolls back up. */
const SiteHeader = () => {
  const audience = useAudience();
  const path = barePath(usePathname());
  const header = useRef<HTMLElement>(null);

  useEffect(() => {
    let last = scrollY;
    // A reload part of the way down a page keeps its place there.
    if (last >= 80) header.current!.dataset.state = "hidden";
    const update = () => {
      const y = scrollY;
      if (Math.abs(y - last) < 6) return;
      header.current!.dataset.state = y < 80 ? "top" : y < last ? "shown" : "hidden";
      last = y;
    };
    addEventListener("scroll", update, { passive: true });
    return () => removeEventListener("scroll", update);
  }, []);

  const [verb, me] = SHORT_HIRE_LABEL[audience].split(" ");

  return (
    <header
      ref={header}
      data-state="top"
      className="fixed inset-x-0 top-0 z-50 transition-[translate,background-color,color] duration-300 ease-out focus-within:translate-y-0! data-[state=hidden]:-translate-y-full data-[state=hidden]:bg-ink data-[state=hidden]:text-white data-[state=shown]:bg-ink data-[state=shown]:text-white professional:not-data-[state=top]:bg-white professional:not-data-[state=top]:text-ink professional:data-[state=shown]:shadow-[0_1px_0_rgb(61_10_28/0.18)]"
    >
      <a
        href="#main"
        className="absolute left-4 top-3 -translate-y-24 bg-white px-4 py-2 font-semibold text-ink focus:translate-y-0"
      >
        Skip to the page
      </a>
      <div className="shell flex h-18 items-center justify-between gap-3">
        <SiteLink href="/" className="signature relative -my-3 py-3 font-display text-[1.0625rem] leading-none tracking-tight sm:text-[1.3125rem] professional:text-[1.1875rem] professional:sm:text-[1.375rem]">
          {/* A phone has space for one name next to the pages. */}
          <span className="block">
            Zuhayr<span className="max-sm:sr-only"> Tariq</span>
          </span>
          <UrduName className="absolute top-1/2 left-0 h-9 w-auto max-w-none -translate-y-1/2" />
        </SiteLink>
        <nav aria-label="Pages" className="flex items-center gap-3 whitespace-nowrap text-small font-semibold min-[375px]:gap-4 sm:gap-9 sm:text-body">
          {NAV_LINKS.map(({ name, href }) => (
            <SiteLink
              key={href}
              href={href}
              aria-current={path === href ? "page" : undefined}
              // A phone has space for three pages. The home page and the footer lead to the lab.
              className={`painted py-3 ${href === "/lab" ? "max-sm:hidden" : ""}`}
            >
              {name}
            </SiteLink>
          ))}
          <SiteLink href="/#contact" className="painted py-3">
            {verb}
            <span className="max-sm:sr-only"> {me}</span>
          </SiteLink>
          {/* A phone has it in the room and at the end of every page. */}
          <LookSwitch className="max-lg:hidden" />
        </nav>
      </div>
    </header>
  );
};

export default SiteHeader;
