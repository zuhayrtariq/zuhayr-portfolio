# Design

## The idea

**Zuhayr Tariq builds whole products, and this is the desk they are built at.**

The home page opens on Zuhayr's room in 3D, with the things that are really on the desk: a Mac mini, two monitors and three laptops. In front of it is their own gaming chair, modelled from a photo. Behind it stands Zuhayr's name in Urdu, and on it are a photo from Paris, which opens the About page, and the gold medal from university. The rug is woven out of Zs, and the suitcase has a sticker for each city in the story on the About page. Each screen shows a different product. Scrolling goes from screen to screen, and pressing a screen or its name goes straight there. No product gets more room than the others.

The work is presented plainly: what it is, what Zuhayr did, a link. The rest of the site is about a person, and says so in the first person. There is a story on a map, a chat to ask things in, a planner that writes the first lines of a message, a sample bill that shows how AI costs are kept down, a laptop lid with a sticker for every tool, a way to book a paid call, and a Play page that could only be this one.

Nothing personal is made up. What is on the site comes from Zuhayr's own profiles, photos and old sites, and the chat says so when it doesn't know.

## Who it is for

Founders and product teams who opened a link and will decide in a minute or two whether to write. Many arrive from an Upwork proposal, so there are two copies of the site: the normal one, and `/upwork`, which has no way to make contact except through Upwork. `npm run check` tests that promise.

## Colour

The colours are those of a hand-painted shop sign. The site itself has seven, and an eighth for when the lights are off. Every other colour on it belongs to a product.

| Name | Value | Token | Used for |
| --- | --- | --- | --- |
| Marigold | `#f7b027` | `ground` | The ground of the site |
| Cream | `#ffe5ae` | `pale` | Quiet sections |
| Maroon | `#3d0a1c` | `ink` | Text, the main button, the contact section, the table |
| Pine | `#0d5742` | `strong` | How it is to work with Zuhayr, the timeline bars, the lamp |
| Pink | `#f4a0b7` | `second` | The second colour: the AI bill, the shade of the standing lamp, dark sections and the game |
| Crimson | `#d6233d` | `sign` | The name in Urdu, and nothing else |
| White | `#ffffff` | `white` | Lists |
| Night | `#270812` | `night` | The ground of the opening with the lights off, and nothing else |

A product's page and its band on the Work page stand on that product's own colour, set as `ground` in `src/constants/projects.ts`. The colours of the things on the desk are in `src/lib/desk/colours.ts`.

A visitor can repaint Marigold and Cream on the Play page. `src/constants/grounds.ts` has the six pairs, and all of them were checked for contrast with Maroon. A new use of either colour has to go through `--color-ground` or `--color-pale`, or it will stay marigold.

## Type

- **Rakkas** for headings. It was drawn for Arabic and Latin together, after the lettering on Egyptian film posters, so the English letters have a brush in them too.
- **Alegreya Sans** for everything else, in medium and bold. Body text is 21px, because the letters are small for their size, and lines stay under about 65 characters.
- **زہیر طارق** is drawn from Lalezar and kept as one shape in `src/components/site/urdu-name.tsx`, so no font is loaded for it. The two dots under the ی must always show. Without them the first word is a different word. Nothing on the desk may cover them.

Headings are sentence case.

## The room

Everything in 3D is modelled in code with three.js, in `src/lib/desk`. There are no model files.

- `colours.ts` has the colour of everything, `parts.ts` makes the objects on the desk and `studio.ts` puts them there. `chair.ts` is the gaming chair, `room.ts` is the rest of the room, and `lights.ts` is the daylight, the two lamps and the dark. Units are decimetres.
- `view.ts` holds the camera positions. It is the only place that decides what a stop looks like.
- `src/components/desk` is the opening. The server sends a still picture and the words, so the page is complete before any script runs, and three.js loads after it. The still and the 3D picture have to line up, so `--unit`, `--x` and `--y` in `desk.module.css` must match `unitOf` and `opening` in `view.ts`.
- The name in Urdu is part of the page and not of the 3D. `createWall` in `view.ts` works out the CSS that keeps it on a wall behind the room while somebody looks around.
- `npm run bake` draws the shadows, the still and the laptop pictures of every product. Run it after changing the room or a screenshot. `npm run bake floor still` draws only those two.

Dragging looks around the room. On a wide window the view comes back far enough that nothing stands behind the words, and on a phone a sideways drag looks around while an upward one still scrolls. The switch turns the lights off, and then the lamps do the work.

Things in the room answer to being pressed. `createDesk` and `createRoom` list them, `scene.ts` moves them and `desk.tsx` writes the tag beside the mouse. The lamp on the desk follows the clock in Islamabad and is on from six in the evening until six in the morning. None of it is the only way to anything: the photo and the notebook lead to pages that the menu has too.

With reduced motion turned on, without JavaScript or without WebGL, the still stays and the five products are a list under it.

