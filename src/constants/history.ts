export interface Job {
  title: string;
  company: string;
  link: string;
  years: string;
  summary: string;
}

/** Newest first. */
export const JOBS: Job[] = [
  {
    title: "Lead developer",
    company: "Starling MX",
    link: "https://www.starlingmx.com",
    years: "2026 to now",
    summary: "I lead engineering on the product, from the web app to the layer that hands documents to AI models.",
  },
  {
    title: "Freelance developer",
    company: "Upwork",
    link: "https://www.upwork.com/freelancers/zuhayr",
    years: "2025 to now",
    summary: "Web apps, dashboards, shops and AI features for clients around the world. Top Rated Plus, with a 100% Job Success Score.",
  },
  {
    title: "Business application developer",
    company: "Prime International Oil and Gas",
    link: "https://piogcl.com/",
    years: "2023 to 2024",
    summary: "I built the contract monitoring dashboard, worked on a display screen system and the internal website, and helped write the cyber security policy.",
  },
  {
    title: "Web developer",
    company: "EZ Solvers",
    link: "https://www.upwork.com/agencies/1553342477126914048/",
    years: "2023",
    summary: "React apps and search optimisation for the agency’s clients.",
  },
  {
    title: "Full-stack developer",
    company: "TFM Digital",
    link: "https://tfm.digital/",
    years: "2022 to 2023",
    summary: "Client web apps, front end and back end.",
  },
  {
    title: "IT intern",
    company: "Lucky Cement",
    link: "https://lucky-cement.com",
    years: "2021 to 2022",
    summary: "Reports and database queries in SAP ABAP.",
  },
];

const REPORT = "https://iobm.edu.pk/iobm-hosts-its-26th-convocation-1446-graduates-received-degrees/";

/** The gold medal from the first degree. The university's own report of the day names Zuhayr, and has the numbers. */
export const MEDAL = {
  when: "December 2023",
  medals: 22,
  graduates: "1,446",
  /** What the report calls it. Each medal is named after the company that gives it. */
  name: "PayPak Gold Medal",
  report: REPORT,
  /** The same report, opened at the row with Zuhayr's name, which the browser marks. One that can't do that opens it at the top. */
  row: `${REPORT}#:~:text=Zuhayr%20Tariq,Medal`,
};

export const EDUCATION = [
  {
    degree: "MS in Computer Science",
    school: "FAST NUCES, Karachi",
    note: "GPA 3.89 out of 4.",
  },
  {
    degree: "BS in Computer Science",
    school: "Institute of Business Management, Karachi",
    note: "Top of the class, with the gold medal and 3.8 out of 4, on a merit scholarship. Graduated in 2023.",
  },
  {
    degree: "Exchange semester",
    school: "Istanbul Aydin University, Turkey",
    note: "Spring 2022, on a scholarship. Web development and software testing.",
  },
];
