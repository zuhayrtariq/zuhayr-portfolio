import { SITE } from "@/constants/site";

/** The end of the page for a client from Upwork, who may only be sent back there. */
const ContactUpwork = () => (
  <section id="contact" aria-labelledby="contact-title" className="bg-ink text-white">
    <div className="shell py-20 lg:py-32">
      <h2 id="contact-title" className="max-w-[16ch] text-h2">
        What do you need built?
      </h2>
      <p className="mt-7 max-w-[44ch] text-lead">
        Reply to my proposal, or message me from my profile. Tell me what it should do, who it is for and when you need
        it. I’ll write back with how I would build it, and we can book a call there too.
      </p>
      <p className="mt-10">
        <a
          href={SITE.upwork}
          target="_blank"
          rel="noopener noreferrer"
          className="button [--button-hover:var(--color-white)] [--button-text:var(--color-ink)] [--button:var(--color-sky)]"
        >
          Message me on Upwork
        </a>
      </p>
    </div>
  </section>
);

export default ContactUpwork;
