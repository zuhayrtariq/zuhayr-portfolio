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
    answer: "This is an AI answering for me, using what is written on this site. To reach me directly, send me a message and I’ll reply myself.",
  },
  {
    question: "What do you like most about your work?",
    asked: /\b(like|enjoy|love|favou?rite)\b.*\b(work|job|most|part|coding|programming|research)\b/i,
    answer:
      "The research. I enjoy finding out how a problem has been solved before, which tools fit it and what they cost, and then building the solution myself.",
  },
  {
    question: "What does the large lettering say?",
    asked: /\b(urdu|arabic|lettering|calligraphy|writing (on|behind)|(big|large) (red )?(letters|writing|text)|red (letters|writing|text))\b/i,
    answer: "It is my name, Zuhayr Tariq, in Urdu. It is read from right to left.",
  },
  {
    question: "How do you say your name?",
    asked: /\b(pronounce|pronunciation|say (your|the) name)\b/i,
    answer: "It is pronounced “zoo-HAIR”. The large lettering on the site is the same name in Urdu.",
  },
  {
    question: "Which languages do you speak?",
    asked: /\blanguages?\b.*\bspeak\b|\bspeak\b.*\b(language|english|urdu|hindi|punjabi|turkish|french)|\b(mother tongue|(first|native) language)\b/i,
    answer: "Urdu and English.",
  },
  {
    question: "What is your setup?",
    asked: /\b(three|3|how many)\b.*\blaptops?\b|\b(your|real|on (your|the)) (desk|setup|set-up|monitors?|keyboard|chair|room)\b|\bmac mini\b|\bchair\b/i,
    answer:
      "A Mac mini, two monitors and three laptops, one of which travels with me. The room on the casual home page shows that desk in 3D, with my own chair modelled from a photo. The 3D tour goes through the whole room.",
  },
  {
    question: "What are the stickers on the suitcase?",
    asked: /\b(suitcase|luggage)\b/i,
    answer: "Karachi, Istanbul, Paris and Islamabad. I studied in the first two, visited the third and live in the last.",
  },
  {
    question: "What did you study?",
    asked: /\bmedal\b|\bgpa\b|\bgrades?\b|\b(your )?(degree|university|college|education|school|stud(y|ied))\b/i,
    answer:
      "Computer science. I have a bachelor’s degree from the Institute of Business Management in Karachi, where I was the gold medallist, with an exchange semester in Istanbul. I also have a master’s from FAST NUCES, with a GPA of 3.89 out of 4.",
  },
  {
    question: "What do you do outside work?",
    asked: /\b(not working|outside (of )?work|free time|spare time|for fun|hobb(y|ies)|travel(l?ing|s)?|paris|eiffel|istanbul|turkey|photo|picture of you)\b/i,
    answer:
      "I travel, and one of my laptops comes with me so that clients can still reach me. The About page has the places where I have studied and worked.",
  },
  {
    question: "What is this site built with?",
    asked: /\b(who|how|what).*(made|built|designed?|build|make|made with|built with) (this|your) (site|website|portfolio)|\b(this|your) (site|website|portfolio)\b.*\b(made|built|run|runs|use|uses|stack)\b/i,
    answer: "I built it with Next.js, React, TypeScript and three.js, using Claude Code, and it is hosted on Vercel. The 3D room on the home page is modelled in code, and the one in the 3D tour in Blender.",
  },
  {
    question: "Where does the music in the 3D tour come from?",
    asked: /\b(music|songs?|soundtrack|melody)\b/i,
    answer: "It was written for this site with Claude Code, in three pieces that follow the time of day in the room. Your browser plays it live, from recordings of single notes.",
  },
  {
    question: "What is the difference between Casual and Professional?",
    asked: /\b(dress code|themes?|casual|professional (look|version|mode|site|page|style)|site style)\b/i,
    answer:
      "They are two designs of the same site. Casual opens in a 3D model of my desk. Professional opens on five products side by side. The switch is at the top of every page and in the footer, and on a phone it is at the end of the first screen.",
  },
  {
    question: "What was the first thing you built?",
    asked: /\b(first|oldest|earliest)\b.*\b(job|project|thing|client|site|website|app)\b|\bhow did you (start|get (started|into))\b|\bwhen did you start\b/i,
    answer: "My first paid project on Upwork was a WordPress booking site, in August 2022. Today I lead engineering at Starling MX.",
  },
  {
    question: "Who are you?",
    asked: /\bwho (are|is) (you|zuhayr|this)\b|\b(about|introduce) yourself\b|\btell me about (you|zuhayr)\b|^\s*(hi|hey|hello|salam|assalam.*|aoa)\b[\s!.,?]*$/i,
    answer:
      "I’m Zuhayr Tariq, a full-stack developer in Islamabad. I lead engineering at Starling MX, and I build web apps, AI features and internal tools for clients. I research a problem before I build, and I take a product all the way to launch.",
  },
];
