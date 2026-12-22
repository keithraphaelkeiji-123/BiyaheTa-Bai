# LOST ISLAND

A 3D survival and exploration game for the browser (phones, tablets and computers). You wake up on the beach of
a mysterious tropical island after a shipwreck. **All 7 stages are built**: the island, the castaway, movement,
swimming, the first story clue, menus, settings and saving (stage 1); hunger, thirst, energy, health, gathering and the
bag/inventory (stage 2); crafting 8 recipes, tools in hand, fishing, cooking, and building a camp (stage 3); jungle
trails, the abandoned camp, the lake jetty, the mountain lookout, a hidden cave, the secret ruins, a map and five more
journal pages (stage 4); day and night, weather, wildlife, night sounds and music (stage 5); the chamber beneath the ruins, the radio, the rescue
ending, island tasks, advanced crafting and base upgrades (stage 6); a finished main menu with 3 save slots, a how-to-play
guide, more settings, faster plant drawing and bug fixes (stage 7).

## Technology (and why)
- **three.js** (version 0.187, MIT licence), a widely used WebGL 3D engine. It runs in any modern browser, so one
  build works on phones, PCs and game websites such as CrazyGames, with no app store needed.
- **Plain JavaScript modules**, with no build step: open `web/index.html` through any web server.
- **Everything is made in code:** the island shape, textures (sand, grass, rock, bark, leaves, planks, sail,
  paper), 3D models (palms, jungle trees, bushes, ferns, grass, rocks, the shipwreck), animations and sounds.
  The one exception is the castaway: a realistic 3D model made with Ara 3D Gen from MakeHuman data (CC0) and CMU
  motion capture (free to use, including in sold games), see `web/assets/CASTAWAY-LICENSE.txt`.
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
| Pick up / gather / drink / read | E | ✋ button (appears when something is in reach) |
| Bag (inventory) | I or Tab | 🎒 button (top right) |
| Rest (sit down) | R | REST button |
| Craft | I, then the CRAFT tab | 🎒, then CRAFT |
| Building: rotate / place / cancel | Q / E / Esc | ⟳ / PLACE / ✕ on the building bar |
| Pause | Esc or P | II button |

