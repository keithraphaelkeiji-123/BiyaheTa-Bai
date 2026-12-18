# LOST ISLAND

A 3D survival and exploration game for the browser (phones, tablets and computers). You wake up on the beach of
a mysterious tropical island after a shipwreck. **Stage 1 of 7 is built**: the island, the castaway, movement,
swimming, picking things up, the first story clue, menus, settings and saving.

## Technology (and why)
- **three.js** (version 0.187, MIT licence), a widely used WebGL 3D engine. It runs in any modern browser, so one
  build works on phones, PCs and game websites such as CrazyGames, with no app store needed.
- **Plain JavaScript modules**, with no build step: open `web/index.html` through any web server.
- **Everything is made in code:** the island shape, textures (sand, grass, rock, bark, leaves, planks, sail,
  paper), 3D models (palms, jungle trees, bushes, ferns, grass, rocks, the shipwreck, the castaway), animations and
  sounds. There are no downloaded assets, so there are no licence questions.
- **The engine is bundled in `web/vendor/`**, so the game works offline and never contacts other servers (enforced by
  a Content-Security-Policy).

## Play it locally
```
cd lostisland/web
python3 -m http.server 8000
```
Then open http://localhost:8000. (Opening `index.html` straight from the disk does not work: browsers block
JavaScript modules from `file://` addresses.)

## Screen orientation
Lost Island is always played **sideways (landscape)**. On phones it switches to full screen and locks sideways when
you press NEW GAME or CONTINUE (Android Chrome). Where the browser cannot lock it (iPhone, in-app viewers), holding
the phone upright shows a "turn your phone sideways" screen and pauses the game.

## Controls
| Action | Computer | Phone / tablet |
|---|---|---|
| Move | W A S D or arrow keys | Drag on the left half of the screen |
| Look around | Mouse (click the game to capture the mouse) | Drag on the right half |
| Zoom | Mouse wheel | Settings → Camera distance |
| Run | Shift | RUN button (toggle) |
| Jump | Space | ⤒ button |
| Crouch | C (toggle) or Ctrl | ⤓ button |
| Pick up / read | E | ✋ button (appears near items) |
| Pause | Esc or P | II button |

## Where every file belongs
```
lostisland/
  web/                          the game (this folder is what gets published)
    index.html                  page layout: canvas, loading screen, title menu, HUD, panels; security policy
    css/style.css               the interface design (sand and deep-sea colours)
    vendor/three.*.js           the 3D engine (minified, unchanged) + THREE-LICENSE.txt
    js/main.js                  start-up (builds the world behind the loading bar) and the game loop
    js/ui.js                    menus, settings panel, HUD, messages, journal reader
    js/core/noise.js            seeded random numbers and simplex noise
    js/core/island.js           the island's shape: heights, slopes, surfaces (sand/grass/rock/dirt), water
    js/core/scatter.js          where palms, trees, bushes, grass, rocks and items go; collision circles
    js/core/input.js            keyboard, mouse (pointer lock) and touch joystick/buttons
    js/core/audio.js            all sounds, synthesised with the Web Audio API
    js/core/store.js            settings, saved game (cleaned on load), graphics quality levels
    js/core/story.js            objectives and journal pages
    js/world/textures.js        procedural textures painted on canvases (tileable)
    js/world/sky.js             sky dome with sun and clouds, sunlight + shadows, fog
    js/world/terrain.js         the ground mesh with blended sand/grass/rock/dirt and wet sand
    js/world/water.js           ocean and lake: waves, reflections, glitter, shore foam, clear shallows
    js/world/vegetation.js      palms, jungle trees, bushes, ferns, grass (instanced, swaying in the wind)
    js/world/props.js           rocks, pebbles and shells, the shipwreck, pick-up items
    js/player/character.js      the castaway: jointed body and code animations
    js/player/controller.js     movement physics: walk, run, crouch, jump, slopes, swimming, collisions
    js/player/camera.js         third-person camera that never goes into the ground or water
  tests/logic.test.mjs          world, movement, saving and story tests (Node only)
  tests/e2e.test.mjs            browser tests that play the real game (Playwright)
  CHANGELOG.md                  what changed in every round of work
```

## Run the tests
```
node lostisland/tests/logic.test.mjs
NODE_PATH=$(npm root -g) node lostisland/tests/e2e.test.mjs
```
The browser tests use software 3D (no graphics card), which runs at about 1–2 frames per second, so they take a
few minutes. That is fine for checking that things work, but it says nothing about speed on real devices.

## Graphics quality
| Level | Who gets it (Auto) | Shadows | Grass | Notes |
|---|---|---|---|---|
| Low | phones with < 8 cores | off | off | fewer plants, simpler water |
| Medium | phones with 8+ cores | 1024 | about half | |
| High | computers | 2048 | full | anti-aliasing, sharper on high-DPI screens |
Changing it in Settings saves the game and reloads the page.

## The 7 stages (from the design brief)
1. **Playable foundation: done.**
   - Island, beach, ocean, sky and lighting.
   - The castaway, third-person camera, movement and swimming.
   - Picking things up, the first journal page, menus, settings, saving.
2. **Survival:** hunger, thirst, energy, health, a real inventory (the found-items counter becomes the inventory).
3. **Crafting:** recipes, tools, campfire, shelter.
4. **World expansion:** jungle paths, the lake, the mountain, the abandoned camp, the secret ruins. The terrain for the
   lake and mountain already exists; their content does not yet.
5. **Immersion:** day/night cycle (the sky code is ready for it), weather, wildlife, music.
6. **Progression:** story, discoveries, quests.
7. **Polish:** a final optimisation pass and bug fixes.

## Honest limits of stage 1
- **The character:** a stylised jointed figure made in code, not a professionally modelled and rigged character. It can
  be swapped for a licensed (for example CC0) model later.
- **Interactions:** only picking things up and reading are implemented. Gathering with tools comes with stages 2–3.
- **Fixed time of day:** a warm afternoon. Day and night come in stage 5.
- **Speed:** not yet measured on a real phone or PC. The automatic quality levels are estimates.
