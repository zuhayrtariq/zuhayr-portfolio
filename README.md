# zuhayrr.com

The portfolio of Zuhayr Tariq, a full-stack developer in Karachi. It is a Next.js 16 app on Vercel. [DESIGN.md](DESIGN.md) explains how it looks and why.

## Run it

```bash
npm install
cp .env.example .env.local   # keys for the contact form and the chat
npm run dev
```

## Change what it says

All the facts are in `src/constants`, and the pages, the search markup and `llms.txt` read them from there.

| File | What is in it |
| --- | --- |
| `projects.ts` | Every project. One with a `slug` gets its own page. |
| `record.ts` | The Upwork numbers, reviews and contract dates. The home page draws its chart from them. |
| `history.ts` | Jobs, degrees and the gold medal. |
| `places.ts` | The story on the About page, and where each part of it is on the map. |
| `personal.ts` | What the chat says about Zuhayr as a person. |
| `strengths.ts` | Why to hire Zuhayr, and what they do best. The chat, `llms.txt` and the books in the tour use them. |
| `hire.ts` | What Zuhayr takes on and what it costs, on the Hire page. |
| `faq.ts` | The questions clients ask, for the chat and `llms.txt`. |
| `tour.ts` | What is said in each part of the 3D tour, and on the cards of the things in the room. |
| `trailer.ts` | The moments of the tour that its silent film shows, and how long each of them is. |
| `focus.ts` | The `/upwork/...` home pages made for one kind of job. |
| `call.ts` | The hourly rate and how long a paid call can be. |
| `stickers.ts` | The tools on the laptop lid, and the day the site's packages were last updated. |
| `site.ts`, `tools.ts` | Contact details and the list of tools. |

The chat reads the same files, so it learns a new fact as soon as the site has it.

## Two looks

The site has a casual look and a professional one, and visitors can switch. `?look=professional` at the end of any address opens it in that look. `?for=Sarah` at the end of the home page's address greets whoever opens it by name, on the two monitors and in the opening line, and the two can be joined: `/?for=Sarah&look=professional`. `src/themes` has what differs between them, and [DESIGN.md](DESIGN.md#two-looks) explains the rest.

## Two copies of the site

`/upwork` is the same site for clients who come from an Upwork proposal. Upwork doesn't allow contact outside it before a contract starts, so nothing there shows an email address, a phone number, a social link or a form that asks for either. Booking a call there writes a message to send on Upwork.

## The 3D tour

`/room` is a page of its own, where a visitor walks through Zuhayr's room. Its words are in `src/constants/tour.ts`, the page is in `src/components/room` and the 3D is in `src/lib/room`. The model, the light, the people, the cat and the sounds are ready-made files in `public/room`. [scripts/room](scripts/room/README.md) says how to make them again, and [DESIGN.md](DESIGN.md#the-tour) explains the idea.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run looks` | Writes `src/themes/looks.css` from the two theme files. Run it after changing one of them. Add `-- --check` to see whether it is up to date. |
| `npm run check` | Opens every page of a running build at laptop and phone size and in both looks, and reports broken links, errors, sideways scrolling and any contact detail on an Upwork page. |
| `npm run bake` | Draws the 3D stills in `public/desk`: the room, its shadows, and a laptop for every product. Add `desk`, `floor`, `still`, `pile` or `products` to draw only those. |
| `npm run stills` | Takes the pictures of the 3D tour in `public/room`, and its link preview. Add `still`, `evening`, `preview` or the name of a chapter, such as `cv`, to take only those. |
| `npm run trailer` | Films the tour for the home, Work, About and Lab pages, in `public/room/trailer*`. Add the name of a chapter, such as `cv`, to film only that one again. The whole film takes about 12 minutes on four cores. Needs ffmpeg. Run it after a change to how the room looks. |
| `npm run medal` | Draws the gold medal in `public/images`. |
| `npm run images` | Draws the icons and the link preview again. |
| `npm run film film.mp4` | Films the room, screen by screen, until the lights go off. Needs ffmpeg. |
| `npm run cv` | Builds `public/cv.pdf` from `scripts/cv.html`. |
| `npm run indexnow` | Tells Bing that pages changed. Run it after a deploy. |
| `node scripts/capture-work.mjs [slug]` | Takes a new screenshot of a live project. `capture-work-long.mjs` takes the whole page. |
