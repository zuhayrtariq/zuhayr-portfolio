export const SITE = {
  name: "Zuhayr Tariq",
  role: "Full-stack developer",
  // Vercel serves www and redirects the bare domain to it.
  url: "https://www.zuhayrr.com",
  description:
    "Zuhayr Tariq researches, builds and launches web apps, AI features and internal tools for clients worldwide. Top Rated Plus on Upwork, with a 100% Job Success Score.",
  email: "zuhayrtariq4@gmail.com",
  phone: "+92 304 1420123",
  whatsapp: "https://wa.link/vk5n28",
  github: "https://github.com/zuhayrtariq",
  linkedin: "https://linkedin.com/in/zuhayrtariq",
  upwork: "https://www.upwork.com/freelancers/zuhayr",
  resume: "/cv.pdf",
};

export const NAV_LINKS = [
  { name: "3D tour", href: "/room" },
  { name: "Work", href: "/work" },
  { name: "About", href: "/about" },
  { name: "Lab", href: "/lab" },
];

/** What the main button says to each audience. It is the same everywhere it appears. */
export const HIRE_LABEL = { direct: "Discuss your project", upwork: "Message me on Upwork" } as const;
/** The same for the menu, and for places where a phone has little space. */
export const SHORT_HIRE_LABEL = { direct: "Contact me", upwork: "Message me" } as const;
