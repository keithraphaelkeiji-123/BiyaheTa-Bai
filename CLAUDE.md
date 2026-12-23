# Working agreement for this repository

## Always summarise the work
After every update, new feature, fix or security change, end with a complete summary of everything that was done. Do this every time, without being asked. The summary must include:

1. **What changed**, grouped by area (game, Android app, web page, build/CI, docs), in plain words a beginner understands.
2. **Bugs found and fixed**, including mistakes in earlier work.
3. **Tests**: how many there are and whether they pass, plus the GitHub build result (checked, not assumed).
4. **What was NOT done or could not be checked**, and why.
5. **What the user needs to do**, if anything.

Also add the same summary as a new entry at the top of that game's changelog (`colorpanic/CHANGELOG.md` or `lostisland/CHANGELOG.md`, newest first) and commit it with the work.

## Always upload to the artifact
Every time a game is updated or uploaded anywhere, ALSO update its Claude artifact (the user asked for this every time):
- LOST ISLAND artifact: https://claude.ai/artifact/7uyxMH7dVvqy87BtFYvydd
  Build it with `python3 lostisland/tools/single-file.py <scratchpad>/artifact/lost-island.html --artifact`, then publish that file with the Artifact tool, passing the URL above as `url` (from a new conversation, read it first) so the link stays the same.
- COLOR PANIC artifact: not made yet; make one at its next update and write its URL here.
- DRIFT CITY artifact: https://claude.ai/artifact/Pkvb2U62CaHAGuvDY44bmZ
  Build it with `python3 driftcity/tools/single-file.py <scratchpad>/artifact/drift-city.html --artifact`, then republish that file to the same artifact.

## Other preferences
- Put text the user may want to copy (store texts, commands, messages to send) in code blocks.
- Never claim something is published, finished or verified unless it really is.
- Never commit secrets or signing keys (`*.jks`, `keystore.properties`).

