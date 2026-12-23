import { faqFor } from "@/constants/faq";
import { EDUCATION, JOBS } from "@/constants/history";
import { SITE } from "@/constants/site";
import { TOOLS } from "@/constants/tools";
import type { Audience } from "@/lib/audience";
import Image from "next/image";
import me from "../../public/images/me.png";

const list = new Intl.ListFormat("en-GB", { type: "conjunction" });

const AboutPage = ({ audience }: { audience: Audience }) => (
  <main id="main">
    <div className="shell grid gap-x-16 gap-y-12 pt-36 pb-20 lg:grid-cols-12 lg:items-end lg:pt-48 lg:pb-28">
      <div className="lg:col-span-7">
        <h1 className="text-h1">About me</h1>
        <p className="mt-8 max-w-[38ch] text-lead">
          I’m Zuhayr, a full-stack developer in Islamabad. I lead engineering at Starling MX and build products for
          clients on Upwork.
        </p>
        <p className="mt-6 max-w-[58ch]">
          I work on the whole of a product: the screens, the API behind them, the database, payments and sign-in. You get
          short written updates while I work, and I usually reply the same day.
        </p>
      </div>
      <div className="lg:col-span-5">
        <Image
          src={me}
          alt="Zuhayr Tariq, with curly dark hair and a charcoal T-shirt, standing in front of the sea under a blue sky."
          sizes="(min-width: 1024px) 38vw, 100vw"
          priority
          className="aspect-[4/5] w-full object-cover object-[50%_70%]"
        />
      </div>
    </div>

    <section aria-labelledby="jobs-title" className="bg-white">
      <div className="shell py-20 lg:py-28">
        <h2 id="jobs-title" className="text-h2">
          Where I’ve worked
        </h2>
        <ul className="mt-12 lg:mt-16">
          {JOBS.map(({ title, company, link, years, summary }) => (
            <li key={company} className="grid gap-x-12 gap-y-2 border-t border-ink/25 py-7 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <h3 className="text-h3">
                  <a href={link} target="_blank" rel="noopener noreferrer" className="decoration-2 underline-offset-4 hover:underline">
                    {company}
                  </a>
                </h3>
                <p className="mt-1">{years}</p>
              </div>
              <div className="lg:col-span-7">
                <p className="font-semibold">{title}</p>
                <p className="mt-1 max-w-[60ch]">{summary}</p>
              </div>
            </li>
          ))}
        </ul>

        <h2 className="mt-20 text-h2 lg:mt-28">Where I studied</h2>
        <ul className="mt-12 grid gap-x-12 gap-y-9 md:grid-cols-3">
          {EDUCATION.map(({ degree, school, note }) => (
            <li key={degree}>
              <h3 className="text-h3">{degree}</h3>
              <p className="mt-3">{school}</p>
              <p>{note}</p>
            </li>
          ))}
        </ul>
        {audience === "direct" && (
          <p className="mt-12">
            <a href={SITE.resume} className="link font-semibold">
              Open my résumé (PDF)
            </a>
          </p>
        )}
      </div>
    </section>

    <section aria-labelledby="tools-title" className="bg-blue text-white">
      <div className="shell py-20 lg:py-28">
        <h2 id="tools-title" className="text-h2">
          What I build with
        </h2>
        <dl className="mt-12 grid gap-x-12 gap-y-10 md:grid-cols-2 lg:mt-16">
          {TOOLS.map(({ title, list: items }) => (
            <div key={title}>
              <dt className="font-display text-h3 tracking-tight">{title}</dt>
              <dd className="mt-3 max-w-[44ch]">{list.format(items)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>

    <section id="questions" aria-labelledby="questions-title" className="bg-haze">
      <div className="shell grid gap-x-12 gap-y-12 py-20 lg:grid-cols-12 lg:py-28">
        <h2 id="questions-title" className="text-h2 lg:col-span-5">
          Before a first call
        </h2>
        <div className="lg:col-span-7">
          {faqFor(audience).map(({ question, answer }) => (
            <div key={question} className="border-t border-ink/25 py-7">
              <h3 className="text-h3">{question}</h3>
              <p className="mt-3 max-w-[62ch]">{answer}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  </main>
);

export default AboutPage;
