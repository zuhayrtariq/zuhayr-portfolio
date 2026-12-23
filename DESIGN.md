# Design

## The idea

**Zuhayr Tariq builds whole products.** The home page proves it by taking one apart.

It opens on Yip, a pet adoption platform Zuhayr built alone, as a stack of four thick slabs: the website, the accounts, the API and the listings. Scrolling goes down through them. The last slab turns to face the window and fills it with 48,300 dots, one for each pet on Yip when the screenshots were taken, and the dots draw Pippa, the pet of the day.

The rest of the home page is quiet. The opening is the only part that moves with the scroll.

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

A product's page, its band on the Work page and its part of the home page all stand on that product's own colour, set as `ground` in `src/constants/projects.ts`.

## Type

Special Gothic Expanded One for headings and Special Gothic for everything else. Headings are sentence case. Body text is 19px and lines stay under about 65 characters.

## Slabs

`src/components/slab` draws one slab in CSS 3D: a face, two sides and a name on the front edge. There is no WebGL and no 3D library. Everything is measured in `--k`, a hundredth of the slab's width, so a scene scales by changing one number. The home page uses slabs for Yip and for three of the products under it.

`src/components/descent` is the opening. `pose.ts` holds the five views and is the only place that decides where anything is. The server renders the first view, so the page is complete before any script runs.

With reduced motion turned on, or without JavaScript, the stack stands still and the four layers are read as a list under it.

## Pages

| Page | What it is for |
| --- | --- |
| `/` | The opening, four more products, smaller projects, clients, how a project goes, who Zuhayr is, contact |
| `/work` | Every project |
| `/work/[slug]` | What one product does, what Zuhayr did on it, and its whole front page |
| `/about` | Jobs, degrees, tools and the questions clients ask |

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

- [Impeccable](https://github.com/pbakaus/impeccable) and Anthropic's [frontend-design](https://github.com/anthropics/skills) for direction and critique. `npx impeccable detect <url>` checks a running page.
- [Emil Kowalski's skills](https://github.com/emilkowalski/skills) for motion.
- Vercel's [web-design-guidelines](https://github.com/vercel-labs/agent-skills) for accessibility and forms.
- [Humanizer](https://github.com/blader/humanizer), [stop-slop](https://github.com/hardikpandya/stop-slop) and [taste-skill](https://github.com/Leonxlnx/taste-skill) for the writing.

## Directions already tried and turned down

All of them are in the git history. The lesson from the last three is that the picture has to be Zuhayr's own work and not a metaphor for it.

1. **"The Interview".** A quiet editorial layout with an avatar. It read as basic.
2. **"Made of light".** A near-black ground, one orange accent and a name lit by a WebGL lamp. It read as generated.
3. **"I land the plane".** The page as a flight, with an arrivals board and a boarding pass. The aeroplane theme was not liked.
4. **The workspace.** A coder's windows, first on green and then on blue, with a chat, a cloned voice and a tool that drafted a product from a prompt. Blue stayed. The rest went when the site dropped everything that looked or read as AI.
