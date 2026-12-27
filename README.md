# MariaZuma

**[Play MariaZuma in your browser](https://dev.jdayers.com/mariazuma/)** · [Controls](#how-to-play) · [Run locally](#run-locally)

Kizzy the cat has a frosted donut for a perch, an orb in her paw and a spare on her collar. Shoot into the rolling chain to match three or more of the same color before it reaches the hungry gumdrop.

| Lollipop Lagoon | Choosing a world | Starlight Sundae |
| :---: | :---: | :---: |
| ![Kizzy aims a red orb across a heart-shaped track](screenshots/lollipop-lagoon.png) | ![Adventure shows the three tracks in Cupcake Canyon](screenshots/cupcake-canyon.png) | ![A chain winds around a star with a golden fish beside the bottom point](screenshots/starlight-sundae.png) |

## How to play

Fill the meter to stop new orbs from arriving, then clear the board. Try clearing a group between two orbs of the same color. They snap together across the gap and can start a second match. Shoot through a gap or hit the golden fish for bonus points.

| Action | Touch | Mouse and keyboard |
| --- | --- | --- |
| Fire | Tap the target | Click the target |
| Line up a shot | Hold and slide, then release | Move the mouse, then click |
| Swap with the collar orb | Tap Kizzy | Right-click or press Space |
| Cancel a shot | Slide back to Kizzy and release | Drag back to Kizzy and release |
| Pause | Tap the pause button | Press P or Esc |

**Adventure** takes you through 30 levels in ten worlds. Start with three lives and earn another every 50,000 points. If you run out, restart at the beginning of the current world.

**Endless** gives you one life on any unlocked track. Each round gets faster. Try to beat your best score for that track without disturbing your Adventure save.

Play in portrait or landscape. Both modes save automatically, even mid-level. Progress stays in the current browser on this site. Clearing site data also clears your saves.

## Play offline

Open the game online once and let it finish loading. The game caches its art, fonts and code for offline play. On iPhone, open the game in Safari and choose **Share → Add to Home Screen**. Music and sound effects have separate switches.

## Run locally

The game uses plain HTML, CSS and JavaScript. It runs without a build step or third-party libraries. There are no accounts or trackers. From the repository root, start a static server with Python 3.

```sh
python3 -m http.server 8123 --bind 127.0.0.1
```

Open [localhost on port 8123](http://localhost:8123/).

To host the game, copy `index.html`, `manifest.webmanifest`, `sw.js` and the `css/`, `js/`, `fonts/` and `icons/` folders to the same directory on an HTTPS site. Keep the relative paths intact. List new runtime files in [sw.js](sw.js) for offline play.

## Change the game

| To change | Start here |
| --- | --- |
| Kizzy’s fur, eyes, nose and collar | [kizzy.js](js/kizzy.js) |
| Worlds, level speeds and scoring targets | [levels.js](js/levels.js) |
| Track shapes | [tracks.js](js/tracks.js) |
| Matching, power-ups and scoring | [engine.js](js/engine.js) |
| Orb colors and patterns | [orbs.js](js/orbs.js) |
| Controls, menus and saves | [main.js](js/main.js) |
| Six songs, instruments and sound levels | [songs.js](js/songs.js), [synth.js](js/synth.js), [audio.js](js/audio.js) |

Append new worlds at the end of the list. Existing saves identify levels by number.

## Checks

With a current Node.js release, run the rules, track and sound tests directly. The two bot examples play 24 games per level with different delays between shots and different aiming accuracy.

```sh
npm test
node tools/bot.js 24 1.5 4
node tools/bot.js 24 1.0 2
node tools/check-tracks.js tracks.svg
```

The optional browser checks need the local server above and Playwright with Chromium. Use a second terminal to test touch controls, screen sizes and saved games. The last command measures loudness and writes audio samples to `wavs/`.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tools/ui-check.js
node tools/listen.js wavs
```

If the browser checks report connection resets, stop the local server and restart it with a larger queue for simultaneous page loads.

```sh
python3 -c 'import http.server as h; h.ThreadingHTTPServer.request_queue_size = 512; h.ThreadingHTTPServer(("127.0.0.1", 8123), h.SimpleHTTPRequestHandler).serve_forever()'
```

## Credits

MariaZuma is a personal fan project inspired by Zuma, with no affiliation to PopCap or EA. The original artwork and audio are generated in code. [Fraunces](fonts/fraunces-LICENSE.txt) and [Outfit](fonts/outfit-LICENSE.txt) are distributed under the SIL Open Font License.