## COLOR PANIC: current state (keep in mind for every update)
- Code: `colorpanic/` on branch `claude/color-panic`. Latest version 2.3 (backup codes). History in `colorpanic/CHANGELOG.md`.
- After ANY game change, also do all of these:
  1. `node colorpanic/tools/build-web.js` (rebuilds `/docs`; a test fails if it is stale), run logic + browser tests.
  2. Update GitHub Pages with `bash lostisland/tools/publish-pages.sh colorpanic` (keeps the `lost-island/` folder; do NOT use `git subtree split` any more, it would delete Lost Island).
  3. Update Surge (`https://color-panic.surge.sh`, account under the user's Gmail; the user holds the password): `surge ./docs color-panic.surge.sh`, then delete `docs/CNAME` and `docs/.surge/`.
  4. Make a new game-website zip (contents of `colorpanic/web/`: index.html, css, js; no manifest or service worker) and send it, so the user can re-upload it to CrazyGames.
- Short link `https://tinyurl.com/colorpanic` points to the GitHub Pages address (cannot be edited).
- CrazyGames: the user submitted the zip. Engine = HTML5 (no engine). Saving = local storage (NOT the CrazyGames Data module / SDK yet). If CrazyGames asks for full launch: add their SDK (ads, gameplay events, Data module) and send a new zip.
- Play Store: not started (no Play account yet). Upload key was given to the user; the 4 GitHub signing secrets may not be set yet.
- Paused older project: the jeepney game on branch `claude/jeepney-game`.

## LOST ISLAND: current state (3D survival game)
- Code: `lostisland/` on branch `claude/lost-island` (three.js 0.187 bundled in `lostisland/web/vendor/`, no build step). History in `lostisland/CHANGELOG.md`, plan and file map in `lostisland/README.md`.
- Always landscape (sideways) on phones and tablets: full screen + orientation lock where possible, otherwise a "turn your phone sideways" screen. Keep every new screen working on short, wide phone screens (about 844 x 390).
- Built in 7 stages from the user's design brief. All 7 stages are done: 1 (foundation), 2 (survival), 3 (crafting + camp building), 4 (world expansion: trails, abandoned camp, jetty, summit, cave, secret ruins, map), 5 (immersion: day/night, weather, wildlife, sounds, music), 6 (progression: the ending with the chamber, radio and rescue ship; island tasks; rope, torch, spear, signal fire; hut and large chest) and 7 (polish: main menu with 3 save slots, how to play, more settings, plant patches for speed, bug fixes). Version 1.1 added danger and hunting (boars, night snakes, sharks; `core/danger.js` + `world/danger.js`) and Easy/Normal/Hard difficulty chosen at NEW GAME (saved as `difficulty`; Hard drops the bag as `dropped`). Version 1.2 added the camera stage (`world/post.js`: bloom, sun rays, colour grading by time of day, vignette, grain) on Medium/High, with a Settings switch `effects`; the user asked for graphics "like Genshin Impact and GTA 6" and was told honestly a phone browser game cannot fully match those. Version 1.3 rebuilt the castaway (stubble, tan, tropical shirt; ara3d tool still in the scratchpad at `ara/` if the container survives, otherwise reinstall `ara3d@0.30.0 ara3d-data@1.3.1`) and gave him tree shadows, fabric sheen, eye glint, rim light, sky reflections and wetness (`setLook` in `model-character.js`). Version 1.4 added water and sand effects (`world/water-fx.js`: big splash, ripple rings on the waves, wading kicks, swim wake, drips, footprints); the user keeps the tropical shirt. Version 1.5 made the splash realistic (water surface crater/rings/foam via `water.drop` in `water.js`, crown and streaking droplets in `water-fx.js`) and fixed the swim camera collapsing onto his head. Version 1.6 added a switchable first-person view (V / eye button / Settings `view`; third person stays default; head bone hidden while playing; lens drops after splashes). Version 1.6.1 fixed first-person glitches (neck hidden too, shadow head stand-in, camera at the chamber ceiling), the bent pose after passing out (`stopOnce` in `model-character.js`), zero health healing back, and messages overlapping the place banner; GitHub timeout raised to 55 min. Version 1.6.2 added a first-person crosshair (gold when a usable thing is in your sights; aim decides the target in first person: `aimCost` in `game.js`). Version 1.7 added garden plots and the cooking pot (`core/garden.js`, buildings `garden` and `pot`) and first-person hands gripping the tool (`FP_ARM`/`FP_DIR`/`aimTool` in `model-character.js`); the prompt now refreshes when its words change. E2e tests keep animals calm (`window.__LI_CALM`) unless `open({ danger: true })`. Ideas the user was offered and may still want: farming and more cooking, a Filipino (Tagalog) language option, game websites (CrazyGames/itch.io), an Android app. Rules of play: `lostisland/web/js/game.js`; buildings, fishing, cooking: `lostisland/web/js/camp.js`; places: `lostisland/web/js/core/places.js` + `explore.js`; menus and save slots: `main.js`, `ui.js`, `core/store.js` (slot 1 = the old `lostisland.save` key, slots 2–3 = `lostisland.save.2/.3`).
- The castaway is a realistic model (`lostisland/web/assets/castaway.glb`, made with the ara3d tool from MakeHuman CC0 data + CMU motion capture; recipe in `assets/castaway-recipe.json`).
- Tests: `node lostisland/tests/logic.test.mjs` and `NODE_PATH=$(npm root -g) node lostisland/tests/e2e.test.mjs` (software 3D, about 1 frame per second, takes minutes; run in the background). GitHub workflow: `.github/workflows/lostisland.yml`.
- Publish: also update the LOST ISLAND artifact (see "Always upload to the artifact"). `bash lostisland/tools/publish-pages.sh lostisland` puts it at https://keithraphaelkeiji-123.github.io/BiyaheTa-Bai/lost-island/ and keeps COLOR PANIC at the site root. Also send a zip of `lostisland/web/` for game websites.

## DRIFT CITY: current state (3D open-world driving/drift game, the user's newest project)
- Code: `driftcity/` on branch `claude/drift-city` (made from `claude/lost-island`; three.js 0.187 in `driftcity/web/vendor/`, no build step). History in `driftcity/CHANGELOG.md`, architecture, file map, controls and stage plan in `driftcity/README.md`.
- The user gave a long master brief (27 sections, stages 1-9, strict rules: no fake features, no placeholder cubes as cars, honest limits, phones supported) and asked to build it step by step: "a beautiful 3D city, one detailed playable car, proper physics, and two working camera perspectives... Don't accept a broken game just because it looks impressive in screenshots."
- Stage 1 is done (version 0.1): own car physics in `core/vehicle.js` (bicycle model, tyre curves, RWD, handbrake, auto gears, countersteer room, drift assist; tuned by driving tests in `tests/logic.test.mjs`), city plan `core/city.js` + 3D `world/city3d.js`, procedural car with cockpit `vehicles/car-model.js`, chase/cockpit cameras `camera/cameras.js` (C), keyboard/touch/controller input, HUD, synthesised sound, settings (quality, effects, drift assist, sound, start view).
- Stage 2 is done (version 0.2): day/night `core/time.js` (24 min day or fixed via Settings `time`; `sky.set(skyAt(h))`, `setNight` on city/outskirts/car), wider world `core/outskirts.js` (ring highway `ringPoint`, link roads, grass grip 0.55, harbour) joined with the city in `core/world.js` (`createWorld`, `resetSpot` anywhere), 3D in `world/outskirts3d.js`, skid marks/smoke `world/tyre-fx.js`, minimap + full map (M) `ui/minimap.js` (drawn with x mirrored so it matches the screen), car parts merged by `flatten()` in `car-model.js` (~100 draw calls on Low). Test hooks also: `window.__DC.hour` (settable), `tyres.markCount`.
- Always landscape on phones (same rules as LOST ISLAND, about 844 x 390).
- Tests: `node driftcity/tests/logic.test.mjs` and `NODE_PATH=$(npm root -g) node driftcity/tests/e2e.test.mjs` (software 3D, run in the background). Workflow `.github/workflows/driftcity.yml`. Test hooks: `window.__DC` (state, car, cams, city, action) and `window.__DC_INPUT` (overrides the controls).
- Publish: `bash lostisland/tools/publish-pages.sh driftcity` -> https://keithraphaelkeiji-123.github.io/BiyaheTa-Bai/drift-city/ (keeps COLOR PANIC at the root and LOST ISLAND), and update the DRIFT CITY artifact.
- Version 0.3 "Neon update" (user sent a concept picture: neon night, purple car, DRIFT! score, money, garage, settings tabs): neon signs `world/neon.js`, wet mirror roads `world/wet.js` (Medium/High, patches materials with `userData.wet`), Ferris wheel + cherry trees, 5 original cars in `core/cars.js` (no real brands; the picture showed a Nissan Skyline) with `carStats`, drift scoring `core/drift.js`, progress `core/save.js` (`driftcity.save`), garage showroom `world/garage.js`, new title/HUD/garage/settings-tabs in `index.html`/`css/style.css`/`main.js`. Default time is now 'night'. Not done yet: cockpit hands, elevated highway, rain.
- Next: Stage 3 drift scoring and events (points, combos, time trials, checkpoints), then traffic, garage/economy, weather, saving, hills with slope physics.