## Where every file belongs
```
lostisland/
  web/                          the game (this folder is what gets published)
    index.html                  page layout: canvas, loading screen, title menu, HUD, panels; security policy
    css/style.css               the interface design (sand and deep-sea colours)
    vendor/three.*.js           the 3D engine (minified, unchanged) + THREE-LICENSE.txt
    vendor/addons/              three.js glTF model loader (unchanged, MIT), used for the castaway
    assets/castaway.glb         the realistic castaway: Ara 3D Gen + MakeHuman (CC0), CMU motion capture
    assets/CASTAWAY-LICENSE.txt its licences and the exact command that made it (castaway-recipe.json)
    js/main.js                  start-up (builds the world behind the loading bar) and the game loop
    js/game.js                  the rules of play: bag, needs, gathering, eating, drinking, resting, passing out, saving
    js/ui.js                    menus, settings panel, HUD, messages, journal reader
    js/inventory-ui.js          the bag screen: slots, details, EAT / EQUIP / PLACE, drag and drop, the CRAFT tab
    js/camp.js                  your camp: placing buildings, campfire fire and light, cooking, chest, sleeping, fishing
    js/explore.js               exploring: discovering places, the carved stones, the ruins door, crates and chests left behind
    js/core/time.js             the clock: 24 real minutes per day, where the sun and moon are, day/night amounts
    js/core/weather.js          the weather: sunny/cloudy/rain/storm spells from the seed, blended smoothly
    js/core/wildlife.js         how crabs behave (scuttle, flee, freeze) and where they live
    js/world/atmosphere.js      sky colours, sun/moon light, fog, rain, lightning, the blue lights at night
    js/world/wildlife.js        crabs, seagulls, fish, butterflies and fireflies (instanced, cheap to draw)
    js/core/quests.js           island tasks: goals, progress and rewards
    js/world/beneath-models.js  stage 6 in 3D: the stairway, the chamber and the heart, radio parts, coin pouches, the ship
    js/map-ui.js                the map (M key / map button): the island painted from its heights, trails, found places
    js/core/noise.js            seeded random numbers and simplex noise
    js/core/island.js           the island's shape: heights, slopes, surfaces (sand/grass/rock/dirt), water
    js/core/scatter.js          where palms, trees, bushes, grass, rocks and items go; collision circles
    js/core/input.js            keyboard, mouse (pointer lock) and touch joystick/buttons
    js/core/audio.js            all sounds, synthesised with the Web Audio API
    js/core/store.js            settings, 3 save slots (cleaned on load), graphics quality levels
    js/core/story.js            objectives, journal pages, what each plant gives and how fast it grows back
    js/core/items.js            every item: name, description, stack size, food values
    js/core/inventory.js        the bag: 20 slots, stacking, drag-and-drop moves, the IN HAND slot
    js/core/survival.js         health, hunger, thirst, energy: rates, eating, drinking, falls, passing out
    js/core/recipes.js          the 8 recipes: costs, crafting times, what unlocks what
    js/core/structures.js       buildings: size, where they may stand (dry, flat, nothing in the way), collisions
    js/core/places.js           stage 4 places, trails, carved stones, loot, journal pages, the walkable jetty (no graphics)
    js/world/textures.js        procedural textures painted on canvases (tileable)
    js/world/sky.js             sky dome with sun and clouds, sunlight + shadows, fog
    js/world/terrain.js         the ground mesh with blended sand/grass/rock/dirt and wet sand
    js/world/water.js           ocean and lake: waves, reflections, glitter, shore foam, clear shallows
    js/core/danger.js           boars, snakes, the shark, difficulty levels (no graphics, tested in Node)
    js/world/danger.js          the dangerous animals in 3D and the lost bag
    js/world/post.js            the camera stage: bloom, sun rays, colour grading, vignette, grain
    js/world/water-fx.js        splashes, ripple rings, wake, drips and footprints around the castaway
    js/core/garden.js           garden crops and cooking-pot meals (no graphics, tested in Node)
    js/world/vegetation.js      palms, jungle trees, bushes, ferns, grass (instanced in 80 m patches, far ones skipped, swaying)
    js/world/props.js           rocks, pebbles and shells, the shipwreck, pick-up items
    js/world/icons.js           bag icons, drawn in code
    js/world/fx.js              particle bursts (leaves, berries, splashes, sparkles, dust, wood chips, embers, steam)
    js/world/build-models.js    campfire, shelter, chest, leaf bed, the placement preview, tools in the hand, fishing float
    js/world/places-models.js   the places in 3D: tents, jetty, trail markers, summit cairn, cave, temple and its door
    js/player/model-character.js the castaway: the realistic 3D model (assets/castaway.glb) and its motion-capture animations
    js/player/body-mesh.js      backup castaway body built in code, used only if the model file cannot load
    js/player/character.js      code animations for the backup body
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
Medium and High also draw through a **camera stage** (`js/world/post.js`), like a film camera in a big game: the world
is drawn into an HDR picture, then bright things glow (bloom), sun rays stream towards the camera (High), colours are
graded by the time of day (brighter by day, warm gold at sunrise and sunset, cool blue at night), and the picture gets
filmic tone mapping, soft dark corners and (High) a fine film grain. Settings → "Camera effects" turns it off.
| Level | Who gets it (Auto) | Shadows | Grass | Plants drawn up to | Camera stage | Notes |
|---|---|---|---|---|---|---|
| Low | phones with < 8 cores | off | off | 150 m | off | fewer plants, simpler water |
| Medium | phones with 8+ cores | 1024 | about half | 220 m | glow and colours | |
| High | computers | 2048 | full | 320 m | glow, sun rays, colours, grain, 4× smoothing | sharper on high-DPI screens |
Changing it in Settings saves the game and reloads the page.

## The 7 stages (from the design brief)
1. **Playable foundation: done.**
   - Island, beach, ocean, sky and lighting.
   - The castaway, third-person camera, movement and swimming.
   - Picking things up, the first journal page, menus, settings, saving.
2. **Survival: done.** Hunger, thirst, energy and health; gathering leaves, berries, fiber, sticks and coconuts; fresh water at
   the lake; a 20-slot bag with icons, stacks, drag-and-drop and an IN HAND slot; resting; falls; passing out.
3. **Crafting: done.** 8 recipes with costs, times and unlocks; stone knife, axe, fishing rod, coconut flask; campfire,
   shelter, chest and leaf bed placed with a preview; chopping, fishing, cooking, storing, sleeping, waking at your camp.
4. **World expansion: done.** Dirt trails through the jungle (marked with red cloth, and stone cairns up the mountain);
   the abandoned 1974 expedition camp; a walkable jetty on the lake; the mountain lookout; a hidden cave with Captain
   Salcedo's sea chest; the secret ruins with a stone temple whose door opens after touching three carved stones;
   discovering places; a map; five new journal pages; 7 new objectives.
5. **Immersion: done.** A 24-minute day with sunrise, sunset, moon, stars and the blue lights at night; sunny, cloudy,
   rain and storm weather with lightning; crabs (catch and roast them), seagulls, fish, butterflies and fireflies; birds,
   gulls, crickets, frogs, rain, thunder and a crackling campfire; calm music made in code (Music slider); sitting on
   the ground when resting.
6. **Progression: done.** The story ends: the idol over the lake's blue ring opens a stairway under the ruins to the
   heart of the island; setting the idol in it stops the lights that hid the island; the expedition's radio is
   repaired with three parts found around the island; a signal fire on the beach brings the rescue ship and the
   RESCUED screen, then free play. 8 island tasks with rewards (TASKS tab), 5 hidden coin pouches, rope, torch,
   fishing spear, signal fire, the hut and the large chest.
7. **Polish: done.** Main menu with CONTINUE (your latest save), NEW GAME and LOAD GAME over 3 save slots, a
   HOW TO PLAY guide (also in the pause menu), touch look speed and a reset button in Settings; plants are drawn in
   80 m patches and far patches are skipped (about half the triangles); damaged saves start on the beach; a warning
   when the device cannot save; a stairway move can no longer leak into the next game.

## After the 7 stages
- **Danger and hunting (version 1.1).** Wild boars in the jungle grunt, then charge: strike them with the fishing
  spear as they come (two hits) for raw boar meat and a hide, or hold a torch to keep them off. Snakes (black with
  yellow bands) hide in the jungle at night: a hiss is the warning, a bite hurts and poisons you for a while (the
  health bar turns green); a torch scares them, the spear kills them. Sharks circle when you swim in deep sea water,
  then bite. Your camp (campfire, shelter, hut) is always safe. New: roast boar (the best meal), the hide vest
  (3 hide + 2 rope: a third less harm while it is in your bag) and the Hunter task. Logic in `js/core/danger.js`,
  3D in `js/world/danger.js`.
- **Cinematic graphics (1.2)** and **a better-looking castaway (1.3):** rebuilt with the ara3d tool from the same
  character file, now with stubble, a light sun tan, dark brown eyes, a more defined face and a tropical-print
  shirt (`assets/castaway-recipe.json`). In the game (`js/player/model-character.js`) tree shadows fall on him, the
  clothes have a soft fabric sheen, the eyes a small wet glint, a thin warm rim of light outlines him, and on
  Medium/High he reflects a small picture of the sky (refreshed every 12 s). Skin, clothes and hair look wet after
  swimming or in the rain and dry in about a minute.
- **Water and sand effects (1.4)** (`js/world/water-fx.js`, all graphics levels): a big splash of spray and ripple
  rings when he jumps or runs into deep water, a kick of spray and a ripple at every step through the shallows,
  a wake of ripples and arm-stroke splashes while swimming, drops falling from him while he is wet, and footprints
  in the sand that fade (sooner in the wet sand by the water). The ripples follow the moving waves (`water.surfaceY`).
- **A realistic splash (1.5):** splashes now move the water itself (up to 16 at once: a crater, a swell, fine rings
  in the light and churned foam, in the water shader via `water.drop`), plus a crown of water, streaking droplets
  moved on the graphics card, and mist. The swim camera keeps its distance (it used to collapse onto his head).
- **First-person view (1.6):** V key, the eye button or Settings (`view`). The camera sits at his eyes (`hero.eye`),
  the head bone shrinks to nothing while playing, he faces the camera, it stays above the waves, and big splashes
  put drops on the screen (`#lensDrops`). Third person stays the default (`js/player/camera.js`).
