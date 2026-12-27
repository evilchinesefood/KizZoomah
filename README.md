# MariaZuma

A candy-colored orb shooter for phones, in the style of Zuma. Kizzy the cat sits on a frosted donut and fires shiny orbs into a rolling chain. Match three or more before the chain reaches the hungry gumdrop.

- 30 adventure levels in ten worlds, with three lives and an extra life every 50,000 points
- Endless mode on any unlocked track
- Six songs, and sound effects tuned for phone speakers
- Works upright or sideways, by tapping or by holding and sliding to aim
- Saves automatically, including in the middle of a level
- Plain HTML, CSS and JavaScript: no build step, no dependencies, no accounts, no tracking

## Run it

```
python3 -m http.server 8123
```

Then open http://localhost:8123.

## Host it

Upload these to any static web host, keeping the folders as they are: `index.html`, `manifest.webmanifest`, `sw.js`, `css/`, `js/`, `fonts/`, `icons/`.

Over HTTPS the game also works offline after the first visit. On an iPhone, open it in Safari and choose Share, then Add to Home Screen.

Progress is stored in the browser, so it does not follow the player to a new address or another phone.

## Change it

| What | Where |
| --- | --- |
| Kizzy's fur, eye, nose and collar colors | top of `js/kizzy.js` |
| Speeds, colors, difficulty and world looks | `js/levels.js` |
| Track shapes | `js/tracks.js` |
| Game rules and scoring | `js/engine.js` |
| Orb colors and patterns | top of `js/orbs.js` |
| Songs, written as notes | `js/songs.js` |
| Instruments and sound effects | `js/synth.js` |
| How loud each sound plays | `js/audio.js` |

Add new worlds at the end of the list: saved games remember levels by number.

If you add a file, list it in `sw.js` so it is available offline.

## Check it

```
npm test                          # game rules, track shapes and sounds
node tools/bot.js 24 1.5 4        # win rates for an average player
node tools/bot.js 24 1.0 2        # and for a skilled one
node tools/check-tracks.js a.svg  # draws every track
node tools/ui-check.js            # touch and saving checks (needs Playwright and the server above)
node tools/listen.js wavs         # loudness of every sound, saved into the folder wavs (same needs)
```

Fonts are Titan One and Fredoka, both under the SIL Open Font License (see `fonts/`). All art and sound is original and generated in code. This is a personal fan project and is not affiliated with PopCap or EA.
