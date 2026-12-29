import { HOME_TITLE, PAGES } from "@/lib/metadata";
import { HOURLY } from "@/constants/call";
import { CASES, PROJECTS, type Project } from "@/constants/projects";
import { SITE } from "@/constants/site";

const PERSON_ID = `${SITE.url}/#person`;
const WEBSITE_ID = `${SITE.url}/#website`;

/** A pointer to the full Person on the home page, for every other page's markup. */
const personRef = { "@type": "Person", "@id": PERSON_ID, name: SITE.name, url: SITE.url };

const caseUrl = (project: Project) => `${SITE.url}/work/${project.slug}`;

/** Where a page sits in the site, as search results show it above the title. */
const breadcrumbs = (...trail: { name: string; path: string }[]) => ({
  "@type": "BreadcrumbList",
  itemListElement: [{ name: "Home", path: "" }, ...trail].map((item, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: item.name,
    item: `${SITE.url}${item.path}`,
  })),
});

export const profileSchema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": WEBSITE_ID,
      url: SITE.url,
      name: SITE.name,
      // What Google may show as the name of the site when it does not take the first one.
      alternateName: "zuhayrr.com",
      description: SITE.description,
      inLanguage: "en",
      publisher: { "@id": PERSON_ID },
    },
    {
      "@type": "ProfilePage",
      "@id": `${SITE.url}/#profile`,
      url: SITE.url,
      name: HOME_TITLE,
      inLanguage: "en",
      isPartOf: { "@id": WEBSITE_ID },
      mainEntity: { "@id": PERSON_ID },
    },
    {
      "@type": "Person",
      "@id": PERSON_ID,
      name: SITE.name,
      url: SITE.url,
      // How Upwork and LinkedIn show the name to signed-out visitors.
      alternateName: ["Zuhayr T.", "زہیر طارق"],
      image: {
        "@type": "ImageObject",
        url: `${SITE.url}/images/zuhayr-tariq.jpg`,
        width: 768,
        height: 768,
        caption: SITE.name,
      },
      description: SITE.description,
      jobTitle: "Lead Developer",
      worksFor: { "@type": "Organization", name: "Starling MX", url: "https://www.starlingmx.com" },
      hasOccupation: {
        "@type": "Occupation",
        name: SITE.role,
        occupationLocation: { "@type": "Country", name: "Pakistan" },
        skills:
          "Technical research, technical leadership, full-stack web development, API development, databases, payments, AI features, Next.js, React, React Native, TypeScript, Node.js, Python",
      },
      award: ["Upwork Top Rated Plus", "Gold medal, BS in Computer Science, Institute of Business Management, 2023"],
      alumniOf: ["FAST National University of Computer and Emerging Sciences", "Institute of Business Management"].map((name) => ({
        "@type": "CollegeOrUniversity",
        name,
        address: { "@type": "PostalAddress", addressLocality: "Karachi", addressCountry: "PK" },
      })),
      knowsLanguage: ["en", "ur"],
      knowsAbout: [
        "Technical research",
        "Technical leadership",
        "Product development",
        "Full-stack web development",
        "Mobile app development",
        "API development",
        "AI agents",
        "AI cost optimisation",
        "Claude API",
        "Claude Code",
        "Voice assistants",
        "Next.js",
        "React",
        "React Native",
        "TypeScript",
        "Node.js",
        "Python",
        "PostgreSQL",
        "Supabase",
        "Vercel",
        "Stripe",
      ],
      address: { "@type": "PostalAddress", addressLocality: "Karachi", addressCountry: "PK" },
      email: SITE.email,
      sameAs: [SITE.upwork, SITE.linkedin, SITE.github],
      makesOffer: [
        {
          "@type": "Offer",
          url: `${SITE.url}${PAGES.hire.path}`,
          priceSpecification: { "@type": "UnitPriceSpecification", price: HOURLY, priceCurrency: "USD", unitCode: "HUR" },
          itemOffered: {
            "@type": "Service",
            name: "Full-stack development",
            description:
              "Web and mobile apps with the APIs, databases, payments and sign-in behind them, taken from research and a written scope to launch. Also finishes existing prototypes.",
            areaServed: "Worldwide",
          },
        },
        {
          "@type": "Offer",
          url: `${SITE.url}/#call`,
          priceSpecification: { "@type": "UnitPriceSpecification", price: HOURLY, priceCurrency: "USD", unitCode: "HUR" },
          itemOffered: {
            "@type": "Service",
            name: "Consultation call",
            description: "Advice by the hour on a product, its code, or an AI setup and what it costs to run.",
            areaServed: "Worldwide",
          },
        },
      ],
    },
    {
      "@type": "ItemList",
      name: "Selected work",
      itemListElement: CASES.map((project, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: project.title,
        url: caseUrl(project),
      })),
    },
  ],
};

export const caseSchema = (project: Project) => {
  const url = caseUrl(project);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": `${url}/#article`,
        headline: project.title,
        description: project.summary,
        url,
        mainEntityOfPage: url,
        inLanguage: "en",
        isPartOf: { "@id": WEBSITE_ID },
        image: project.image && `${SITE.url}${project.image}`,
        author: personRef,
        publisher: personRef,
        keywords: project.tools,
        // The product the page is about, which lives on its own domain.
        about: { "@type": "WebSite", name: project.title, url: project.link, description: project.kind },
      },
      breadcrumbs({ name: "Work", path: "/work" }, { name: project.title, path: `/work/${project.slug}` }),
    ],
  };
};

export const projectsSchema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "CollectionPage",
      "@id": `${SITE.url}/work/#collection`,
      url: `${SITE.url}/work`,
      name: `Projects by ${SITE.name}`,
      inLanguage: "en",
      isPartOf: { "@id": WEBSITE_ID },
      author: personRef,
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: PROJECTS.length,
        itemListElement: PROJECTS.map((project, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: project.title,
          description: project.summary,
          // Some have a page here; the rest are listed by their own address.
          url: project.slug ? caseUrl(project) : (project.link ?? project.github),
        })),
      },
    },
    breadcrumbs({ name: "Work", path: "/work" }),
  ],
};

export const aboutSchema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "AboutPage",
      "@id": `${SITE.url}${PAGES.about.path}/#page`,
      url: `${SITE.url}${PAGES.about.path}`,
      name: `${PAGES.about.title} | ${SITE.name}`,
      description: PAGES.about.description,
      inLanguage: "en",
      isPartOf: { "@id": WEBSITE_ID },
      about: personRef,
    },
    breadcrumbs({ name: "About", path: PAGES.about.path }),
  ],
};

export const hireSchema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      "@id": `${SITE.url}${PAGES.hire.path}/#page`,
      url: `${SITE.url}${PAGES.hire.path}`,
      name: `${PAGES.hire.title} | ${SITE.name}`,
      description: PAGES.hire.description,
      inLanguage: "en",
      isPartOf: { "@id": WEBSITE_ID },
      about: personRef,
    },
    breadcrumbs({ name: "Hire me", path: PAGES.hire.path }),
  ],
};

export const roomSchema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      "@id": `${SITE.url}${PAGES.room.path}/#page`,
      url: `${SITE.url}${PAGES.room.path}`,
      name: `${PAGES.room.title} | ${SITE.name}`,
      description: PAGES.room.description,
      inLanguage: "en",
      isPartOf: { "@id": WEBSITE_ID },
      about: personRef,
      author: personRef,
    },
    breadcrumbs({ name: PAGES.room.title, path: PAGES.room.path }),
  ],
};
