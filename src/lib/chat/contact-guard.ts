import { splitSentences } from "./sentences";

/**
 * A last check on what the chat says to a client who came from Upwork.
 *
 * Upwork does not allow a way to reach Zuhayr outside Upwork to be shared before a contract
 * starts. The model answering those clients is given no such details and is told not to
 * offer any, but a model can still make one up. So its answer is read a sentence at a time
 * before it leaves the server, and any sentence that names a way to reach someone is
 * replaced by one line saying where to talk instead.
 */

/** What a way to reach someone looks like, written out or said aloud. */
const CONTACT = [
  // An address or a handle.
  /@/,
  // "name at gmail dot com"
  /\b[\w.+-]+\s+at\s+[\w-]+\s+dot\s+[a-z]{2,}\b/i,
  /\b(gmail|outlook|hotmail|yahoo|icloud|proton\s?mail)\b/i,
  // A phone number: seven or more digits, however they are spaced.
  /(?:\+?\d[\s().-]?){7,}/,
  /\b(whats\s?app|telegram|skype|discord|linkedin|instagram|twitter|facebook|calendly)\b/i,
  // A GitHub account, but not GitHub Actions, which is one of Zuhayr's tools.
  /\bgithub\b(?!\s+actions)/i,
];

export const KEEP_ON_UPWORK = "Upwork asks us to keep contact there until a contract starts, so message me on Upwork.";

export const namesContact = (text: string) => CONTACT.some((pattern) => pattern.test(text));

/** Holds text back until each sentence is whole and has been checked. */
export const keepOnUpwork = () => {
  let rest = "";
  let redirected = false;

  const release = (done: boolean, controller: TransformStreamDefaultController<string>) => {
    const { sentences, consumed } = splitSentences(rest, done);
    rest = rest.slice(consumed);
    for (const sentence of sentences) {
      if (!namesContact(sentence)) controller.enqueue(`${sentence} `);
      // The line is said once; a second sentence about contact is dropped.
      else if (!redirected) {
        redirected = true;
        controller.enqueue(`${KEEP_ON_UPWORK} `);
      }
    }
  };

  return new TransformStream<string, string>({
    transform(text, controller) {
      rest += text;
      release(false, controller);
    },
    flush(controller) {
      release(true, controller);
    },
  });
};
