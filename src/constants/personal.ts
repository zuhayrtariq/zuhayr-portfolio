import { DESIGNS } from "./designs";
import { PILE } from "./pile";

/** A question about Zuhayr rather than about hiring them, with the ways people ask it. */
export interface PersonalAnswer {
  question: string;
  asked: RegExp;
  answer: string;
}

/** The first one that matches a question answers it, so the narrow ones come before the wide ones. */
export const PERSONAL: PersonalAnswer[] = [
  {
    question: "Am I talking to Zuhayr or to an AI?",
    asked: /\b(are you|is this|am i (talking|speaking|chatting))\b.*\b(ai|bot|robot|human|real|person|chatgpt|claude|machine|zuhayr)\b/i,
    answer: "This is an AI answering for me, from what’s written on this site. If you want me, write to me and I’ll answer myself.",
  },
  {
    question: "What does the big lettering say?",
    asked: /\b(urdu|arabic|lettering|calligraphy|writing (on|behind)|big (red )?(letters|writing|text)|red (letters|writing|text))\b/i,
    answer: "It’s my name, Zuhayr Tariq, in Urdu. You read it from right to left.",
  },
  {
    question: "How do you say your name?",
    asked: /\b(pronounce|pronunciation|say (your|the) name)\b/i,
    answer: "Zoo-HAIR. The big lettering behind my desk is the same name in Urdu.",
  },
  {
    question: "Which languages do you speak?",
    asked: /\blanguages?\b.*\bspeak\b|\bspeak\b.*\b(language|english|urdu|hindi|punjabi|turkish|french)|\b(mother tongue|(first|native) language)\b/i,
    answer: "Urdu and English. The big lettering behind my desk is my name in Urdu.",
  },
  {
    question: "Is that your real chair?",
    asked: /\bchair\b/i,
    answer:
      "Yes. I have that one, and it was modelled from a photo of it, down to the pillow with the B on it. Press it on the home page and it spins.",
  },
  {
    question: "What is on the rug?",
    asked: /\b(rug|carpet)\b/i,
    answer: "The letter Z, over and over. It’s my initial, and it gets into most things I make.",
  },
  {
    question: "What are the stickers on the suitcase?",
    asked: /\b(suitcase|luggage)\b/i,
    answer:
      "Karachi, Istanbul, Paris and Islamabad. I studied in the first two, the photo on my desk is from the third, and I live in the last.",
  },
  {
    question: "Do you really have three laptops?",
    asked: /\b(three|3|how many)\b.*\blaptops?\b|\b(your|real|on (your|the)) (desk|setup|set-up|monitors?|keyboard)\b|\bmac mini\b/i,
    answer:
      "Three laptops, two monitors and a Mac mini. One of the laptops comes with me when I travel. You can find out how high they stack on the Play page.",
  },
  {
    question: "What is the gold medal for?",
    asked: /\bmedal\b|\bgpa\b|\bgrades?\b|\b(your )?(degree|university|college|education|school|stud(y|ied))\b/i,
    answer:
      "My computer science degree, from the Institute of Business Management in Karachi. It’s the medal hanging off the lamp on the home page. I spent a semester of that degree in Istanbul, and did a master’s at FAST NUCES afterwards.",
  },
  {
    question: "What do you do when you’re not working?",
    asked: /\b(not working|outside (of )?work|free time|spare time|for fun|hobb(y|ies)|travel(l?ing|s)?|paris|eiffel|istanbul|turkey|photo|picture of you)\b/i,
    answer:
      "I’m usually travelling, with one of the laptops in my bag. The photo in the frame on the home page is me in Paris at night. In 2022 I spent a semester in Istanbul. There’s a map of it all on the About page.",
  },
  {
    question: "Why do so many of your projects start with a Z?",
    asked: /\b(why|what).*\bz(ee)?\b|\bletter z\b|\bzee\b.*\bname/i,
    answer:
      "It’s my initial. ZFit, ZeeTube, Zee Docs and Zee Store are all real names of things I’ve built. The Play page has a machine that does the same to any name you give it.",
  },
  {
    question: "How many times have you redesigned this site?",
    asked: /\b(redesign|old (site|designs?|website)|previous (site|designs?|website)|(who|how).*(made|built|designed?|build|make) (this|your) (site|website|portfolio)|this (site|website|portfolio))\b/i,
    answer: `This is design number ${DESIGNS.length + 1}. The other ${DESIGNS.length} are in a pile on the Play page, and you can flick through them.`,
  },
  {
    question: "What does the dress code do?",
    asked: /\b(dress code|themes?|casual|professional (look|version|mode|site|page))\b/i,
    answer:
      "It changes how this site is dressed. Casual opens in my room, in its own colours. Professional has a design of its own that starts with the products, side by side. The switch is at the top of every page and in the footer, and on a phone it’s at the end of the first screen.",
  },
  {
    question: "What was the first thing you built?",
    asked: /\b(first|oldest|earliest)\b.*\b(job|project|thing|client|site|website|app)\b|\bhow did you (start|get (started|into))\b|\bwhen did you start\b/i,
    answer: `I’ve loved coding for as long as I can remember. My first paid job on Upwork was a WordPress site that takes bookings, in August 2022. It’s at the bottom of the pile of ${PILE.length} projects on the Play page.`,
  },
  {
    question: "Who are you?",
    asked: /\bwho (are|is) (you|zuhayr|this)\b|\b(about|introduce) yourself\b|\btell me about (you|zuhayr)\b|^\s*(hi|hey|hello|salam|assalam.*|aoa)\b[\s!.,?]*$/i,
    answer:
      "I’m Zuhayr, a full-stack developer in Islamabad. I lead engineering at Starling MX and build web and mobile apps for clients. I’ve loved coding for as long as I can remember, and I still spend most of my day at it.",
  },
];
