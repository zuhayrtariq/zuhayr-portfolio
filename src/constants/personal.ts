import { MEDAL } from "./history";
import { COUNTRIES } from "./outside";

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
    answer: `They are for places I know. I live in Karachi, I studied in Istanbul for a semester, and I like to travel. So far I have been to ${COUNTRIES}.`,
  },
  {
    question: "Do you have any pets?",
    asked: /^(?!.*\b(adopt|platform|listing|apps?\b|site)).*\b(muezza|cats?|kittens?|pets?)\b/i,
    answer: "I have a Persian cat with golden-brown fur. Her name is Muezza. She is in the 3D tour too, where you can stroke her, feed her or throw a ball for her.",
  },
  {
    question: "What is the gold medal for?",
    asked: /\bmedal(s|l?ist)?\b|\bawards?\b|\btop of (your|the|his|their) class\b/i,
    answer: `For finishing my bachelor’s degree in computer science at the top of my class. The Institute of Business Management in Karachi awarded ${MEDAL.medals} gold medals among its ${MEDAL.graduates} graduates in ${MEDAL.when}, and one of them is mine. The university’s website has a report of the day, with my name in it.`,
  },
  {
    question: "Did you have a scholarship?",
    asked: /\bscholarships?\b/i,
    answer:
      "Yes, two: a merit scholarship for my bachelor’s degree at the Institute of Business Management in Karachi, and a scholarship for the exchange semester at Istanbul Aydin University.",
  },
  {
    question: "Did you study abroad?",
    asked: /\b(exchange|abroad|overseas|erasmus|istanbul|turkey|türkiye|aydin)\b/i,
    answer:
      "Yes, for one semester. In spring 2022 I was an exchange student at Istanbul Aydin University in Turkey, on a scholarship, and took web development and software testing there.",
  },
  {
    question: "What did you study?",
    asked: /\bgpa\b|\bgrades?\b|\b(your )?(degree|university|college|education|school|stud(y|ied))\b/i,
    answer:
      "Computer science. I finished my bachelor’s degree at the Institute of Business Management in Karachi at the top of my class, with the gold medal, after an exchange semester in Istanbul on a scholarship. I also have a master’s from FAST NUCES, with a GPA of 3.89 out of 4.",
  },
  {
    question: "What do you do outside work?",
    asked: /\b(not working|outside (of )?work|free time|spare time|for fun|hobb(y|ies)|sports?|padel|racket|photo|picture of you)\b/i,
    answer: `I play padel and I travel. So far I have been to ${COUNTRIES}. One of my laptops comes with me, so clients can still reach me.`,
  },
  {
    question: "Which countries have you been to?",
    asked:
      /\btravel(l?ing|l?ed|s)?\b|\b(countries|been to|visited)\b|\b(paris|eiffel|germany|switzerland|austria|belgium|netherlands|france|georgia|azerbaijan|dubai|malaysia|thailand|usa|america)\b/i,
    answer: `${COUNTRIES[0].toUpperCase()}${COUNTRIES.slice(1)}. In Turkey I also studied for a semester, in Istanbul.`,
  },
  {
    question: "What is this site built with?",
    asked: /\b(who|how|what).*(made|built|designed?|build|make|made with|built with) (this|your) (site|website|portfolio)|\b(this|your) (site|website|portfolio)\b.*\b(made|built|run|runs|use|uses|stack)\b/i,
    answer: "I built it with Next.js, React, TypeScript and three.js, using Claude Code, and it is hosted on Vercel. The 3D room on the home page is modelled in code, and the one in the 3D tour in Blender.",
  },
  {
    question: "Where does the music in the 3D tour come from?",
    asked: /\b(music|songs?|soundtrack|melody)\b/i,
    answer: "It was written for this site with Claude Code, as six records for the different parts of the tour. Your browser plays it live, from recordings of single notes. The record player in the room changes the record.",
  },
  {
    question: "What is in the 3D tour?",
    asked: /\btour\b|\b3d\b.*\b(walk|room|experience)\b|\bwalk through (your|the) (room|work)\b/i,
    answer:
      "I show a visitor around my room for about eight minutes. They meet my cat Muezza, try five of my products, read why to hire me, walk through my CV as a city made of paper, and see how I work with Claude and what clients say. You can start at any part, or explore the room yourself, and I come along. Then you can also feed Muezza, throw a ball for her, or take a photo with the two of us.",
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
      "I’m Zuhayr Tariq, a full-stack developer in Karachi. I lead engineering at Starling MX, and I build web apps, AI features and internal tools for clients. I research a problem before I build, and I take a product all the way to launch.",
  },
];