- **Crosshair (1.6.2):** first person shows a crosshair (`#crosshair`, gold when something usable is in your sights); targets
  more than about 34 degrees off to the side cannot be used (`aimCost` in `game.js`, `setAim` in `explore.js`).
- **Garden, cooking pot and first-person hands (1.7):** garden plots grow berries or coconut palms (`js/core/garden.js`:
  growth, watering, rain, harvest; plots saved with the buildings); the cooking pot cooks 4 meals that heal; in first
  person the right arm is posed (angles found by a search in the game) so the hand grips the tool at the lower right,
  and each tool is turned to point the right way on screen (`aimTool` in `model-character.js`).
- **Difficulty (Easy / Normal / Hard)**, chosen at NEW GAME and kept in the save (old saves: Normal). Easy: needs
  drain at 0.6×, animals do half harm. Hard: needs at 1.4×, animals do 1.5× harm and notice you sooner, and passing
  out leaves your bag where you fell (shown on the map; washed up by the start beach if you were swimming).

## How survival works (balance)
| Need | Empties in | Refill |
|---|---|---|
| Thirst | about 20 min (faster when running) | fresh water at the lake (+25 per drink), coconuts (+20), berries (+3) |
| Hunger | about 30 min (faster when running) | coconuts (+14, need a stone to crack), berries (+6) |
| Energy | 45 s of running | resting (fastest), standing, walking |
| Health | only when hurt | heals slowly when hunger and thirst are above 40 |

