# Design

## The idea

**Zuhayr Tariq builds whole products, and this is the desk they are built at.**

The home page opens on Zuhayr's desk in 3D, with the things that are really on it: a Mac mini, two monitors and three laptops. Each screen shows a different product. Scrolling goes from screen to screen, and pressing a screen or its name goes straight there. No product gets more room than the others.

The work is presented plainly: what it is, what Zuhayr did, a link. The rest of the site can relax. There is a chat to ask things in, a planner that writes the first lines of a message, and a Play page.

## Who it is for

Founders and product teams who opened a link and will decide in a minute or two whether to write. Many arrive from an Upwork proposal, so there are two copies of the site: the normal one, and `/upwork`, which has no way to make contact except through Upwork. `npm run check` tests that promise.

## Colour

The site itself has five colours. Every other colour on it belongs to a product.

| Name | Value | Used for |
| --- | --- | --- |
| Sky | `#a8cbff` | The ground of the site, taken from the sky in Zuhayr's portrait |
| Haze | `#dbe9ff` | Quiet sections |
| Blue | `#1f3fe0` | How a project goes, the timeline bars |
| Ink | `#0b1440` | Text, the main button, the contact section |
| White | `#ffffff` | Lists |

A product's page and its band on the Work page stand on that product's own colour, set as `ground` in `src/constants/projects.ts`.

A visitor can repaint Sky and Haze on the Play page. `src/constants/grounds.ts` has the six pairs, and all of them were checked for contrast with Ink. A new use of either colour has to go through `--color-sky` or `--color-haze`, or it will stay blue.

## Type

Special Gothic Expanded One for headings and Special Gothic for everything else. Headings are sentence case. Body text is 19px and lines stay under about 65 characters.

## The desk

Everything in 3D is modelled in code with three.js, in `src/lib/desk`. There are no model files.

- `parts.ts` makes the objects and `studio.ts` puts them on the table and lights them. Units are decimetres.
- `view.ts` holds the camera positions. It is the only place that decides what a stop looks like.
- `src/components/desk` is the opening. The server sends a still picture and the words, so the page is complete before any script runs, and three.js loads after it. The still and the 3D picture have to line up, so `--unit`, `--x` and `--y` in `desk.module.css` must match `unitOf` and `opening` in `view.ts`.
- `npm run bake` draws the shadows, the still and the laptop pictures of every product. Run it after changing the desk or a screenshot.

With reduced motion turned on, without JavaScript or without WebGL, the still stays and the five products are a list under it.

## The chat

`/api/chat` answers from the facts in `src/constants` and nothing else. It tries Claude, then OpenAI, and if neither has a key or an answer, it picks the closest answer that is already written on the site. The suggested questions never call a model. The panel says that an AI writes the answers.

On the Upwork copy, `contact-guard.ts` also takes any address, number or link out of an answer before it is sent.

## Pages

| Page | What it is for |
| --- | --- |
| `/` | The desk, smaller projects, clients, how a project goes, who Zuhayr is, the way into Play, contact |
| `/work` | Every project |
| `/work/[slug]` | What one product does, what Zuhayr did on it, and its whole front page |
| `/about` | Jobs, degrees, tools and the questions clients ask |
| `/play` | A game about stacking laptops, a tool that puts your screenshot on the desk, and the six colours |

The timeline of contracts is drawn to scale from the dates on Zuhayr's Upwork profile. Clients are not named.

## Rules

These keep the site from looking or reading like a template.

- No small label above a heading, no numbered sections, no all-caps labels, no arrows on links.
- No grid of matching rounded cards, no gradient text, no glass, no glow, no coloured stripe down the side of a box.
- Nothing fades up as it enters the window.
- Say what a thing is. No "not this but that", no slogans at the end of a paragraph, no dashes joining sentences.
- Every number can be checked, by a link or on a public profile. Reviews are word for word, with "…" where a sentence is left out.
- A button says what it does, in the same words everywhere.

## What was used

- [three.js](https://threejs.org) for the desk and the game, [Motion](https://motion.dev) for small movements, [Base UI](https://base-ui.com) for the chat window, the toggles and the colour picker, and the [AI SDK](https://ai-sdk.dev) for the chat.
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
