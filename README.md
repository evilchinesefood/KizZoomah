# KizZoomah 2.2.3

**[Play KizZoomah in your browser](https://dev.jdayers.com/kizzoomah/)** · [Controls](#how-to-play) · [Run locally](#run-locally)

[Kizzy the Snowshoe cat](screenshots/kizzy.png) has a sparkly pom-pom in her paws and a spare on her collar. Shoot into the rolling chain to match three or more of the same color before it reaches the candy chute.

| Lollipop Lagoon | Choosing a world | Starlight Sundae |
| :---: | :---: | :---: |
| ![Kizzy previews a shot on a heart-shaped track](screenshots/lollipop-lagoon.png) | ![Adventure shows the three tracks in Cupcake Canyon](screenshots/cupcake-canyon.png) | ![Zoomies are active on the star track](screenshots/starlight-sundae.png) |

## How to play

**On Home**, tap the ring to shoot a pom-pom, or hold and slide to pick a target. Match the color to pop a whole group. The ring refills and your saved game stays put. Tap Kizzy in the center to pet her. With the ring focused, press Enter or Space to shoot.

Fill the gold meter to stop new pom-poms from arriving, then clear the board. Try clearing a group between two pom-poms of the same color. They snap together across the gap and can start a second match. Shoot through a gap or hit the golden fish for bonus points.

| Action | Touch | Mouse and keyboard |
| --- | --- | --- |
| Fire | Tap the target | Click the target |
| Line up a shot | Hold and slide, then release | Move the mouse, then click |
| Rapid fire during Zoomies | Hold and sweep | Hold the mouse button and sweep |
| Swap with the collar pom-pom | Tap Kizzy | Right-click or press Space |
| Cancel a shot | Slide back to Kizzy and release | Drag back to Kizzy and release |
| Pause | Tap the pause button | Press P or Esc |

**Aim** at the spot where a pom-pom will join the chain. The marker follows the moving track. A check means the shot will make a match if you release now. A gold ring marks a fish in the way.

**Zoomies** start after eight matches, including chain reactions. For six seconds, Kizzy shoots rainbow pom-poms that take the color they hit. Hold to fire rapidly, slide to steer, and lift to stop. Four more matches trigger **Super Zoomies**, adding three seconds and doubling points. A ×3 combo during Super triggers a **Mega Zoomies** blast.

**Adventure** takes you through 30 levels in ten worlds. Start with three lives and earn another every 50,000 points. If you run out, restart at the beginning of the current world.

**Stars** reward a clear, a combo of ×2 or better, and finishing before the star timer runs out. Earn all three in one run. Adventure keeps your best rating on each track. Choose **Replay** after a clear or select a cleared level to beat your level score. The score includes the speed bonus. Replays keep your best score and stars without spending lives or changing your campaign total. Leaving early ends that attempt.

**[Dress Kizzy](screenshots/wardrobe.png)** lets you mix 13 collars with 13 accessory choices for 169 outfits. Scroll each row for more choices. Earn stars, badges, golden paws and Cozy clears to unlock them. Choose **Wear this outfit** to keep your selection. Stars stay yours. Returning players get one star per level their old save shows they cleared.

**Scrapbook** tracks 30 illustrated badges, personal records and one golden paw challenge per track. Meet a goal and win that Adventure level or replay to collect its paw. A game started in 2.0 can finish normally. Goals that need a complete shot or swap history require a fresh attempt.

**Cozy** opens every track, slows the chain to 65% speed and gives unlimited rescues. There are no hard blockers, speed stars or Adventure lives at stake. Choose **Replay** after a clear to improve your separate Cozy score for that track.

**Endless** gives you one life on any unlocked track. Each round gets faster. Try to beat your best score for that track without disturbing your Adventure save.

Play in portrait or landscape. Adventure, Cozy and Endless keep separate saves, even mid-level. Progress stays in the current browser on this site. Clearing site data also clears your saves.

## Make it yours

Open **Settings** from Home or Pause. **Play → 2.0 rules** keeps the four original powers, fish and basic Zoomies. **All features** restores the expanded rules. Customize the switches individually, including rapid fire and the Super and Mega stages. Disabling a power removes it from the current board. The guide in Settings shows each toy and when it first appears.

| World | New power | Special pom-pom |
| --- | --- | --- |
| Gumdrop Garden | Paw Swipe clears up to eight nearby toys | |
| Lollipop Lagoon | Tuna starts or refills Zoomies | Wild matches adjacent colors |
| Cupcake Canyon | Rainbow clears a visible color | Tangled takes two matches |
| Soda Pop Skies | Shield rescues the chain once | Frozen thaws when you pop a neighbor |
| Rainbow Palace | Feather fires a spread of three | Mystery hides its color until hit or exposed |
| Citrus Splash | Magnet speeds up gap closures | |
| Minty Frost | | Linked pairs need both halves matched |
| Licorice Lane | | Diamond adds 200 points in a combo |

**Display** controls the aim preview, high contrast, scenery, particles, motion and battery use. **Sound** has separate levels for music, effects, Kizzy and ambience. Home and Pause keep the two master mute buttons. Let Kizzy nap on Home, then tap to wake her.

## Play offline

Open the game online once and let it finish loading. The game caches its art, fonts and code for offline play. On iPhone, open the game in Safari and choose **Share → Add to Home Screen**. Music and sound effects have separate switches.

## Run locally

The game uses plain HTML, CSS and JavaScript. It runs without a build step or third-party libraries. There are no accounts or trackers. From the repository root, start a static server with Python 3.

```sh
python3 -m http.server 8123 --bind 127.0.0.1
```

Open [localhost on port 8123](http://localhost:8123/).

To host the game, copy `index.html`, `manifest.webmanifest`, `sw.js` and the `art/`, `css/`, `js/`, `fonts/` and `icons/` folders to the same directory on an HTTPS site. Keep the relative paths intact. List new runtime files in [sw.js](sw.js) for offline play. Update the worker cache name, versioned CSS, JS, manifest and icon links, title screen version and package version together.

## Change the game

| To change | Start here |
| --- | --- |
| Kizzy’s fur, eyes, nose and collar | [kizzy.js](js/kizzy.js) and [painted artwork](art/) |
| Favicon and Home Screen icons | [make-icons.js](tools/make-icons.js) and [manifest.webmanifest](manifest.webmanifest) |
| Worlds, level speeds and scoring targets | [levels.js](js/levels.js) |
| Track shapes | [tracks.js](js/tracks.js) |
| Matching, power-ups and scoring | [engine.js](js/engine.js) |
| Pom-pom colors and patterns | [orbs.js](js/orbs.js) |
| Stars, unlocks and outfit previews | [progress.js](js/progress.js), [wardrobe.js](js/wardrobe.js) |
| Controls, menus and saves | [main.js](js/main.js), [settings.js](js/settings.js), [scrapbook.js](js/scrapbook.js) |
| Animated worlds and shot effects | [scenery.js](js/scenery.js), [render.js](js/render.js) |
| Eleven themes, instruments and sound levels | [songs.js](js/songs.js), [synth.js](js/synth.js), [audio.js](js/audio.js) |

Append new worlds at the end of the list. Existing saves identify levels by number.

## Checks

On iPhone, check Safari and the installed Home Screen app separately. Open Settings and make sure the heading and Done button stay below the status bar blur. Start a level and check that the scenery continues behind the lower toolbar while the track and touch targets stay above it. Rotate the phone and verify that the aim follows your finger. Browser automation exercises the layout with simulated insets, but only iOS draws the system bars.

With a current Node.js release, run the rules, track and sound tests directly. The two bot examples play 24 games per level with different delays between shots and different aiming accuracy.

```sh
npm test
node tools/balance.js > balance.json
node tools/bot.js 24 1.5 4
node tools/bot.js 24 1.0 2
node tools/check-tracks.js tracks.svg
```

The optional browser checks need the local server above and Playwright with Chromium and WebKit. Use a second terminal to test touch controls, screen sizes and saved games. The last command measures loudness and writes audio samples to `wavs/`.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium webkit
node tools/ui-check.js
node tools/options-check.js
node tools/listen.js wavs
```

If the browser checks report connection resets, stop the local server and restart it with a larger queue for simultaneous page loads.

```sh
python3 -c 'import http.server as h; h.ThreadingHTTPServer.request_queue_size = 512; h.ThreadingHTTPServer(("127.0.0.1", 8123), h.SimpleHTTPRequestHandler).serve_forever()'
```

## Credits

KizZoomah is a personal fan project inspired by Zuma, with no affiliation to PopCap or EA. The original artwork and audio are generated in code. [Fraunces](fonts/fraunces-LICENSE.txt) and [Outfit](fonts/outfit-LICENSE.txt) are distributed under the SIL Open Font License.
