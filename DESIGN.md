# Design

## The idea

**Zuhayr Tariq builds whole products, and this is the desk they are built at.**

The casual home page opens on Zuhayr's room in 3D, with the things that are really on the desk, a white L shape like Zuhayr's real one: a Mac mini, two monitors on their arms and three laptops. In front of it is their own gaming chair, modelled from a photo. Behind it stands Zuhayr's name in Urdu, and on it are a photo from Paris, which opens the About page, and the gold medal from university. The rug is a kilim, and the suitcase has stickers from Zuhayr's trips. Once the room is there, Zuhayr walks in, sits down on the chair and waves, so the page that says “I’m Zuhayr. This is my desk” has Zuhayr at it. Each screen shows a different product. Pressing a screen or its name flies to it, and Escape or “Back to the desk” flies back. On a phone one button steps through the five. Scrolling only ever scrolls: it leaves the room for the next section, as it does on any page. No product gets more room than the others.

Right after the products, both looks show a silent film of the 3D tour, with a way into each of its six parts. No other page shows as well what Zuhayr can build, so nobody should have to look for it. Then comes the record: every Upwork contract since April 2025, drawn to scale, with what a client wrote under the contract it was written about. It stands where other sites have a list of reasons to hire somebody. `src/constants/record.ts` has it. The six strengths in `src/constants/strengths.ts` are for the tour, the chat, `llms.txt` and the CV.

The work is presented plainly: what it is, what Zuhayr did, a link. The rest of the site is about a person, and says so in the first person. There is the story of how Zuhayr got here, a suitcase with a sticker for every country they have been to, a chat to ask things in, a planner that writes the first lines of a message, a laptop lid with a sticker for every tool, a way to book a paid call, and a Lab page with a tool a visitor can use.

Each thing is said in one place, and in one or two sentences where that is enough. A section that repeats another one, or that needs explaining before it helps a client, is left out.

Nothing personal is made up. What is on the site comes from Zuhayr's own profiles, photos and old sites, and the chat says so when it doesn't know.

## Who it is for

Founders and product teams who opened a link and will decide in a minute or two whether to write. Many arrive from an Upwork proposal, so there are two copies of the site: the normal one, and `/upwork`, which has no way to make contact except through Upwork. `npm run check` tests that promise.

## Two looks

A visitor can choose how the site is dressed. The switch says Casual and Professional, with a T-shirt and a shirt and tie on it. It is in the header, at the end of every page, and on a phone at the bottom of the opening.

- **Casual** is what everybody sees first. It is the room in its own colours and its own type. Only the design is casual. The words are professional.
- **Professional** has a design of its own, and is not the casual one in other colours. It opens on navy with the real front pages of five products side by side, and the one that is pointed at opens up until it can be read. After that come the film of the tour and the record on Upwork. Everything shown is the real thing: a page, a date, an amount.

Both looks have the same professional voice, and nothing is true in one and missing in the other. The addresses are the same, and an address that ends in `?look=professional` opens in that look, which is useful in a proposal. The choice is kept on the visitor's device. Without JavaScript the page is the casual one.

A link can also carry a name. `/?for=Sarah` says “Hello Sarah” in the opening line of both looks, and in the casual one the two monitors say it before they show the products. It is meant for the link in a proposal. `src/lib/visitor.ts` keeps only letters and the marks that names have, at most 24 of them, so a link can't put anything else on the page.

How it works:

- `src/themes/casual.mjs` and `professional.mjs` hold everything that differs in colour, type and size. They are an [Astryx](https://github.com/meta/astryx) theme family, and `npm run looks` writes them out as `looks.css`. Changing `data-astryx-theme` on the page changes the look. `globals.css` hands the values to Tailwind, so a class such as `bg-ground` is right in both.
- `src/components/site/look.tsx` is the switch. It also has `useLook`, for the parts that a script draws.
- `src/components/plain` has the sections that only the professional look uses. `data-only` keeps a part to one look, and `data-part` names what it is about. When somebody switches in the middle of a page, the part with the same name in the other look takes its place, so they go on from there.
- What a visitor fills in is shared: the call, the contact form and the chat. Tailwind has `professional:` and `casual:` for the classes that differ.
- The room on the home page is casual only. `desk.tsx` doesn't fetch three.js in the professional look, and starts when somebody switches. `ROOM_COLOURS` in `src/lib/desk/colours.ts` has the 3D on the Lab page in both.

Something new has to be looked at in both. Zuhayr's photos stay small in both: a print or a portrait, never a whole opening or half a section.

## Colour

This is the casual look. The professional one is at the end of this part.

The colours are chosen for a client who has to trust the page before reading it: navy text on warm paper, and one marigold button. Navy is the colour that people already know from banks, contracts and letterheads. The room stays as colourful as it is, and the page around it steps back. The site itself has eight, and a ninth for when the lights are off. Every other colour on it belongs to a product or to the room.

| Name | Value | Token | Used for |
| --- | --- | --- | --- |
| Paper | `#f4ecdc` | `ground` | The ground of the site |
| Ivory | `#fbf6ea` | `pale` | Quiet sections |
| Navy | `#14213d` | `ink` | Text, the contact section, the footer, the table |
| Marigold | `#f7b027` | `bright` | The main button, and nothing else |
| Blue | `#2447b8` | `strong` | Contracts that are still running, and the one thing in a section that matters most |
| Sky | `#cfdaf0` | `second` | The second colour: the Lab and the ground behind the tour |
| Crimson | `#d6233d` | `sign` | The name in Urdu, and nothing else |
| White | `#ffffff` | `white` | Lists |
| Night | `#0b1428` | `night` | The ground of the opening with the lights off, and nothing else |

Marigold is the only bright colour, so the button is the first thing anyone sees in a section, on paper, on white and on navy alike. `.button` in `globals.css` is that button. Nothing else on the page may be marigold, or the button stops standing out.

A product's page and its band on the Work page stand on that product's own colour, set as `ground` in `src/constants/projects.ts`. The colours of the things on the desk are in `src/lib/desk/colours.ts`.

A visitor can change Paper and Ivory on the Lab page. `src/constants/grounds.ts` has the six pairs, and all of them were checked for contrast with Navy. Marigold is not one of them, because the button would disappear on it. A new use of either colour has to go through `--color-ground` or `--color-pale`, or it will stay paper. The professional look keeps its own colours, so the choice is not offered there.

The professional look is navy and white with the same marigold button. Navy is the ground of the opening, the contact section and the footer, and it is what makes the white product pages stand out. The products bring the other colours.

| Name | Value | Token | Used for |
| --- | --- | --- | --- |
| Navy | `#14213d` | `ink` | Text, the opening, the contact section |
| White | `#ffffff` | `white` | The ground of most sections |
| Chalk | `#f1f3f7` | `pale` | Quiet sections |
| Mist | `#e4e8ef` | `second`, `ground` | How a project runs, and empty squares |
| Blue | `#2447b8` | `strong` | The one thing in a section that matters most |
| Marigold | `#f7b027` | `bright` | The main button, and nothing else |

## Type

- **Rakkas** for headings. It was drawn for Arabic and Latin together, after the lettering on Egyptian film posters, so the English letters have a brush in them too.
- **Alegreya Sans** for everything else, in medium and bold. Body text is 21px, because the letters are small for their size, and lines stay under about 65 characters.
- **زہیر طارق** is drawn from Lalezar and kept as one shape in `src/components/site/urdu-name.tsx`, so no font is loaded for it. The two dots under the ی must always show. Without them the first word is a different word. Nothing on the desk may cover them.

Headings are sentence case.

The professional look has one typeface for everything, **Anek Latin**, a little heavier in the headings. It comes from a family that was drawn for the scripts of South Asia, by the same people as Baloo. Its letters are large for their size, so body text is 18px. The name is drawn from **Noto Nastaliq Urdu**, the hanging hand that Urdu books and newspapers are set in, and it is kept as a shape too. Only visitors who choose this look download its font.

## The room

This is the room on the home page. The tour has one of its own, which the next chapter is about. Everything here is modelled in code with three.js, in `src/lib/desk`, and there are no model files.

- `colours.ts` has the colour of everything, `parts.ts` makes the objects on the desk and `studio.ts` puts them there. `chair.ts` is the gaming chair, `room.ts` is the rest of the room, and `lights.ts` is the daylight, the two lamps and the dark. Units are decimetres.
- `view.ts` holds the camera positions. It is the only place that decides what a stop looks like.
- `src/components/desk` is the opening. The server sends a still picture and the words, so the page is complete before any script runs, and three.js loads after it. The still and the 3D picture have to line up, so `--unit`, `--x` and `--y` in `desk.module.css` must match `unitOf` and `opening` in `view.ts`.
- The name in Urdu is part of the page and not of the 3D. `createWall` in `view.ts` works out the CSS that keeps it on a wall behind the room while somebody looks around.
- `zuhayr.ts` is Zuhayr, the same figure as in the tour (`public/room/host.bin`, and `person.ts` in `src/lib/room` moves it). They walk in from the right after the first picture, turn their back to the chair with two steps and sit down in the same movement, with a hand on each armrest. Then they wave and say hello. From then on the chair is theirs: they turn it a little towards the words, so that it shows that they sit, and after the pointer when it stays off to one side. Their head is there first, and their feet walk the chair round. A press makes them wave again. When somebody spins the chair they go round with it, with their feet off the floor until it has nearly stopped.
- `small.ts` is Zuhayr once more, small, in a picture of their own in the corner of the page below the room and the film (`src/components/home/small-me.tsx`). They walk in from the edge of the window, wave, and say one line about the part of the page that is in view, which is in `LINES`. Each line comes up by itself once and goes after a few seconds, and after that a press on the figure asks for it. When a message or a request for a call has been sent, they throw both hands up (`src/lib/sent.ts`). “Hide me” sends them off and leaves a small button to bring them back, and the choice is kept on the visitor's device. They stand in the margin where there is one. Where there is none, a link or a box that lies under them still answers to a press. They are part of the casual look only, like the room, and stay away with reduced motion. `host.ts` reads the figure once for both.
- The figure's trousers are taken in under the jumper, and the hem of the jumper is not pulled in front of the lap (`TUCKED` in `src/lib/room/people.ts`), so neither shows through the other when somebody sits.
- `muezza.ts` is Zuhayr's cat, who is the same model as in the tour. She comes in after Zuhayr, sits on the rug, lies down and jumps onto Zuhayr's lap, where a hand strokes her. On a narrow window she goes straight to the lap, because the buttons cover the rug there. If Zuhayr could not be loaded, the chair is hers as it was.
- `living.ts` has what the two of them share: the light of this room on them, and the soft shadows they throw. The still has neither of them, so nothing changes at the moment when the 3D takes over.
- `npm run bake` draws the shadows, the still and the laptop pictures of every product. Run it after changing the room or a screenshot. `npm run bake floor still` draws only those two.

Dragging looks around the room. On a wide window the view comes back far enough that nothing stands behind the words, and on a phone a sideways drag looks around while an upward one still scrolls. The switch turns the lights off, and then the lamps do the work.

Things in the room answer to being pressed. `createDesk` and `createRoom` list them, `scene.ts` moves them and `desk.tsx` writes the tag beside the mouse. The lamp on the desk follows the clock in Karachi and is on from six in the evening until six in the morning. None of it is the only way to anything: the photo and the notebook lead to pages that the menu has too.

With reduced motion turned on, without JavaScript or without WebGL, the still stays and the five products are a list under it.

## The tour

`/room` is a page of its own. The home page keeps the room it has, and both looks lead from there to this one. Work, About and the Lab each have a window on the part of the tour that belongs to them, the menu has the tour first, and every invitation to write to Zuhayr offers it to those who aren't ready to write.

A visitor in a blue jacket comes in through the door. Zuhayr gets up from the desk, greets them and shows them around, for about three minutes. Whoever opened the page only has to watch. The tour is short on purpose: every part has one thing to see and something that is fun to watch, and nobody is taken through a list. The five projects, the six strengths and the reviews are all in the room, for whoever wants to look around afterwards.

| Part | What happens |
| --- | --- |
| Welcome | Zuhayr hears the door and goes to meet the visitor. They wave, kneel down to Muezza, who is Zuhayr's cat, and shake hands |
| My work | The visitor sits down on Zuhayr's own chair and spins once all the way round. Then five products go over the two monitors, one after the other |
| How I use Claude | Claude Code follows a plan on one monitor, and the dashboard grows on the other. Then Muezza walks over the keyboard, and Claude asks whether that was her |
| My CV | The visitor opens it on the round table, where it becomes a world of folded paper. They jump in and walk from the first degree in Karachi to the work Zuhayr does there today |
| What clients say | One walk along the wall, from the record on Upwork to the review that the card quotes. Muezza sleeps under it |
| Your turn | The visitor throws a ball for Muezza. Then the three of them stand together for a photo, which can be saved, and the camera shows the whole room. The card has the button to get in touch and one to look around |

- **The words.** `src/constants/tour.ts` has all of them, and takes its facts from the other files in that folder. Each text stays for as long as it takes to read it. One can stop, go back, go on, or choose a part from the strip below.
- **The people.** Both are cartoons, modelled for this page. Zuhayr's figure was shaped after photos of them, which are not in the repository: the round jaw, the thick brows, the hazel-brown eyes, the loose dark curls (`heads.py`, `hair.py`). Large eyes, soft shapes and even skin keep both faces friendly. An earlier version with realistic lids, painted shade and stubble looked stern, so none of that comes back. It sits in the chair from the photo. They walk, sit, reach and turn pages by working out where a hand or a foot has to be, so every step lands on the floor and every hand is on what it holds. Their eyes go to what they look at before the head follows, and the lids come down with them.
- **The guide.** Zuhayr is a host and not somebody at a computer: they look at the visitor, smile, offer the seat, and show things with an open hand and never with a finger (`guide.ts`, `manners.ts`). Whatever the visitor uses stays in the middle of the picture, and Zuhayr stands where they hide neither it nor the way there.
- **The cat.** Muezza was modelled from two photos of her, which are not in the repository. Her coat is short fur in layers with thousands of single locks over it, and every lock follows the body under it (`fur.ts`). The ends of her hairs are see-through, which is what makes her outline soft. She has something to do in every part: she types on the keyboard, looks over the paper CV like a giant, sleeps under the reviews, runs after the ball and poses for the photo. When somebody looks around by themselves, she follows them or goes to one of her places (`prowl.ts`), and anybody can stroke her.
- **The light.** Each of the ten lights in the room was worked out on its own in Blender. The page adds them up again, each as strong and in the colour that the hour asks for (`hours.ts`). The tour starts in the afternoon and ends at night, and the lamps come on as it gets dark. The window shows Karachi: the dome of the Mazar-e-Quaid, the towers, the ships on the Arabian Sea and the lights of the city at night.
- **The music.** Six records were written for this page, and the page plays them note by note (`music.ts`): Afternoon sun, Evening flute, Night shift, Mountain road, Waltz for Muezza and Departures. Each has its own key, speed and instruments, so that nobody takes one for another. Every part of the tour puts on its own record. Inside the CV the bells take over. The name of the record that plays is under the switch for the sound. The needle goes down after somebody has pressed the button, never before, and the switch at the top turns all sound off.
- **The camera.** It goes around things and not through them. When it looks over somebody's shoulder, it changes sides in front of their face, so what they look at fills the picture for a moment. If there is no room for that, or something else is in the way, the next picture comes up through the old one instead. With reduced motion it always does that.
- **Looking around.** Anybody can take over and walk the visitor around: with the arrow keys, by pressing the floor, or by choosing one of the names in the room. The laptop, the books, the frames on the wall and the printer open: the card offers what is in them, such as the five projects, and the visitor picks what to see (`THINGS` in `tour.ts`, `OPENS` in `acts.ts`). Zuhayr comes along, shows whatever was chosen, and makes room when somebody comes too close. Choosing Zuhayr makes them sit down and listen, and Muezza jumps on their lap. The time of day has a slider. The names are buttons in the page, so all of it works with the keyboard, and a screen reader can read them out.
- **Two looks.** The room is the same in both. The ground behind it, the type and the card belong to the look, as everywhere else.
- **Caring for Muezza.** Pressing Muezza, also in the middle of the tour, makes the visitor stroke her. They can also feed her and throw a padel ball for her. When the visitor shakes the tin, she comes running from wherever she is, and after three bowls she is full for a while. She chases the ball, pats it a few times and sends it back. While somebody plays with her, pressing the floor throws the ball there (`hers.ts` has the things, `prowl.ts` what she does and `acts.ts` what the visitor does). `/room#muezza` leads straight to her.
- **The photo.** Zuhayr, the visitor and Muezza come together under the name on the wall, and the page counts to three. `experience.ts` draws that one picture in its own size, whatever the window is, `print.ts` puts it on paper, and `photo.tsx` offers it to save or to share. It never leaves the browser unless the visitor sends it. On the Upwork copy there is no address on it.
- **Full screen.** The button in the top bar, or the F key, gives the whole screen to the picture (`cinema.ts`). The words stand at its foot like subtitles, and the controls go away until somebody moves, touches the screen or presses a key. Safari on the iPhone has no full screen for pages, so there the same view fills the window.
- **The film.** `npm run trailer` films ten moments of the tour, 34 seconds together and without sound, and `src/constants/trailer.ts` says which. `film.tsx` plays them on the other pages, only while they are in view, and always with a button to stop. With reduced motion or a data saver turned on, nothing of the film is fetched until somebody presses that button. On the home page the strip under it follows the film, and `scene.tsx` shows one part of it on a page that is about that part.
- **Addresses.** `/room#cv` starts the tour at the CV, and each of the other parts has an address like it. `/room#projects`, `/room#why` and `/room#muezza` leave out the tour and go straight to the laptop, the books or the cat.
- **Without 3D.** The server sends a picture of the room, and under it the whole tour in pictures and words. A search engine, a browser without WebGL and somebody who would rather read all get the same content. With reduced motion or a data saver turned on, nothing of the 3D is fetched until somebody presses the button.
- **Speed.** Phones start with a simpler picture (`TIERS` in `stage.ts`). If a device can't keep up, the page gives up picture points and effects step by step until it can. Nothing is drawn while the tab is hidden or a reader is further down the page. If a phone drops the picture in the background, the room is loaded again when somebody comes back.

`acts.ts` has what happens in each part and `director.ts` runs it. Units are metres here, unlike on the home page. [scripts/room](scripts/room/README.md) says how the model, the light, the people, the cat and the sounds are made. After a change to how the room looks, `npm run stills` takes the pictures again.

## The chat

`/api/chat` answers from the facts in `src/constants` and nothing else. It tries Claude, then OpenAI, and if neither has a key or an answer, it picks the closest answer that is already written on the site. The suggested questions never call a model. The panel says that an AI writes the answers.

On the Upwork copy, `contact-guard.ts` also takes any address, number or link out of an answer before it is sent.

## Pages

| Page | What it is for |
| --- | --- |
| `/` | The room in the casual look and five products in the professional one. Then in both: the film of the tour, the Upwork contracts, a bit about Zuhayr, booking a call, contact |
| `/work` | Every project. In the professional look it is a list of names, with the one that is pointed at beside it |
| `/work/[slug]` | What one product does, what Zuhayr did on it, and its whole front page, which opens at its real size when it is pressed |
| `/about` | The gold medal, with the row from the university’s list. Then where Zuhayr studied and worked, the tools and how AI is used, and what they do outside work: padel, travel and Muezza. In the casual look a suitcase carries a sticker for each country |
| `/hire` | What Zuhayr takes on and what it costs, for somebody who searched for a developer. It is linked from the footer, and the Upwork copy does without it |
| `/room` | The tour of the room in 3D, with music, and the same tour in pictures and words under it |
| `/lab` | A tool that puts your screenshot on the desk, an experiment with balance that stacks every project, and in the casual look the six colours. `/play` leads here |

The wall chart of contracts in the room is drawn to scale from the dates on Zuhayr's Upwork profile. Clients are not named.

## The bill and the call

The receipt that the printer in the room prints is worked out in `src/lib/ai-bill.ts` from Anthropic's published prices, which sit at the top of that file with the month they were checked. It is an example, and it is the only place on the site that goes into the cost of AI. Everywhere else the message is short: the best models, set up well, and Zuhayr reads every change.

A call costs the hourly rate on Zuhayr's Upwork profile. `src/constants/call.ts` has the rate and the lengths, and everything that names a price reads it from there. The lengths and prices are all that shows at first, and the form opens when somebody chooses one. It asks for a time in the next ten days, starting between ten in the morning and eleven at night in Karachi, and shows it in the visitor's own time. Nothing is charged on the site. On the Upwork copy the same section writes a message to send on Upwork.

## Small things

- Zuhayr's name in the header turns into Urdu under the mouse, wiped from right to left.
- The page you are on has a brush stroke under it in the menu.
- The contact section gives the time in Karachi, how far that is from the visitor, and when to expect an answer. A message that has not been sent waits in the tab.
- The end of each project shows the next one.
- The gold medal from university hangs at the top of its section and swings when it comes into view, and again when somebody brushes past it (`medal.tsx`). It was drawn for this site, and is not a picture of the real one.
- In the professional opening the page inside a strip follows the mouse down, so the rest of it can be seen without leaving.
- A front page that is pressed grows from the spot under the pointer to the size it has in a browser, and can be dragged (`front-page.tsx`).
- A phone knocks when a laptop lands on the stack, and a note in the console says what the site is made with.
- The chair looks where the mouse goes until Zuhayr sits on it, and then they turn it themselves. It spins when it is pressed. The standing lamp has a cord to pull.
- The Mac mini stands beside the photo, where it can be seen. Pressing it restarts the desk: every screen goes dark, the monitors say hello and give the time in Karachi, and the products come back one after the other (`RESTART` in `scene.ts`).
- Muezza watches the mouse and whatever moves on the desk. She closes her eyes when she is stroked, and stays on the chair while somebody spins it.
- The stickers on the laptop lid can be moved around.
- The site changes clothes from right to left, the way Urdu is written.
- In the 3D tour the clock on the wall shows the time in Karachi, the tea on the side table steams, and pressing the record player twice puts on the next record. The lamps and the sign can be switched on and off, and the globe turns. The gold medal under the degree swings out and knocks against the wall when somebody lifts its edge, and a picture of Istanbul stands on the shelf beside a glass of tea, for the semester there (`keepsakes.ts`). Muezza purrs when she is stroked, and louder the closer the camera is. Her bowl has her name on it, and the food in it goes down as she eats. In the picture she is marked with a paw, where everything else has a dot.

A new one should be about Zuhayr or save the visitor some work. If it does neither, leave it out.

## Rules

These keep the site from looking or reading like a template.

- No small label above a heading, no numbered sections, no all-caps labels, no arrows on links.
- No grid of matching rounded cards, no gradient text, no glass, no glow, no coloured stripe down the side of a box.
- Nothing fades up as it enters the window.
- Both looks are written the way Zuhayr would say it to one person: first person, plain, short sentences, no slang. It should read as a fluent person would say it: contractions are welcome, and a sentence that sounds translated is rewritten.
- No section that any developer could have: no list of reasons to hire, no steps of a process, no “What I can do for you”. Put a real contract, date, project or place there.
- No headings that praise, such as “I stand behind my work”. A sentence that would fit on somebody else’s site is cut.
- No lists of three for the sound of it.
- Every page below the home page ends with a way to write to Zuhayr (`src/components/site/invite.tsx`, or the link on a project's page).
- A strength is never stated alone. Beside it stands a number, a project or a client's own words.
- No wordplay on Zuhayr's initial, and nothing about earlier versions of the site.
- Say what a thing is. No "not this but that", no slogans at the end of a paragraph, no dashes joining sentences.
- Every number can be checked, by a link or on a public profile. Reviews are word for word, with "…" where a sentence is left out.
- A button says what it does, in the same words everywhere. The menu has shorter ones, because a phone has little space there.

## What was used

For the two looks:

- [Astryx](https://github.com/meta/astryx), Meta's design system, for the theme family. Only its theme tools are used. Its components bring a stylesheet of about 340 kB, and the site has its own.
- [Unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky (CC BY 4.0) for going through the professional look: one bright thing on a screen, and quiet weights.
- [Hallmark](https://github.com/Nutlope/hallmark) for choosing typefaces that aren't on every other site, for the rule that two sections in a row are never built the same way, and its `sloplint` for the code.
- [21st.dev](https://21st.dev) for two ideas, both built here from nothing: pictures that open up side by side, after its image accordions, and a picture that zooms from where it was pressed, after Zoomable Image by Fuma Nama.

For the 3D tour:

- [Blender](https://www.blender.org), through its Python module, for the model of the room and the light in it.
- [Fluid (R3)](https://packages.debian.org/fluid-soundfont-gm) by Frank Wen (MIT) for single notes of the pianos, the dulcimer, the sitar, the guitar, the marimba, the accordion, the flute, the strings, the bass and the drum kit. `public/room/CREDITS.txt` has its notice. The music and almost everything else that can be heard was made for the page.
- [Purring cat](https://commons.wikimedia.org/wiki/File:Purring_cat.oga) by Mysid and [Meow of a pleading cat](https://commons.wikimedia.org/wiki/File:Meow_of_a_pleading_cat.oga) by Heismark, both in the public domain, for Muezza's voice.

For the rest:

- [three.js](https://threejs.org) for the room and the stacking experiment, [Motion](https://motion.dev) for small movements, [Base UI](https://base-ui.com) for the chat window, the toggles and the colour picker, and the [AI SDK](https://ai-sdk.dev) for the chat.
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
7. **The professional look as a white model of the room.** The same page in plaster grey. It read as the casual site with the colour taken out, and Zuhayr's photo filled half a section.
8. **The wide map.** The About page had a map across the whole window, with a coloured sea and white land. It read inside out.
