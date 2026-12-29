# The files of the 3D tour

Everything in `public/room` is made by the scripts in this folder: the model, the light in it, the two people, the cat, the patterns, the sounds and the pictures. The files are kept in the repository, so none of this is needed to run the site or to change its words.

## Before the first time

The model is built with Blender's Python module, which takes about 1 GB. It needs Python 3.13, and the sounds need [ffmpeg](https://ffmpeg.org). Work in a folder outside the repository, which the commands below call `$work`.

```bash
python3.13 -m venv $work/venv
$work/venv/bin/pip install -r scripts/room/requirements.txt
alias py=$work/venv/bin/python
```

## The room and its light

| Step | Command | What it does |
| --- | --- | --- |
| 1 | `node scripts/room/export-desk.mjs $work/desk.glb` | Takes the desk, the chair, the lamp, the suitcase and the rug from the home page, which are modelled in `src/lib/desk`. |
| 2 | `py scripts/room/model.py $work/desk.glb $work/room.blend` | Builds the rest of the room around them. The sizes at the top of the file are in metres. |
| 3 | `py scripts/room/gather.py $work/room.blend $work/gathered.blend` | Takes away what nobody can see and lays out where the light is stored. |
| 4 | `py scripts/room/bake.py $work/gathered.blend $work/light 128` | Works out how each of the ten lights falls. The last number is how carefully. With 128 it takes about 45 minutes on four cores, and a lower number is quicker and grainier. Names of lights after it make only those. |
| 5 | `py scripts/room/textures.py $work/out $work/room.blend` | Draws the patterns: the floorboards, wood, plaster, cane, and the prints on the cushions. |
| 6 | `py scripts/room/finish.py $work/gathered.blend $work/light $work/out` | Writes `room.bin` and the light as pictures. |
| 7 | `cp $work/out/* public/room/` | |
| 8 | `npm run stills` | Takes the pictures of the page and its link preview again. |

After a change to the model, run everything from step 2 on. Two builds are never exactly the same, and the light only fits the build that it was worked out for.

## The people

`py scripts/room/rig.py host public/room/host.bin` builds Zuhayr, and `guest` builds the visitor. `people.py` has their bodies and clothes, `heads.py` their faces, `hair.py` their hair, and `clay.py` is what all of it is modelled with. How they move is worked out in the browser, in `src/lib/room/person.ts`, and their hair and skin are drawn in `src/lib/room/people.ts`.

## What is made on the page

Zuhayr's gold medal, the picture of Istanbul and the glass of tea on the shelf are not in the model. `src/lib/room/keepsakes.ts` builds them when the page loads, so they can be changed without working out the light again. Muezza's bowl, her tin of food, the padel racket and the ball are made in `src/lib/room/hers.ts` in the same way. The model still has an older medal under the degree, because its shadow is part of the light on the wall. `src/lib/room/interior.ts` takes that one down.

## Muezza

`py scripts/room/coat.py public/room/muezza.bin` builds Zuhayr's cat. `cat.py` has her shape, her colours, and which way her fur lies and how long it is on every part of her. `coat.py` hangs her on her bones and writes her for the page. The fur itself grows in the browser, in `src/lib/room/fur.ts`. How she moves is in `src/lib/room/cat.ts`, and what she does is in `src/lib/room/prowl.ts` for the tour and in `src/lib/desk/muezza.ts` for the home page, which loads the same file.

## The sounds

`py scripts/room/sounds.py FluidR3_GM.sf2 Purring_cat.oga Meow_of_a_pleading_cat.oga public/room` writes one file with every note and noise, and a list of where each of them starts. Muezza's purr and meow are made from two recordings on Wikimedia Commons that are in the public domain, [Purring cat](https://commons.wikimedia.org/wiki/File:Purring_cat.oga) and [Meow of a pleading cat](https://commons.wikimedia.org/wiki/File:Meow_of_a_pleading_cat.oga). The melodic instruments and the drum kit are single notes from [Fluid (R3)](https://packages.debian.org/fluid-soundfont-gm), which is under the MIT licence. Its notice is in `public/room/CREDITS.txt` and has to stay there. The tabla, the drone and the noises are worked out in the script. The music itself is written in `src/lib/room/music.ts`.

## Zuhayr's voice

`npm run voice` records every line of the tour and of the things in the room with [ElevenLabs](https://elevenlabs.io), in the voice whose ID is in `ELEVENLABS_VOICE_ID`, and needs `ELEVENLABS_API_KEY`. Both can be in `.env.local`. It writes one MP3 per line to `public/room/voice` and their lengths to `src/constants/voice.json`.

A recording is named after its line (`nameOf` in `src/lib/room/lines.ts`), so a line that is reworded has none until the command has run again, and is only shown as text until then. The command records what is missing and removes what nobody says any more. `npm run voice -- --list` shows the lines and what is missing without recording anything, and `-- --again` records everything again.

The voice is played by `src/lib/room/voice.ts`. While sound is on, a moment of the tour lasts at least as long as its recording.