At zero hunger or thirst you lose health slowly. A fall faster than 11.5 m/s hurts. If health reaches zero you pass out
and wake up on the beach with your bag. Gathered plants and picked-up items grow back after 4–10 minutes of play.

## How crafting works
| Recipe | Costs | Unlocks after | What it does |
|---|---|---|---|
| Stone knife | 2 stone, 1 fiber | – | In hand: double fiber from ferns; opens coconuts |
| Campfire kit | 5 stone, 2 driftwood, 2 leaves | – | Cook raw fish (2.5 s each); sit by it to recover faster |
| Fishing rod | 2 sticks, 3 fiber | knife | In hand at the shore or lake: cast, wait for the bite, pull in time |
| Wooden axe | 1 stick, 2 stone, 2 fiber | knife | In hand: chop jungle trees for wood (they grow back) |
| Coconut flask | 1 coconut, 1 fiber | knife | Filled when you drink at the lake; drink from the bag anywhere |
| Shelter kit | 8 wood, 10 leaves, 4 fiber | axe | Rest inside to recover faster; you wake up here after passing out |
| Chest kit | 6 wood, 2 fiber | axe | 12 slots of storage, kept in the save |
| Leaf bed kit | 8 leaves, 4 fiber, 3 wood | shelter | Sleep: full energy, +25 health, the game is saved, you wake up here |

Only items in the bag are used: the tool in your hand never is. Kits are PLACEd from the bag: a green preview means the
spot is good, red tells you why not (water, too steep, something in the way).

## The places (stage 4)
| Place | Where | What is there |
|---|---|---|
| Jungle trails | from your beach camp | worn dirt paths; red cloth markers; no trees or rocks on them |
| The Abandoned Camp | inland, west of the beach | two old tents, a cold fire, crates (one with supplies), a table with a broken radio, the diary, the wave stone |
| The Old Jetty | south shore of the lake | planks you can walk on, a sunken rowboat, a page, the eye stone |
| The Summit | north-east, 66 m up | a cairn and a flag, a page, the star stone; the trail climbs round the east side |
| The Hidden Cave | the mountain's western slope, off the trail | Captain Salcedo's sea chest (gold coins, food, water) and his last page |
| The Secret Ruins | far north, past the lake | standing stones, a stone temple; the door opens once all three stones glow; the idol and the last page |


- **The character:** a realistic MakeHuman model with motion capture, but not film quality (not GTA 6). Sitting by the
  fire is a squat, because the motion-capture library has no sit-on-the-ground clip.
- **Insides:** the temple and the cave stand on the island's height map, so their floors follow the ground and there are
  no upper floors, stairs or tunnels underground.
- **Building:** whole kits only (campfire, shelter, chest, bed). Floors, walls and roofs piece by piece, and taking buildings down again, are not built yet.
- **Tools never wear out**, and there is no drop button.
- **Speed:** not yet measured on a real phone or PC. The automatic quality levels are estimates.