## The chat

`/api/chat` answers from the facts in `src/constants` and nothing else. It tries Claude, then OpenAI, and if neither has a key or an answer, it picks the closest answer that is already written on the site. The suggested questions never call a model. The panel says that an AI writes the answers.

On the Upwork copy, `contact-guard.ts` also takes any address, number or link out of an answer before it is sent.

## Pages

| Page | What it is for |
| --- | --- |
| `/` | The room, smaller projects, clients, the tools, the AI bill, what it is like to work with Zuhayr, who that is, the way into Play, booking a call, contact |
| `/work` | Every project |
| `/work/[slug]` | What one product does, what Zuhayr did on it, and its whole front page |
| `/about` | The story so far, on a map |
| `/play` | A game about stacking every project on one desk, a machine that names things the way Zuhayr does, the eight designs before this one, a tool that puts your screenshot on the desk, and the six colours |

The timeline of contracts is drawn to scale from the dates on Zuhayr's Upwork profile. Clients are not named.

## The bill and the call

The AI bill is worked out in `src/lib/ai-bill.ts` from Anthropic's published prices, which sit at the top of that file with the month they were checked. It is an example and says so. The site's own chat does two of the three things on it: `/api/chat` stores its instructions, and the suggested questions are answered by hand.

A call costs the hourly rate on Zuhayr's Upwork profile. `src/constants/call.ts` has the rate and the lengths, and everything that names a price reads it from there. The form asks for a time in the next ten days, starting between ten in the morning and eleven at night in Islamabad, and shows it in the visitor's own time. Nothing is charged on the site. On the Upwork copy the same section writes a message to send on Upwork.

## Small things

- Zuhayr's name in the header turns into Urdu under the mouse, wiped from right to left.
- The page you are on has a brush stroke under it in the menu.
- The contact section gives the time in Islamabad, how far that is from the visitor, and when to expect an answer. A message that has not been sent waits in the tab.
- The end of each project shows the next one on its laptop.
- A button on the Play page puts a Z on every heading of the site until the tab is closed (`z-site.tsx`).
- A phone knocks when a laptop lands in the game, and there is a note in the console.
- The chair looks where the mouse goes, and spins when it is pressed. The standing lamp has a cord to pull.
- The stickers on the laptop lid can be moved around.

A new one should be about Zuhayr or save the visitor some work. If it does neither, leave it out.

## Rules

These keep the site from looking or reading like a template.

- No small label above a heading, no numbered sections, no all-caps labels, no arrows on links.
- No grid of matching rounded cards, no gradient text, no glass, no glow, no coloured stripe down the side of a box.
- Nothing fades up as it enters the window.
- Say what a thing is. No "not this but that", no slogans at the end of a paragraph, no dashes joining sentences.
- Every number can be checked, by a link or on a public profile. Reviews are word for word, with "…" where a sentence is left out.
- A button says what it does, in the same words everywhere.

## What was used

- [three.js](https://threejs.org) for the room and the game, [Motion](https://motion.dev) for small movements, [Base UI](https://base-ui.com) for the chat window, the toggles and the colour picker, and the [AI SDK](https://ai-sdk.dev) for the chat.
- [threejs-skills](https://github.com/cloudai-x/threejs-skills) for light, shadow and speed, and [ResumeSkills](https://github.com/Paramchoudhary/ResumeSkills) for the CV.
- [Impeccable](https://github.com/pbakaus/impeccable) and Anthropic's [frontend-design](https://github.com/anthropics/skills) for direction and critique. `npx impeccable detect <url>` checks a running page.
- [Emil Kowalski's skills](https://github.com/emilkowalski/skills) for motion.
- Vercel's [web-design-guidelines](https://github.com/vercel-labs/agent-skills) for accessibility and forms.
- [Humanizer](https://github.com/blader/humanizer), [stop-slop](https://github.com/hardikpandya/stop-slop) and [taste-skill](https://github.com/Leonxlnx/taste-skill) for the writing.

## Directions already tried and turned down

All of them are in the git history. The lesson from them is that the picture has to be Zuhayr's own work, and that no single product should stand for all of it.

1. **"The Interview".** A quiet editorial layout with an avatar. It read as basic.
2. **"Made of light".** A near-black ground, one orange accent and a name lit by a WebGL lamp. It read as generated.
3. **"I land the plane".** The page as a flight, with an arrivals board and a boarding pass. The aeroplane theme was not liked.
4. **The workspace.** A coder's windows, first on green and then on blue, with a chat, a cloned voice and a tool that drafted a product from a prompt. Blue stayed.
5. **One product taken apart.** The opening was Yip in four layers, with nothing to use or play with. It gave one product most of the site.
6. **The blue desk.** The desk as it is now, in pale and strong blue, with one wide grotesque for the headings. The font and the colours looked like every other new site, and the pages said little about the person.
